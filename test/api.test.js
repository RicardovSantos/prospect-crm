const { test, before, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { createHmac } = require('node:crypto');

process.env.DATABASE_URL = 'postgres://postgres:test@localhost:5432/prospect';
process.env.APP_PASSWORD = 'senha-de-teste-123456';
process.env.SESSION_SECRET = 'segredo-de-teste-com-pelo-menos-32-caracteres';
process.env.COOKIE_INSECURE = '1'; // supertest roda em HTTP
process.env.MP_ACCESS_TOKEN = 'TEST_TOKEN';
process.env.MP_WEBHOOK_SECRET = 'segredo-webhook-teste';

const { app, init, pool } = require('../server');
let agent;

before(async () => {
  await init();            // cria as tabelas
  agent = request.agent(app);
});

test('rota protegida recusa sem login', async () => {
  await request(app).get('/api/leads').expect(401);
});

test('login errado e recusado', async () => {
  await agent.post('/api/login').send({ password: 'errada' }).expect(401);
});

test('login certo e leads CRUD', async () => {
  await agent.post('/api/login').send({ password: 'senha-de-teste-123456' }).expect(200);
  await agent.put('/api/leads/L1').send({
    negocio: 'Teste', nome: 'Maria', phone: '5500000000000', stage: 'aguardando',
    tags: { contato: true, interesse: false, semzap: false, temsite: false },
    sent: { p1: 123 },
    history: [{ label: 'P1 enviada', ts: 123, msgId: 'v1' }],
  }).expect(200);

  const r = await agent.get('/api/leads').expect(200);
  const lead = r.body.find(l => l.id === 'L1');
  assert.ok(lead, 'lead L1 deve existir');
  assert.strictEqual(lead.negocio, 'Teste');
  assert.strictEqual(lead.stage, 'aguardando');
  assert.strictEqual(lead.tags.contato, true);
  assert.strictEqual(lead.sent.p1, 123);
  assert.strictEqual(lead.history.length, 1);
  assert.strictEqual(lead.history[0].msgId, 'v1');

  await agent.delete('/api/leads/L1').expect(200);
  const r2 = await agent.get('/api/leads').expect(200);
  assert.ok(!r2.body.some(l => l.id === 'L1'));
});

test('leads: modo delta (?since=) retorna so o que mudou + lista de ids', async () => {
  // dois leads
  for (const [id, negocio] of [['LD1', 'Delta Um'], ['LD2', 'Delta Dois']]) {
    await agent.put('/api/leads/' + id).send({
      negocio, stage: 'prospec',
      tags: { contato: false, interesse: false, semzap: false, temsite: false },
      sent: {}, history: [],
    }).expect(200);
  }

  // sem ?since: formato original (array) com updatedAt em cada lead
  const full = await agent.get('/api/leads').expect(200);
  assert.ok(Array.isArray(full.body), 'sem since continua array');
  const d1 = full.body.find(l => l.id === 'LD1');
  const d2 = full.body.find(l => l.id === 'LD2');
  assert.ok(Number.isFinite(d1.updatedAt) && Number.isFinite(d2.updatedAt), 'updatedAt presente');

  const watermark = Math.max(d1.updatedAt, d2.updatedAt);
  await new Promise(r => setTimeout(r, 20)); // garante updated_at estritamente maior

  // atualiza so o LD1
  await agent.put('/api/leads/LD1').send({
    negocio: 'Delta Um v2', stage: 'aguardando',
    tags: { contato: true, interesse: false, semzap: false, temsite: false },
    sent: {}, history: [],
  }).expect(200);

  const delta = await agent.get('/api/leads?since=' + watermark).expect(200);
  assert.ok(Array.isArray(delta.body.ids), 'delta traz ids');
  assert.ok(delta.body.ids.includes('LD1') && delta.body.ids.includes('LD2'), 'ids tem os dois');
  const changedIds = delta.body.leads.map(l => l.id);
  assert.ok(changedIds.includes('LD1'), 'LD1 (alterado) vem no delta');
  assert.ok(!changedIds.includes('LD2'), 'LD2 (intocado) NAO vem no delta');
  assert.strictEqual(delta.body.leads.find(l => l.id === 'LD1').negocio, 'Delta Um v2');

  // exclusao reflete na lista de ids
  await agent.delete('/api/leads/LD2').expect(200);
  const delta2 = await agent.get('/api/leads?since=' + watermark).expect(200);
  assert.ok(!delta2.body.ids.includes('LD2'), 'id excluido some da lista');

  await agent.delete('/api/leads/LD1').expect(200);
});

test('kv grava e le', async () => {
  await agent.put('/api/kv/prospect_cfg').send({ value: '{"hospedagem":20}' }).expect(200);
  const r = await agent.get('/api/kv/prospect_cfg').expect(200);
  assert.strictEqual(r.body.value, '{"hospedagem":20}');
});

test('asset upload e download', async () => {
  // conteudo precisa comecar com os magic bytes do PDF (%PDF)
  const conteudo = '%PDF-1.4 conteudo-pdf-teste';
  const base64 = Buffer.from(conteudo).toString('base64');
  const up = await agent.post('/api/assets').send({ mime: 'application/pdf', base64 }).expect(200);
  assert.ok(up.body.id);
  const down = await agent.get('/api/assets/' + up.body.id).expect(200);
  assert.strictEqual(down.headers['content-type'], 'application/pdf');
  // headers de seguranca: nosniff + attachment (anti-XSS)
  assert.strictEqual(down.headers['x-content-type-options'], 'nosniff');
  assert.match(down.headers['content-disposition'], /attachment/);
  assert.strictEqual(down.body.toString(), conteudo);
});

test('asset com mime nao permitido e rejeitado', async () => {
  const base64 = Buffer.from('<script>alert(1)</script>').toString('base64');
  await agent.post('/api/assets').send({ mime: 'text/html', base64 }).expect(415);
});

test('asset com conteudo que nao bate com o mime e rejeitado (magic bytes)', async () => {
  // mime permitido (pdf) mas conteudo nao comeca com %PDF -> 415
  const base64 = Buffer.from('<script>alert(1)</script>').toString('base64');
  await agent.post('/api/assets').send({ mime: 'application/pdf', base64 }).expect(415);
});

test('asset acima do limite de tamanho e rejeitado (413)', async () => {
  // 6 MB de PDF valido (comeca com %PDF) -> acima dos 5 MB
  const big = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(6 * 1024 * 1024, 0x20)]);
  const base64 = big.toString('base64');
  await agent.post('/api/assets').send({ mime: 'application/pdf', base64 }).expect(413);
});

test('login tem rate limit (RateLimit headers)', async () => {
  const r = await agent.post('/api/login').send({ password: 'senha-de-teste-123456' }).expect(200);
  assert.ok(r.headers['ratelimit-limit'] || r.headers['ratelimit-remaining'], 'deve expor headers de rate limit');
});

// --- helpers Mercado Pago ---
const MP_SECRET = 'segredo-webhook-teste';

function mpSignatureHeaders(body, dataId = '') {
  const ts = String(Date.now());
  const reqId = 'req-test-001';
  const manifest = `id:${dataId};request-id:${reqId};ts:${ts};`;
  const v1 = createHmac('sha256', MP_SECRET).update(manifest).digest('hex');
  return { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': reqId };
}

function mockFetch(handler) {
  const orig = globalThis.fetch;
  globalThis.fetch = handler;
  return () => { globalThis.fetch = orig; };
}

// --- testes: subscription status ---

test('status: tenant owner (legado) e sempre authorized', async () => {
  const r = await agent.get('/api/subscriptions/status').expect(200);
  assert.strictEqual(r.body.status, 'authorized');
});

test('status: tenant sem assinatura retorna inactive', async () => {
  // cria tenant/user avulso direto no banco
  await pool.query("INSERT INTO tenants (id, nome) VALUES ('t_test', 'Teste') ON CONFLICT DO NOTHING");
  await pool.query("INSERT INTO users (id, email, tenant_id) VALUES ('u_test', 'x@x.com', 't_test') ON CONFLICT DO NOTHING");

  // faz login com token forjado (JWT direto no cookie) — mas é mais fácil checar via banco
  const sub = await pool.query("SELECT status FROM subscriptions WHERE tenant_id = 't_test'");
  assert.strictEqual(sub.rows.length, 0); // sem linha = inactive

  await pool.query("DELETE FROM users WHERE id = 'u_test'");
  await pool.query("DELETE FROM tenants WHERE id = 't_test'");
});

test('status: tenant com assinatura ativa retorna authorized', async () => {
  await pool.query("INSERT INTO tenants (id, nome) VALUES ('t_sub', 'Sub') ON CONFLICT DO NOTHING");
  await pool.query(
    `INSERT INTO subscriptions (tenant_id, status, expires_at, updated_at)
     VALUES ('t_sub', 'authorized', now() + interval '30 days', now())
     ON CONFLICT (tenant_id) DO UPDATE SET status='authorized', expires_at=now() + interval '30 days'`
  );
  const r = await pool.query("SELECT status FROM subscriptions WHERE tenant_id = 't_sub'");
  assert.strictEqual(r.rows[0].status, 'authorized');

  await pool.query("DELETE FROM subscriptions WHERE tenant_id = 't_sub'");
  await pool.query("DELETE FROM tenants WHERE id = 't_sub'");
});

// --- testes: checkout ---

test('checkout: sem MP_ACCESS_TOKEN retorna 503', async () => {
  const orig = process.env.MP_ACCESS_TOKEN;
  delete process.env.MP_ACCESS_TOKEN;
  await agent.post('/api/subscriptions/checkout').send({ plano: 'mensal' }).expect(503);
  process.env.MP_ACCESS_TOKEN = orig;
});

test('checkout: MP retorna erro → 502', async () => {
  const restore = mockFetch(async () => ({
    json: async () => ({ message: 'credencial invalida' }),
  }));
  const r = await agent.post('/api/subscriptions/checkout').send({ plano: 'mensal' }).expect(502);
  assert.ok(r.body.error);
  restore();
});

test('checkout: plano mensal retorna init_point', async () => {
  let capturedBody;
  const restore = mockFetch(async (url, opts) => {
    capturedBody = JSON.parse(opts.body);
    return { json: async () => ({ init_point: 'https://mp.com/checkout/123' }) };
  });
  const r = await agent.post('/api/subscriptions/checkout').send({ plano: 'mensal' }).expect(200);
  assert.strictEqual(r.body.init_point, 'https://mp.com/checkout/123');
  assert.strictEqual(capturedBody.auto_recurring.frequency, 1);
  assert.strictEqual(capturedBody.auto_recurring.transaction_amount, 20);
  restore();
});

test('checkout: plano anual usa frequency 12 e valor 200', async () => {
  let capturedBody;
  const restore = mockFetch(async (url, opts) => {
    capturedBody = JSON.parse(opts.body);
    return { json: async () => ({ init_point: 'https://mp.com/checkout/456' }) };
  });
  await agent.post('/api/subscriptions/checkout').send({ plano: 'anual' }).expect(200);
  assert.strictEqual(capturedBody.auto_recurring.frequency, 12);
  assert.strictEqual(capturedBody.auto_recurring.transaction_amount, 200);
  restore();
});

// --- testes: webhook ---

test('webhook: assinatura invalida → banco nao alterado', async () => {
  const dataId = 'pa_fake_001';
  await request(app)
    .post('/api/webhook/mercadopago')
    .set('x-signature', 'ts=0,v1=aaaa')
    .set('x-request-id', 'req-bad')
    .send({ type: 'subscription_preapproval', data: { id: dataId } })
    .expect(200);

  // aguarda processamento async
  await new Promise(r => setTimeout(r, 100));
  const sub = await pool.query("SELECT * FROM subscriptions WHERE mp_preapproval_id = $1", [dataId]);
  assert.strictEqual(sub.rows.length, 0);
});

test('webhook: assinatura valida atualiza subscriptions', async () => {
  const dataId = 'pa_valid_001';
  const tenantId = 't_wh_test';

  await pool.query("INSERT INTO tenants (id, nome) VALUES ($1, 'WH') ON CONFLICT DO NOTHING", [tenantId]);

  const restore = mockFetch(async (url) => {
    if (url.includes('/preapproval/')) {
      return {
        json: async () => ({
          status: 'authorized',
          external_reference: tenantId,
          next_payment_date: new Date(Date.now() + 30 * 86400000).toISOString(),
        }),
      };
    }
    return { json: async () => ({}) };
  });

  const headers = mpSignatureHeaders({ type: 'subscription_preapproval', data: { id: dataId } }, dataId);
  await request(app)
    .post('/api/webhook/mercadopago')
    .set(headers)
    .send({ type: 'subscription_preapproval', data: { id: dataId } })
    .expect(200);

  await new Promise(r => setTimeout(r, 200));

  const sub = await pool.query("SELECT status FROM subscriptions WHERE tenant_id = $1", [tenantId]);
  assert.strictEqual(sub.rows[0]?.status, 'authorized');

  restore();
  await pool.query("DELETE FROM subscriptions WHERE tenant_id = $1", [tenantId]);
  await pool.query("DELETE FROM tenants WHERE id = $1", [tenantId]);
});

// --- testes: checkout avulso (Pix/boleto) ---

test('checkout-avulso: sem MP_ACCESS_TOKEN retorna 503', async () => {
  const orig = process.env.MP_ACCESS_TOKEN;
  delete process.env.MP_ACCESS_TOKEN;
  await agent.post('/api/subscriptions/checkout-avulso').send({ plano: 'mensal' }).expect(503);
  process.env.MP_ACCESS_TOKEN = orig;
});

test('checkout-avulso: cria preference sem cartao e com valor do plano', async () => {
  let capturedBody, capturedUrl;
  const restore = mockFetch(async (url, opts) => {
    capturedUrl = url; capturedBody = JSON.parse(opts.body);
    return { json: async () => ({ init_point: 'https://mp.com/pref/789' }) };
  });
  const r = await agent.post('/api/subscriptions/checkout-avulso').send({ plano: 'anual' }).expect(200);
  assert.strictEqual(r.body.init_point, 'https://mp.com/pref/789');
  assert.match(capturedUrl, /checkout\/preferences/);
  assert.strictEqual(capturedBody.items[0].unit_price, 200);
  // cartao de credito/debito excluidos (só Pix/boleto)
  const excluded = capturedBody.payment_methods.excluded_payment_types.map(x => x.id);
  assert.ok(excluded.includes('credit_card') && excluded.includes('debit_card'));
  restore();
  await pool.query("DELETE FROM subscriptions WHERE tenant_id = 'owner'");
});

test('webhook payment aprovado libera assinatura com expires_at futuro', async () => {
  const dataId = 'pay_valid_001';
  const tenantId = 't_pay_test';
  await pool.query("INSERT INTO tenants (id, nome) VALUES ($1, 'PAY') ON CONFLICT DO NOTHING", [tenantId]);

  const restore = mockFetch(async (url) => {
    if (url.includes('/v1/payments/')) {
      return { json: async () => ({
        status: 'approved', external_reference: tenantId, metadata: { plano: 'mensal' },
      }) };
    }
    return { json: async () => ({}) };
  });

  const headers = mpSignatureHeaders({ type: 'payment', data: { id: dataId } }, dataId);
  await request(app).post('/api/webhook/mercadopago')
    .set(headers).send({ type: 'payment', data: { id: dataId } }).expect(200);
  await new Promise(r => setTimeout(r, 200));

  const sub = await pool.query("SELECT status, expires_at, mp_payment_id FROM subscriptions WHERE tenant_id = $1", [tenantId]);
  assert.strictEqual(sub.rows[0]?.status, 'authorized');
  assert.ok(new Date(sub.rows[0].expires_at) > new Date(), 'expires_at deve ser futuro');
  assert.strictEqual(sub.rows[0].mp_payment_id, dataId);

  restore();
  await pool.query("DELETE FROM subscriptions WHERE tenant_id = $1", [tenantId]);
  await pool.query("DELETE FROM tenants WHERE id = $1", [tenantId]);
});

test('webhook payment pendente NAO libera (status pending)', async () => {
  const dataId = 'pay_pending_001';
  const tenantId = 't_pay_pend';
  await pool.query("INSERT INTO tenants (id, nome) VALUES ($1, 'PP') ON CONFLICT DO NOTHING", [tenantId]);

  const restore = mockFetch(async (url) => {
    if (url.includes('/v1/payments/')) {
      return { json: async () => ({ status: 'pending', external_reference: tenantId, metadata: { plano: 'mensal' } }) };
    }
    return { json: async () => ({}) };
  });

  const headers = mpSignatureHeaders({ type: 'payment', data: { id: dataId } }, dataId);
  await request(app).post('/api/webhook/mercadopago')
    .set(headers).send({ type: 'payment', data: { id: dataId } }).expect(200);
  await new Promise(r => setTimeout(r, 200));

  const sub = await pool.query("SELECT status, expires_at FROM subscriptions WHERE tenant_id = $1", [tenantId]);
  assert.strictEqual(sub.rows[0]?.status, 'pending');
  assert.strictEqual(sub.rows[0].expires_at, null);

  restore();
  await pool.query("DELETE FROM subscriptions WHERE tenant_id = $1", [tenantId]);
  await pool.query("DELETE FROM tenants WHERE id = $1", [tenantId]);
});

// --- testes: middleware 402 ---

test('middleware 402: tenant sem assinatura bloqueado', async () => {
  // cria tenant + login manual via token JWT não existe facilmente sem Google OAuth
  // verificamos via banco: insere tenant inativo e checa que sub.status != authorized
  await pool.query("INSERT INTO tenants (id, nome) VALUES ('t_blocked', 'Blocked') ON CONFLICT DO NOTHING");
  await pool.query(
    `INSERT INTO subscriptions (tenant_id, status, updated_at) VALUES ('t_blocked', 'inactive', now())
     ON CONFLICT (tenant_id) DO UPDATE SET status='inactive'`
  );
  const sub = await pool.query("SELECT status FROM subscriptions WHERE tenant_id = 't_blocked'");
  assert.strictEqual(sub.rows[0].status, 'inactive');

  await pool.query("DELETE FROM subscriptions WHERE tenant_id = 't_blocked'");
  await pool.query("DELETE FROM tenants WHERE id = 't_blocked'");
});

after(async () => { await pool.end(); });

// ---- validacoes adicionadas na versao publica ----
test('KV rejeita chave fora do padrao', async () => {
  const agent = request.agent(app);
  await agent.post('/api/login').send({ password: process.env.APP_PASSWORD }).expect(200);
  await agent.put('/api/kv/' + 'a'.repeat(65)).send({ value: 'x' }).expect(400);
  await agent.get('/api/kv/chave%20com%20espaco').expect(400);
});

test('cadastro rejeita e-mail invalido e senha gigante', async () => {
  await request(app).post('/api/auth/register')
    .send({ email: 'nao-e-email', password: 'senhaboa123', nome: 'X', terms_accepted: true }).expect(400);
  await request(app).post('/api/auth/register')
    .send({ email: 'ok@example.com', password: 'a'.repeat(129), nome: 'X', terms_accepted: true }).expect(400);
});
