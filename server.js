const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = require('express-rate-limit');
const path = require('path');
const fs = require('fs');
const { pool, init } = require('./db');
const { sign, verify } = require('./auth');
const { randomBytes, scrypt, timingSafeEqual, createHmac } = require('crypto');
const { promisify } = require('util');
const scryptAsync = promisify(scrypt);

const APP_PASSWORD = process.env.APP_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;
if (!APP_PASSWORD || !SESSION_SECRET) {
  console.error('FATAL: APP_PASSWORD e SESSION_SECRET sao obrigatorios');
  process.exit(1);
}
// Segredos fracos transformam o cookie assinado e o login legado em alvo facil.
if (SESSION_SECRET.length < 32 || APP_PASSWORD.length < 12) {
  console.error('FATAL: SESSION_SECRET precisa de 32+ caracteres e APP_PASSWORD de 12+');
  process.exit(1);
}
// Se pagamentos estao ativos, a validacao de assinatura do webhook nao pode ser opcional
// (sem o secret, qualquer um poderia forjar notificacoes de assinatura ativa).
if (process.env.MP_ACCESS_TOKEN && !process.env.MP_WEBHOOK_SECRET) {
  console.error('FATAL: MP_WEBHOOK_SECRET e obrigatorio quando MP_ACCESS_TOKEN esta definido');
  process.exit(1);
}
// URL canonica do app (ex.: https://app.seudominio.com.br). Usada nas URLs sensiveis
// (redirect_uri do Google, notification_url do Mercado Pago) para nao depender do
// header Host, que e controlavel pelo cliente. Sem ela, cai no comportamento antigo.
const BASE_URL = (process.env.BASE_URL || '').replace(/\/+$/, '');
if (!BASE_URL) {
  console.warn('AVISO: defina BASE_URL para proteger OAuth/webhook contra Host header forjado');
}
function appBaseUrl(req) {
  return BASE_URL || `${req.protocol}://${req.get('host')}`;
}
const PORT = process.env.PORT || 3000;
const COOKIE = 'sid';

// Teste gratis: toda conta nova nasce com acesso completo por este periodo, sem cartao.
// Quando vence, o middleware volta a exigir assinatura paga (mesmo 402 de sempre).
const TRIAL_DAYS = 7;

const GOOGLE_AUTH_URL  = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_INFO_URL  = 'https://oauth2.googleapis.com/tokeninfo';

const app = express();
// Confia em 1 hop de proxy (proxy reverso) p/ ler X-Forwarded-Proto e req.secure.
// Nao usar `true` (irrestrito): deixaria o cliente forjar X-Forwarded-For e burlar o
// rate limit por IP das rotas de autenticacao. Se colocar CDN na frente, ajustar o numero.
app.set('trust proxy', 1);

// Headers de seguranca. CSP liberando o que o frontend de fato usa:
// scripts locais (html2canvas/jspdf ficam em /vendor), estilos inline, e APIs externas chamadas pelo app.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:'],
      connectSrc: ["'self'", 'https://places.googleapis.com', 'https://viacep.com.br'],
      fontSrc: ["'self'", 'data:'],
      frameAncestors: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

app.use(express.json({ limit: '8mb' }));

// Diagnostico publico de versao: confirma o que esta de fato rodando no processo atual,
// sem precisar de login nem devtools (funciona em qualquer navegador, inclusive celular).
// Bump o "build" a cada correcao relevante para conseguir confirmar se um deploy realmente
// trocou o codigo em execucao (util quando o build da plataforma reaproveita cache).
const BOOT_TIME = Date.now();
const BUILD_MARKER = 'trial-7-dias-2026-07-28';
app.get('/api/_version', (req, res) => {
  res.json({ build: BUILD_MARKER, bootedAt: new Date(BOOT_TIME).toISOString() });
});

// Health check real (usado pelo HEALTHCHECK do container): confirma que o processo
// esta no ar E que consegue falar com o banco — nao apenas que o Node subiu.
app.get('/healthz', async (req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true }); }
  catch { res.status(503).json({ ok: false }); }
});

// Recebe erros JS nao tratados do frontend (ver banner de diagnostico em index.html) e
// loga no stdout do container — visivel nos logs do container mesmo sem devtools no
// dispositivo do usuario. Rate limit generoso so para evitar flood se algo entrar em loop.
const clientErrorLimiter = rateLimit({
  windowMs: 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false,
});
app.post('/api/_clienterror', clientErrorLimiter, (req, res) => {
  const { msg, url, ua } = req.body || {};
  // Remove CR/LF para o input do cliente nao forjar linhas de log (log injection).
  const oneLine = (v, n) => String(v || '').replace(/[\r\n]+/g, ' ').slice(0, n);
  console.error('[client-error]', oneLine(msg, 500), '| url:', oneLine(url, 300), '| ua:', oneLine(ua, 200));
  res.json({ ok: true });
});

// Limite de tentativas nas rotas de autenticacao (anti brute-force / spam de contas).
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'muitas tentativas, tente novamente mais tarde' },
});

// Limiter proprio do registro: assim tentativas de login erradas nao consomem a cota de
// quem esta criando conta (e vice-versa).
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'muitas tentativas, tente novamente mais tarde' },
});

// Limite para criacao de assinatura: evita disparar muitas cobrancas seguidas.
const checkoutLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'muitas tentativas, aguarde um momento' },
});

// Limiter proprio do checkout avulso (Pix/boleto): contador separado do checkout de cartao,
// para um fluxo nao consumir a cota do outro (o cliente pode tentar cartao e depois Pix).
const checkoutAvulsoLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'muitas tentativas, aguarde um momento' },
});

// Limite para o endpoint de IA: 5 req/min por tenant.
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  keyGenerator: (req) => req.tenantId || ipKeyGenerator(req.ip),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'muitas solicitações de IA, aguarde um momento' },
});

// Marca o cookie como Secure apenas quando a conexao do navegador e HTTPS.
// Assim o login funciona tambem se acessado por HTTP (navegador descarta
// cookie Secure em paginas HTTP). COOKIE_INSECURE forca desligado (dev/local).
function cookieSecure(req) {
  if (process.env.COOKIE_INSECURE) return '';
  return req.secure ? ' Secure;' : '';
}

// --- parser de cookie simples (sem dependencia) ---
function getCookie(req, name) {
  const h = req.headers.cookie || '';
  const m = h.split(';').map(s => s.trim()).find(s => s.startsWith(name + '='));
  return m ? decodeURIComponent(m.split('=').slice(1).join('=')) : null;
}

// Comparacao em tempo constante de strings (compara os digests, entao o tamanho nao vaza).
function safeEqual(a, b) {
  const ha = createHmac('sha256', 'cmp').update(String(a)).digest();
  const hb = createHmac('sha256', 'cmp').update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

// --- helpers de senha (scrypt nativo) ---
async function hashPassword(pw) {
  const salt = randomBytes(16).toString('hex');
  const hash = (await scryptAsync(pw, salt, 64)).toString('hex');
  return `${salt}:${hash}`;
}
async function checkPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  const derived = await scryptAsync(pw, salt, 64);
  return timingSafeEqual(Buffer.from(hash, 'hex'), derived);
}

// Hash descartavel: faz o login gastar o mesmo tempo quando o email nao existe,
// evitando que um atacante descubra emails cadastrados medindo o tempo de resposta.
const DUMMY_HASH_PROMISE = hashPassword('x'.repeat(24));

// helper: grava cookie de sessão
function setSessionCookie(res, req, token) {
  res.setHeader('Set-Cookie',
    `${COOKIE}=${encodeURIComponent(token)}; HttpOnly;${cookieSecure(req)} SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 7}`);
}

// Valida assinatura HMAC do webhook do Mercado Pago.
// Retorna true se MP_WEBHOOK_SECRET não estiver configurado — só possível em dev/teste
// sem MP_ACCESS_TOKEN: com pagamentos ativos, o boot exige o secret (checagem no topo).
function validateMpSignature(req) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return true;
  const xSig   = req.headers['x-signature'] || '';
  const xReqId = req.headers['x-request-id'] || '';
  const parts  = Object.fromEntries(xSig.split(',').map(p => p.trim().split('=')));
  const { ts, v1 } = parts;
  if (!ts || !v1) return false;
  const dataId   = req.query['data.id'] || req.body?.data?.id || '';
  const manifest = `id:${dataId};request-id:${xReqId};ts:${ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');
  try { return timingSafeEqual(Buffer.from(v1, 'hex'), Buffer.from(expected, 'hex')); }
  catch { return false; }
}

// Inicia o teste gratis da conta recem-criada. Roda na mesma transacao do INSERT de
// tenants/users: ou a conta nasce com o teste, ou nao nasce. O DO NOTHING protege contra
// sobrescrever uma assinatura ja existente (nunca deveria haver uma aqui, mas o teste
// gratis jamais pode reiniciar o prazo de quem ja pagou).
async function startTrial(client, tenantId) {
  await client.query(
    `INSERT INTO subscriptions (tenant_id, status, expires_at, updated_at)
     VALUES ($1, 'trial', now() + make_interval(days => $2), now())
     ON CONFLICT (tenant_id) DO NOTHING`,
    [tenantId, TRIAL_DAYS]
  );
}

// Ponto unico de verdade sobre "essa conta pode usar o app": assinatura paga ativa OU
// teste gratis dentro do prazo. Usado pelo middleware e pelo /subscriptions/status para
// que a tela do cliente e o bloqueio do servidor nunca discordem.
function hasAccess(sub) {
  if (!sub) return false;
  if (sub.status !== 'authorized' && sub.status !== 'trial') return false;
  return !sub.expires_at || new Date(sub.expires_at) > new Date();
}

// --- login / logout / me ---
// Normaliza e-mail: evita contas/tenants duplicados por capitalizacao e falha de login
// ("Joao@x.com" no cadastro vs "joao@x.com" no login ou vindo do Google).
function normEmail(v) {
  return String(v || '').trim().toLowerCase();
}

app.post('/api/login', authLimiter, async (req, res) => {
  const { password } = req.body || {};
  const email = normEmail((req.body || {}).email);

  // Modo legado: senha única (sem email) — mantido para o dono do sistema
  if (!email && typeof password === 'string' && safeEqual(password, APP_PASSWORD)) {
    const token = sign({ u: 'owner' }, SESSION_SECRET);
    setSessionCookie(res, req, token);
    return res.json({ ok: true });
  }

  // Modo multi-tenant: email + senha
  if (email && password) {
    const r = await pool.query(
      'SELECT password_hash, tenant_id, session_version FROM users WHERE email = $1', [email]
    );
    const user = r.rows[0];
    // Roda o scrypt sempre (com hash real ou descartavel) p/ tempo constante.
    const storedHash = (user && user.password_hash) || await DUMMY_HASH_PROMISE;
    const ok = await checkPassword(password, storedHash);
    if (user && user.password_hash && ok) {
      const token = sign({ tenant_id: user.tenant_id, email, sv: user.session_version }, SESSION_SECRET);
      setSessionCookie(res, req, token);
      return res.json({ ok: true });
    }
  }

  res.status(401).json({ ok: false, error: 'credenciais invalidas' });
});

app.post('/api/logout', (req, res) => {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly;${cookieSecure(req)} SameSite=Lax; Path=/; Max-Age=0`);
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  const tok = getCookie(req, COOKIE);
  const body = tok && verify(tok, SESSION_SECRET);
  if (!body) return res.json({ auth: false });
  res.json({
    auth: true,
    email: body.email || null,
    tenantId: body.tenant_id || body.u || 'owner',
  });
});

// --- registro ---
app.post('/api/auth/register', registerLimiter, async (req, res) => {
  const { password, terms_accepted } = req.body || {};
  const email = normEmail((req.body || {}).email);
  if (!email || !password) return res.status(400).json({ error: 'email e senha obrigatorios' });
  if (typeof password !== 'string' || typeof email !== 'string') return res.status(400).json({ error: 'dados invalidos' });
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'e-mail invalido' });
  if (password.length < 8) return res.status(400).json({ error: 'senha deve ter ao menos 8 caracteres' });
  if (password.length > 128) return res.status(400).json({ error: 'senha muito longa (maximo 128)' });
  if (!terms_accepted) return res.status(400).json({ error: 'aceite dos termos e obrigatorio' });

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length) return res.status(409).json({ error: 'email ja cadastrado' });

  const tenantId = 't' + Date.now().toString(36) + randomBytes(4).toString('hex');
  const userId   = 'u' + Date.now().toString(36) + randomBytes(4).toString('hex');
  const hash = await hashPassword(password);

  // Transacao: evita tenant orfao se o INSERT de users falhar.
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('INSERT INTO tenants (id, nome) VALUES ($1, $2)', [tenantId, email]);
    await client.query(
      'INSERT INTO users (id, email, password_hash, tenant_id, terms_accepted_at) VALUES ($1, $2, $3, $4, NOW())',
      [userId, email, hash, tenantId]
    );
    await startTrial(client, tenantId);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    return res.status(500).json({ error: 'falha ao registrar' });
  } finally {
    client.release();
  }

  const token = sign({ tenant_id: tenantId, email, sv: 0 }, SESSION_SECRET);
  setSessionCookie(res, req, token);
  res.json({ ok: true, tenantId });
});

// --- Google OAuth ---
app.get('/api/auth/google/start', authLimiter, (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return res.status(503).json({ error: 'Google OAuth nao configurado' });
  const state = randomBytes(16).toString('hex');
  res.setHeader('Set-Cookie', `oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600`);
  const redirectUri = `${appBaseUrl(req)}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri,
    response_type: 'code', scope: 'openid email profile', state,
  });
  res.redirect(`${GOOGLE_AUTH_URL}?${params}`);
});

app.get('/api/auth/google/callback', async (req, res) => {
  const { code, state } = req.query;
  const storedState = getCookie(req, 'oauth_state');
  res.setHeader('Set-Cookie', 'oauth_state=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
  if (!state || state !== storedState || !code) return res.status(400).send('Requisição inválida');

  const clientId     = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri  = `${appBaseUrl(req)}/api/auth/google/callback`;

  let tokenData;
  try {
    const r = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
    });
    tokenData = await r.json();
  } catch { return res.status(502).send('Falha ao contactar o Google'); }

  if (!tokenData.id_token) return res.status(400).send('Token ausente na resposta do Google');

  let info;
  try {
    const r = await fetch(`${GOOGLE_INFO_URL}?id_token=${tokenData.id_token}`);
    info = await r.json();
  } catch { return res.status(502).send('Falha ao verificar token'); }

  // tokeninfo retorna email_verified como string ('true') ou boolean dependendo do caso.
  const issOk = info.iss === 'accounts.google.com' || info.iss === 'https://accounts.google.com';
  const emailVerified = info.email_verified === true || info.email_verified === 'true';
  if (info.aud !== clientId || !issOk || !emailVerified || !info.email) {
    return res.status(400).send('Token do Google inválido');
  }
  const gEmail = normEmail(info.email);

  let row = (await pool.query('SELECT tenant_id, session_version FROM users WHERE email = $1', [gEmail])).rows[0];
  if (!row) {
    const tenantId = 't' + Date.now().toString(36) + randomBytes(4).toString('hex');
    const userId   = 'u' + Date.now().toString(36) + randomBytes(4).toString('hex');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('INSERT INTO tenants (id, nome) VALUES ($1, $2)', [tenantId, gEmail]);
      await client.query(
        'INSERT INTO users (id, email, google_sub, tenant_id, terms_accepted_at) VALUES ($1, $2, $3, $4, NOW())',
        [userId, gEmail, info.sub, tenantId]
      );
      await startTrial(client, tenantId);
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      return res.status(500).send('Falha ao registrar conta');
    } finally {
      client.release();
    }
    row = { tenant_id: tenantId, session_version: 0 };
  }

  const token = sign({ tenant_id: row.tenant_id, email: gEmail, sv: row.session_version }, SESSION_SECRET);
  setSessionCookie(res, req, token);
  res.redirect('/app');
});

// --- webhook Mercado Pago (fora do middleware — chamado pelo MP, não pelo usuário) ---
app.post('/api/webhook/mercadopago', async (req, res) => {
  res.status(200).end(); // MP exige resposta rápida; processamos após

  if (!validateMpSignature(req)) {
    console.error('[MP webhook] assinatura invalida');
    return;
  }

  const { type, data } = req.body || {};
  if (!data?.id) return;

  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) return;

  try {
    // Fluxo 1: assinatura recorrente no cartao (preapproval) — inalterado.
    if (type === 'subscription_preapproval') {
      const r = await fetch(`https://api.mercadopago.com/preapproval/${data.id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const pa = await r.json();
      const tenantId = pa.external_reference;
      if (!tenantId) return;

      const expiresAt = pa.next_payment_date ? new Date(pa.next_payment_date) : null;
      await pool.query(
        `INSERT INTO subscriptions (tenant_id, status, mp_preapproval_id, expires_at, updated_at)
         VALUES ($1, $2, $3, $4, now())
         ON CONFLICT (tenant_id) DO UPDATE SET
           status=$2, mp_preapproval_id=$3, expires_at=$4, updated_at=now()`,
        [tenantId, pa.status, data.id, expiresAt]
      );
      return;
    }

    // Fluxo 2: pagamento avulso (Pix/boleto). O MP nao gerencia recorrencia, entao mapeamos
    // o status do pagamento para o interno e calculamos expires_at conforme o plano.
    if (type === 'payment') {
      const r = await fetch(`https://api.mercadopago.com/v1/payments/${data.id}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const pay = await r.json();
      const tenantId = pay.external_reference;
      if (!tenantId) return;

      // Plano vem do metadata; fallback: o que gravamos em subscriptions no checkout.
      let plano = pay.metadata?.plano;
      if (!plano) {
        const s = await pool.query('SELECT plano FROM subscriptions WHERE tenant_id = $1', [tenantId]);
        plano = s.rows[0]?.plano || 'mensal';
      }
      // 'approved' nao e um valor aceito pelo CHECK de status; mapeamos para o vocabulario interno.
      const map = { approved: 'authorized', pending: 'pending', in_process: 'pending',
                    in_mediation: 'pending', rejected: 'cancelled', cancelled: 'cancelled',
                    refunded: 'cancelled', charged_back: 'cancelled' };
      const status = map[pay.status] || 'pending';

      let expiresAt = null;
      if (status === 'authorized') {
        const months = PLANOS[plano]?.frequency || 1;
        expiresAt = new Date(); expiresAt.setMonth(expiresAt.getMonth() + months);
      }
      await pool.query(
        `INSERT INTO subscriptions (tenant_id, status, plano, mp_payment_id, expires_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, now())
         ON CONFLICT (tenant_id) DO UPDATE SET
           status=$2, plano=$3, mp_payment_id=$4, expires_at=$5, updated_at=now()`,
        [tenantId, status, plano, String(data.id), expiresAt]
      );
      return;
    }
  } catch (e) {
    console.error('[MP webhook] erro:', e.message);
  }
});

// --- middleware: protege todas as /api/* abaixo ---
app.use('/api', async (req, res, next) => {
  const tok = getCookie(req, COOKIE);
  const body = tok && verify(tok, SESSION_SECRET);
  if (!body) return res.status(401).json({ error: 'nao autenticado' });

  req.tenantId = body.tenant_id || body.u || 'owner';

  // Revogacao de sessao (S7): se o token carrega 'sv', ele precisa bater com o
  // session_version atual do usuario. Tokens antigos (sem 'sv') passam — compat de deploy;
  // a checagem so morde quando session_version for incrementado no futuro.
  if (body.sv !== undefined && body.email) {
    const ur = await pool.query('SELECT session_version FROM users WHERE email = $1', [body.email]);
    const u = ur.rows[0];
    if (u && u.session_version !== body.sv) {
      return res.status(401).json({ error: 'sessao expirada' });
    }
  }

  // Rotas de assinatura liberadas mesmo sem plano ativo (para contratar / consultar status)
  if (req.path.startsWith('/subscriptions')) return next();

  // Tenant legado ('owner') tem acesso irrestrito — dono do sistema
  if (req.tenantId === 'owner') return next();

  // Todos os outros tenants precisam de assinatura ativa (ou teste gratis no prazo)
  const r = await pool.query(
    'SELECT status, expires_at FROM subscriptions WHERE tenant_id = $1', [req.tenantId]
  );
  if (hasAccess(r.rows[0])) return next();
  res.status(402).json({ error: 'assinatura necessaria', subscriptionRequired: true });
});

// --- CHAVE DO GOOGLE PLACES (por tenant) ---
app.get('/api/places-key', async (req, res) => {
  const r = await pool.query('SELECT value FROM kv WHERE tenant_id = $1 AND key = $2', [req.tenantId, 'gplaces_key']);
  res.json({ key: r.rows[0]?.value || null });
});

app.put('/api/places-key', async (req, res) => {
  const { key } = req.body || {};
  if (!key) return res.status(400).json({ error: 'key obrigatoria' });
  try {
    const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'places.displayName' },
      body: JSON.stringify({ textQuery: 'restaurante', languageCode: 'pt-BR', maxResultCount: 3 }),
    });
    const data = await r.json();
    if (data.error) return res.status(422).json({ error: 'chave invalida' });
    await pool.query(
      'INSERT INTO kv (tenant_id, key, value) VALUES ($1, $2, $3) ON CONFLICT (tenant_id, key) DO UPDATE SET value = $3',
      [req.tenantId, 'gplaces_key', key]
    );
    res.json({ ok: true, count: data.places?.length || 0 });
  } catch (e) {
    res.status(502).json({ error: 'falha ao testar chave' });
  }
});

// --- ASSINATURAS ---
// 'active' e o que a tela deve olhar para liberar o app: cobre assinante pago e conta em
// teste, e ja considera o vencimento. 'status' continua sendo o valor cru do banco (o painel
// admin e o suporte precisam distinguir 'trial' de 'authorized').
app.get('/api/subscriptions/status', async (req, res) => {
  if (req.tenantId === 'owner') {
    return res.json({ status: 'authorized', active: true, plano: null, expiresAt: null, trialDaysLeft: null });
  }
  const r = await pool.query(
    'SELECT status, plano, expires_at FROM subscriptions WHERE tenant_id = $1', [req.tenantId]
  );
  const sub = r.rows[0];
  if (!sub) return res.json({ status: 'inactive', active: false, plano: null, expiresAt: null, trialDaysLeft: null });
  const expiresAt = sub.expires_at ? new Date(sub.expires_at).getTime() : null;
  res.json({
    status: sub.status,
    active: hasAccess(sub),
    plano: sub.plano,
    expiresAt,
    // Dias restantes do teste, arredondados p/ cima: 1 = ultimo dia, 0 = acabou.
    trialDaysLeft: sub.status === 'trial' && expiresAt
      ? Math.max(0, Math.ceil((expiresAt - Date.now()) / 86400000))
      : null,
  });
});

const PLANOS = {
  mensal: { label: 'Mensal', valor: 20,  frequency: 1,  frequency_type: 'months' },
  anual:  { label: 'Anual',  valor: 200, frequency: 12, frequency_type: 'months' },
};

app.post('/api/subscriptions/checkout', checkoutLimiter, async (req, res) => {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) return res.status(503).json({ error: 'pagamento nao configurado' });

  const p = PLANOS[req.body?.plano] || PLANOS.mensal;
  const userRow = await pool.query('SELECT email FROM users WHERE tenant_id = $1 LIMIT 1', [req.tenantId]);
  const email = userRow.rows[0]?.email;

  const baseUrl = appBaseUrl(req);
  const body = {
    reason: `Prospect CRM — Plano ${p.label}`,
    auto_recurring: { frequency: p.frequency, frequency_type: p.frequency_type, transaction_amount: p.valor, currency_id: 'BRL' },
    back_url: `${baseUrl}/`,
    notification_url: `${baseUrl}/api/webhook/mercadopago`,
    external_reference: req.tenantId,
    ...(email ? { payer_email: email } : {}),
  };

  try {
    const mpRes = await fetch('https://api.mercadopago.com/preapproval', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(body),
    });
    const data = await mpRes.json();
    if (!data.init_point) return res.status(502).json({ error: 'falha ao criar checkout' });
    res.json({ init_point: data.init_point });
  } catch (e) {
    res.status(502).json({ error: 'falha ao contactar Mercado Pago' });
  }
});

// Checkout AVULSO (Pix/boleto): pagamento unico via Checkout Pro (Preference), sem recorrencia.
// O fluxo de cartao acima (preapproval) segue intocado. Aqui excluimos cartao para os dois
// botoes ficarem distintos: cartao = assinatura automatica; Pix/boleto = pagamento por periodo,
// renovado manualmente. O webhook calcula o expires_at (o MP nao gerencia a recorrencia).
app.post('/api/subscriptions/checkout-avulso', checkoutAvulsoLimiter, async (req, res) => {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) return res.status(503).json({ error: 'pagamento nao configurado' });

  const plano = PLANOS[req.body?.plano] ? req.body.plano : 'mensal';
  const p = PLANOS[plano];
  const userRow = await pool.query('SELECT email FROM users WHERE tenant_id = $1 LIMIT 1', [req.tenantId]);
  const email = userRow.rows[0]?.email;

  const baseUrl = appBaseUrl(req);
  const body = {
    items: [{ title: `Prospect CRM — Plano ${p.label}`, quantity: 1, unit_price: p.valor, currency_id: 'BRL' }],
    payment_methods: { excluded_payment_types: [{ id: 'credit_card' }, { id: 'debit_card' }], installments: 1 },
    back_urls: { success: `${baseUrl}/`, pending: `${baseUrl}/`, failure: `${baseUrl}/` },
    auto_return: 'approved',
    external_reference: req.tenantId,
    metadata: { tenant_id: req.tenantId, plano },
    notification_url: `${baseUrl}/api/webhook/mercadopago`,
    ...(email ? { payer: { email } } : {}),
  };

  try {
    const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(body),
    });
    const data = await mpRes.json();
    if (!data.init_point) return res.status(502).json({ error: 'falha ao criar checkout' });
    // Guarda o plano escolhido (status 'pending') para o webhook saber o periodo mesmo se o
    // metadata nao voltar no evento de pagamento. Nao libera o app (status != 'authorized').
    await pool.query(
      `INSERT INTO subscriptions (tenant_id, status, plano, updated_at)
       VALUES ($1, 'pending', $2, now())
       ON CONFLICT (tenant_id) DO UPDATE SET plano=$2, updated_at=now()`,
      [req.tenantId, plano]
    );
    res.json({ init_point: data.init_point });
  } catch (e) {
    res.status(502).json({ error: 'falha ao contactar Mercado Pago' });
  }
});

// --- LEADS ---
// Remonta uma linha (+ eventos) no formato JSON que o frontend ja consome.
function rowToLead(row) {
  const lead = {
    id: row.id,
    negocio: row.negocio,
    categoria: row.categoria || '',
    nome: row.nome || '',
    phone: row.phone || '',
    email: row.email || '',
    city: row.city || '',
    bairro: row.bairro || '',
    website: row.website || '',
    niche: row.niche || '',
    stage: row.stage,
    tags: {
      contato: row.contato,
      interesse: row.interesse,
      semzap: row.semzap,
      temsite: row.temsite,
    },
    sent: row.sent || {},
    archived: row.archived,
    history: row.history || [],
    createdAt: row.created_at ? new Date(row.created_at).getTime() : Date.now(),
    // Marca d'agua do sync incremental (?since=) — o cliente guarda o maior updatedAt
    // recebido e pede so o que mudou depois dele.
    updatedAt: new Date(row.updated_at).getTime(),
  };
  if (row.greet) lead.greet = row.greet;
  if (row.endereco) lead.endereco = row.endereco;
  if (row.escopo) lead.escopo = row.escopo;
  if (row.archived_at) lead.archivedAt = new Date(row.archived_at).getTime();
  return lead;
}

const VALID_STAGES = new Set(['prospec', 'aguardando', 'interesse', 'followup', 'vencidos']);

// Sem ?since: retorna TODOS os leads como array (carga inicial — formato original).
// Com ?since=<ms>: modo delta do polling — retorna { ids, leads } onde ids sao todos os
// ids do tenant (p/ detectar exclusoes) e leads so os alterados apos o timestamp. Usa o
// indice leads_tenant_updated_idx e evita trafegar o historico inteiro a cada 12s.
app.get('/api/leads', async (req, res) => {
  const since = req.query.since !== undefined ? Number(req.query.since) : null;
  const delta = since !== null && Number.isFinite(since);

  const params = [req.tenantId];
  let where = 'l.tenant_id = $1';
  // date_trunc p/ milissegundos: o watermark do cliente vem de getTime() (ms), mas o
  // timestamptz tem microssegundos — sem truncar, um lead intocado ainda "passa" no >.
  if (delta) { params.push(since); where += " AND date_trunc('milliseconds', l.updated_at) > to_timestamp($2 / 1000.0)"; }

  const r = await pool.query(`
    SELECT l.*,
      COALESCE(
        (SELECT jsonb_agg(
                  jsonb_build_object('label', e.label, 'ts', e.ts, 'msgId', e.msg_id)
                  ORDER BY e.ts
                )
         FROM lead_events e WHERE e.tenant_id = l.tenant_id AND e.lead_id = l.id),
        '[]'::jsonb
      ) AS history
    FROM leads l
    WHERE ${where}
    ORDER BY l.updated_at
  `, params);

  if (!delta) return res.json(r.rows.map(rowToLead));

  const idsR = await pool.query('SELECT id FROM leads WHERE tenant_id = $1', [req.tenantId]);
  res.json({ ids: idsR.rows.map(x => x.id), leads: r.rows.map(rowToLead) });
});

app.put('/api/leads/:id', async (req, res) => {
  const id = req.params.id;
  const lead = req.body;
  if (!lead || typeof lead !== 'object') return res.status(400).json({ error: 'body invalido' });
  const tags = lead.tags || {};
  const stage = VALID_STAGES.has(lead.stage) ? lead.stage : 'prospec';
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // PK composta (tenant_id, id): o ON CONFLICT so casa com o proprio tenant, entao o upsert
    // nunca toca o lead de outra conta — isolamento por construcao (mesmo padrao de custom_messages).
    await client.query(
      `INSERT INTO leads (id, negocio, categoria, nome, phone, city, bairro, website, niche,
                          stage, greet, endereco, contato, interesse, semzap, temsite,
                          sent, escopo, archived, archived_at, created_at, tenant_id, email, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23, now())
       ON CONFLICT (tenant_id, id) DO UPDATE SET
         negocio=$2, categoria=$3, nome=$4, phone=$5, city=$6, bairro=$7, website=$8, niche=$9,
         stage=$10, greet=$11, endereco=$12, contato=$13, interesse=$14, semzap=$15, temsite=$16,
         sent=$17, escopo=$18, archived=$19, archived_at=$20, email=$23, updated_at=now()`,
      [
        id,
        lead.negocio || '',
        lead.categoria || null,
        lead.nome || null,
        lead.phone || null,
        lead.city || null,
        lead.bairro || null,
        lead.website || null,
        lead.niche || null,
        stage,
        lead.greet || null,
        lead.endereco || null,
        !!tags.contato,
        !!tags.interesse,
        !!tags.semzap,
        !!tags.temsite,
        JSON.stringify(lead.sent || {}),
        lead.escopo ? JSON.stringify(lead.escopo) : null,
        !!lead.archived,
        lead.archivedAt ? new Date(lead.archivedAt) : null,
        lead.createdAt ? new Date(lead.createdAt) : new Date(),
        req.tenantId,
        lead.email || null,
      ]
    );
    // o front envia o history completo do lead -> regravamos os eventos desse lead
    // (escopado por tenant_id — nao toca historico de outra conta)
    await client.query(
      'DELETE FROM lead_events WHERE tenant_id = $1 AND lead_id = $2',
      [req.tenantId, id]
    );
    const hist = Array.isArray(lead.history) ? lead.history : [];
    if (hist.length) {
      // Insert unico via jsonb_to_recordset em vez de 1 round-trip por evento.
      await client.query(
        `INSERT INTO lead_events (tenant_id, lead_id, label, ts, msg_id)
         SELECT $1, $2, x.label, x.ts, x.msg_id
         FROM jsonb_to_recordset($3::jsonb) AS x(label text, ts bigint, msg_id text)`,
        [req.tenantId, id, JSON.stringify(hist.map(ev => ({
          label: String(ev.label || ''),
          ts: ev.ts != null ? Number(ev.ts) : null,
          msg_id: ev.msgId || null,
        })))]
      );
    }
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('[leads] falha ao salvar:', e.message);
    res.status(500).json({ error: 'falha ao salvar' });
  } finally {
    client.release();
  }
});

app.delete('/api/leads/:id', async (req, res) => {
  await pool.query('DELETE FROM leads WHERE id = $1 AND tenant_id = $2', [req.params.id, req.tenantId]);
  res.json({ ok: true });
});

// --- KV ---
// Chaves do KV: curtas e sem caracteres especiais (sao nomes internos do frontend).
const KV_KEY_RE = /^[A-Za-z0-9_.-]{1,64}$/;
app.get('/api/kv/:key', async (req, res) => {
  if (!KV_KEY_RE.test(req.params.key)) return res.status(400).json({ error: 'chave invalida' });
  const r = await pool.query('SELECT value FROM kv WHERE tenant_id = $1 AND key = $2', [req.tenantId, req.params.key]);
  if (!r.rows.length) return res.status(404).json({ error: 'nao encontrado' });
  res.json({ value: r.rows[0].value });
});

app.put('/api/kv/:key', async (req, res) => {
  if (!KV_KEY_RE.test(req.params.key)) return res.status(400).json({ error: 'chave invalida' });
  const value = (req.body && req.body.value != null) ? String(req.body.value) : null;
  await pool.query(
    `INSERT INTO kv (tenant_id, key, value) VALUES ($1, $2, $3)
     ON CONFLICT (tenant_id, key) DO UPDATE SET value = $3`,
    [req.tenantId, req.params.key, value]
  );
  res.json({ ok: true });
});

// --- MENSAGENS PERSONALIZADAS (por perfil, tabela relacional) ---
const CM_CATEGORIES = new Set(['first', 'follow', 'reply', 'info']);

app.get('/api/custom-messages', async (req, res) => {
  const r = await pool.query(
    `SELECT id, profile, category, title, body, saudacao, intro, corpo, finalizacao, position
       FROM custom_messages
      WHERE tenant_id = $1
      ORDER BY profile, category, position`,
    [req.tenantId]
  );
  res.json(r.rows);
});

app.put('/api/custom-messages/:id', async (req, res) => {
  const id = req.params.id;
  const m = req.body || {};
  if (!m.profile || typeof m.profile !== 'string') return res.status(400).json({ error: 'profile obrigatorio' });
  if (!CM_CATEGORIES.has(m.category)) return res.status(400).json({ error: 'category invalida' });
  await pool.query(
    `INSERT INTO custom_messages
       (id, tenant_id, profile, category, title, body, saudacao, intro, corpo, finalizacao, position, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now())
     ON CONFLICT (tenant_id, id) DO UPDATE SET
       profile=$3, category=$4, title=$5, body=$6, saudacao=$7, intro=$8, corpo=$9,
       finalizacao=$10, position=$11, updated_at=now()`,
    [
      id, req.tenantId, m.profile, m.category,
      // == null (nao !) preserva string vazia "" (rascunho ainda sem texto) em vez de
      // vira-la null — "" e um estado valido (spin("") e seguro; spin(null) quebra).
      m.title == null ? null : m.title,
      m.body == null ? null : m.body,
      m.saudacao == null ? null : m.saudacao,
      m.intro == null ? null : m.intro,
      m.corpo == null ? null : m.corpo,
      m.finalizacao == null ? null : m.finalizacao,
      Number.isFinite(m.position) ? m.position : 0,
    ]
  );
  res.json({ ok: true });
});

app.delete('/api/custom-messages/:id', async (req, res) => {
  await pool.query('DELETE FROM custom_messages WHERE id = $1 AND tenant_id = $2', [req.params.id, req.tenantId]);
  res.json({ ok: true });
});

// --- ASSETS (binarios: proposta PDF) ---
// upload via JSON { mime, base64 } para simplicidade no frontend
const ASSET_MIMES = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp']);
const ASSET_MAX_BYTES  = 5 * 1024 * 1024;   // 5 MB por arquivo
const ASSET_QUOTA_BYTES = 50 * 1024 * 1024; // 50 MB por tenant
const ASSET_QUOTA_COUNT = 20;               // 20 arquivos por tenant

// Confere se o inicio do arquivo bate com o mime declarado (magic bytes) — impede que um
// mime permitido seja usado para guardar conteudo de outro tipo.
function magicMatchesMime(buf, mime) {
  if (buf.length < 4) return false;
  switch (mime) {
    case 'application/pdf': return buf.slice(0, 4).toString('latin1') === '%PDF';
    case 'image/png':       return buf.slice(0, 4).toString('hex') === '89504e47';
    case 'image/jpeg':      return buf.slice(0, 3).toString('hex') === 'ffd8ff';
    case 'image/webp':      return buf.slice(0, 4).toString('latin1') === 'RIFF'
                                && buf.length >= 12 && buf.slice(8, 12).toString('latin1') === 'WEBP';
    default: return false;
  }
}

app.post('/api/assets', async (req, res) => {
  const { mime, base64 } = req.body || {};
  if (!mime || !base64) return res.status(400).json({ error: 'mime e base64 obrigatorios' });
  if (!ASSET_MIMES.has(mime)) return res.status(415).json({ error: 'tipo de arquivo nao permitido' });
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length > ASSET_MAX_BYTES) {
    return res.status(413).json({ error: 'arquivo muito grande (limite de 5 MB)' });
  }
  if (!magicMatchesMime(bytes, mime)) {
    return res.status(415).json({ error: 'conteudo do arquivo nao corresponde ao tipo declarado' });
  }
  // Quota por tenant: nao deixa um cliente inchar o banco com uploads em loop.
  const q = await pool.query(
    'SELECT count(*)::int AS n, COALESCE(sum(length(bytes)),0)::bigint AS total FROM assets WHERE tenant_id = $1',
    [req.tenantId]
  );
  const used = q.rows[0];
  if (used.n >= ASSET_QUOTA_COUNT || Number(used.total) + bytes.length > ASSET_QUOTA_BYTES) {
    return res.status(413).json({ error: 'limite de armazenamento da conta atingido' });
  }
  const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  await pool.query('INSERT INTO assets (id, mime, bytes, tenant_id) VALUES ($1, $2, $3, $4)', [id, mime, bytes, req.tenantId]);
  res.json({ id });
});

app.get('/api/assets/:id', async (req, res) => {
  const r = await pool.query('SELECT mime, bytes FROM assets WHERE id = $1 AND tenant_id = $2', [req.params.id, req.tenantId]);
  if (!r.rows.length) return res.status(404).end();
  // nosniff + attachment: evita que um arquivo seja interpretado como HTML/script no dominio.
  res.setHeader('Content-Type', r.rows[0].mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', 'attachment');
  res.send(r.rows[0].bytes);
});

// --- IA: variações spintax ---
const OPENAI_API = 'https://api.openai.com/v1/chat/completions';

app.post('/api/ai/spintax-variations', aiLimiter, async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'IA nao configurada' });

  const { saudacao, intro, corpo, finalizacao } = req.body || {};
  if (!saudacao && !intro && !corpo && !finalizacao)
    return res.status(400).json({ error: 'pelo menos um bloco de texto e necessario' });

  const sections = [];
  if (saudacao)    sections.push(`SAUDACAO:\n${saudacao}`);
  if (intro)       sections.push(`INTRO:\n${intro}`);
  if (corpo)       sections.push(`CORPO:\n${corpo}`);
  if (finalizacao) sections.push(`FINALIZACAO:\n${finalizacao}`);

  const prompt = `Você é um especialista em copywriting de vendas para pequenos negócios brasileiros.

Analise cada bloco de mensagem comercial abaixo e gere EXATAMENTE 2 variações de copywriting para cada um.

REGRAS OBRIGATÓRIAS:
- Preserve INTEGRALMENTE todas as variáveis entre chaves: {nome}, {negocio}, {bairro}, {cidade}, {meu_nome}, {empresa}, {produto1}, {produto2}, {meu_bairro}, {meu_endereco}
- Mantenha o mesmo tom e objetivo comercial do original
- Cada variação deve ser diferente do original e entre si
- Responda SOMENTE com JSON válido, sem texto extra antes ou depois
- Formato:
{
  "saudacao": ["variacao 1", "variacao 2"],
  "intro": ["variacao 1", "variacao 2"],
  "corpo": ["variacao 1", "variacao 2"],
  "finalizacao": ["variacao 1", "variacao 2"]
}
- Se um bloco não foi fornecido, retorne []

BLOCOS:
${sections.join('\n\n')}`;

  try {
    const aiRes = await fetch(OPENAI_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!aiRes.ok) {
      const errBody = await aiRes.text();
      console.error('OpenAI API error', aiRes.status, errBody);
      return res.status(502).json({ error: 'falha na API de IA', detail: aiRes.status });
    }
    const aiData = await aiRes.json();
    const rawText = aiData.choices?.[0]?.message?.content || '';
    let parsed;
    try { parsed = JSON.parse(rawText); }
    catch {
      const match = rawText.match(/\{[\s\S]*\}/);
      if (match) try { parsed = JSON.parse(match[0]); } catch { /* fall through */ }
    }
    if (!parsed) {
      console.error('Failed to parse AI response:', rawText);
      return res.status(502).json({ error: 'resposta da IA invalida' });
    }
    res.json({
      saudacao:    Array.isArray(parsed.saudacao)    ? parsed.saudacao.slice(0, 2)    : [],
      intro:       Array.isArray(parsed.intro)       ? parsed.intro.slice(0, 2)       : [],
      corpo:       Array.isArray(parsed.corpo)       ? parsed.corpo.slice(0, 2)       : [],
      finalizacao: Array.isArray(parsed.finalizacao) ? parsed.finalizacao.slice(0, 2) : [],
    });
  } catch (e) {
    console.error('AI endpoint error:', e.message);
    res.status(502).json({ error: 'falha ao contactar IA' });
  }
});

// --- estaticos ---
// HTML/JS/CSS sem cache: garante que todo deploy apareça na hora (sem versao presa no
// navegador). JS entrou aqui porque os módulos do front (mensagens.js/leads.js etc.)
// compartilham funções/globais entre si — uma versão desatualizada de um arquivo ao lado
// da versão nova de outro quebra a aplicação (ex.: função removida/renomeada).
// cacheControl:false desliga o Cache-Control automático do express.static (que sempre
// sobrescreveria o nosso com "public, max-age=0"), deixando o setHeaders abaixo decidir.
//
// O header Cache-Control por si só depende de todas as camadas intermediárias (proxy do
// proxy reverso, CDN, etc.) respeitarem-no — o que nem sempre acontece. Por isso o
// index.html tambem recebe cache busting real: os <script>/<link> locais (js/*.js,
// css/*.css) ganham uma querystring de versão (?v=<timestamp do boot do processo>) — como
// deploy = processo novo = versão nova, a URL muda a cada deploy e força um fetch novo em
// QUALQUER camada de cache, já que elas indexam por URL.
const ASSET_VERSION = BOOT_TIME.toString(36);
const indexHtmlPath = path.join(__dirname, 'public', 'index.html');
const landingHtmlPath = path.join(__dirname, 'public', 'landing.html');
const accessHtmlPath = path.join(__dirname, 'public', 'access.html');
let indexHtmlCache = null;
function versionedIndexHtml() {
  if (indexHtmlCache) return indexHtmlCache;
  const raw = fs.readFileSync(indexHtmlPath, 'utf8');
  indexHtmlCache = raw.replace(
    /(src="\/js\/[^"]+\.js|href="\/css\/[^"]+\.css)"/g,
    `$1?v=${ASSET_VERSION}"`
  );
  return indexHtmlCache;
}

// A raiz publica explica o produto para visitantes, buscadores e filtros corporativos.
app.get(['/', '/index.html'], (req, res) => {
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(landingHtmlPath);
});

// A interface interna nunca e entregue antes da autenticacao. Sem sessao valida,
// /app mostra somente a tela de acesso (sem Kanban, leads, contratos ou dados).
app.get(['/app', '/app/'], (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  const tok = getCookie(req, COOKIE);
  const body = tok && verify(tok, SESSION_SECRET);
  if (!body) return res.sendFile(accessHtmlPath);
  res.type('html').send(versionedIndexHtml());
});
app.get('/landing.html', (req, res) => res.redirect(301, '/'));
app.get('/access.html', (req, res) => res.redirect(302, '/app'));
app.use(express.static(path.join(__dirname, 'public'), {
  index: false,
  cacheControl: false,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html') || filePath.endsWith('.js') || filePath.endsWith('.css')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
    if (filePath.endsWith('.html')) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    }
  }
}));
app.get('*', (req, res) => {
  res.status(404).type('text').send('Pagina nao encontrada');
});

// Só inicia o servidor quando executado diretamente (node server.js).
// Em testes, o app é importado e init()/pool são chamados pelo proprio teste.
if (require.main === module) {
  init()
    .then(() => {
      const server = app.listen(PORT, () => console.log('Prospect CRM on :' + PORT));
      // Graceful shutdown: no redeploy a plataforma envia SIGTERM. Paramos de aceitar
      // conexoes novas, deixamos as em voo terminarem e fechamos o pool. O timer de
      // seguranca forca a saida se algo travar (unref p/ nao segurar o process).
      const shutdown = () => {
        server.close(async () => {
          try { await pool.end(); } catch { /* ignore */ }
          process.exit(0);
        });
        setTimeout(() => process.exit(1), 10_000).unref();
      };
      process.on('SIGTERM', shutdown);
      process.on('SIGINT', shutdown);
    })
    .catch(err => { console.error('Falha ao iniciar:', err); process.exit(1); });
}

module.exports = { app, init, pool };
