// T1 (refinamento.md): prova que um tenant nao le nem escreve dados de outro.
// Sessoes sao forjadas assinando o cookie direto com o SESSION_SECRET de teste
// (o login multi-tenant normal exigiria criar usuarios com senha).
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');

process.env.DATABASE_URL = 'postgres://postgres:test@localhost:5432/prospect';
process.env.APP_PASSWORD = 'senha-de-teste-123456';
process.env.SESSION_SECRET = 'segredo-de-teste-com-pelo-menos-32-caracteres';
process.env.COOKIE_INSECURE = '1';

const { app, init, pool } = require('../server');
const { sign } = require('../auth');

const T_A = 't_iso_a';
const T_B = 't_iso_b';
const LEAD_ID = 'L_iso_1';

function cookieFor(tenantId) {
  const token = sign({ tenant_id: tenantId, email: tenantId + '@teste.com' }, 'segredo-de-teste-com-pelo-menos-32-caracteres');
  return 'sid=' + encodeURIComponent(token);
}
const asA = () => cookieFor(T_A);
const asB = () => cookieFor(T_B);

// Tenants extras: sem assinatura (T2) e com usuario para revogacao de sessao (S7).
const T_NOSUB = 't_iso_nosub';
const T_SV = 't_iso_sv';
const SV_EMAIL = 't_iso_sv@teste.com';

before(async () => {
  await init();
  // tenants com assinatura ativa (o middleware bloqueia com 402 sem ela)
  for (const t of [T_A, T_B, T_SV]) {
    await pool.query('INSERT INTO tenants (id, nome) VALUES ($1, $1) ON CONFLICT DO NOTHING', [t]);
    await pool.query(
      `INSERT INTO subscriptions (tenant_id, status, expires_at, updated_at)
       VALUES ($1, 'authorized', now() + interval '30 days', now())
       ON CONFLICT (tenant_id) DO UPDATE SET status='authorized', expires_at=now() + interval '30 days'`,
      [t]
    );
  }
  // T_NOSUB: tenant existe, mas sem linha em subscriptions (para o teste do 402)
  await pool.query('INSERT INTO tenants (id, nome) VALUES ($1, $1) ON CONFLICT DO NOTHING', [T_NOSUB]);
  // Usuario do T_SV com session_version 0 (para o teste de revogacao)
  await pool.query(
    `INSERT INTO users (id, email, tenant_id, session_version) VALUES ($1, $2, $3, 0)
     ON CONFLICT (email) DO UPDATE SET session_version = 0`,
    ['u_iso_sv', SV_EMAIL, T_SV]
  );
});

after(async () => {
  const ids = [T_A, T_B, T_NOSUB, T_SV];
  await pool.query('DELETE FROM users WHERE tenant_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM leads WHERE tenant_id = ANY($1)', [ids]); // cascata apaga lead_events
  await pool.query('DELETE FROM kv WHERE tenant_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM assets WHERE tenant_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM custom_messages WHERE tenant_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM subscriptions WHERE tenant_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM tenants WHERE id = ANY($1)', [ids]);
  await pool.end();
});

test('leads: tenant B nao ve o lead do tenant A', async () => {
  await request(app).put('/api/leads/' + LEAD_ID).set('Cookie', asA()).send({
    negocio: 'Negocio do A', stage: 'prospec',
    tags: { contato: false, interesse: false, semzap: false, temsite: false },
    sent: {}, history: [{ label: 'P1 enviada', ts: 111, msgId: 'v1' }],
  }).expect(200);

  const rA = await request(app).get('/api/leads').set('Cookie', asA()).expect(200);
  assert.ok(rA.body.some(l => l.id === LEAD_ID), 'A deve ver o proprio lead');

  const rB = await request(app).get('/api/leads').set('Cookie', asB()).expect(200);
  assert.ok(!rB.body.some(l => l.id === LEAD_ID), 'B NAO pode ver o lead do A');
});

test('leads: PUT do B com o id do A cria lead proprio do B, sem tocar no do A (S1 / PK composta)', async () => {
  // Com PK (tenant_id, id), o mesmo id em outra conta e um lead diferente: o PUT do B
  // cria/atualiza SOMENTE a linha do B; o lead do A fica intacto.
  await request(app).put('/api/leads/' + LEAD_ID).set('Cookie', asB()).send({
    negocio: 'Do B', stage: 'vencidos',
    tags: { contato: true, interesse: true, semzap: true, temsite: true },
    sent: {}, history: [{ label: 'evento do B', ts: 999, msgId: 'b1' }],
  }).expect(200);

  const rA = await request(app).get('/api/leads').set('Cookie', asA()).expect(200);
  const leadA = rA.body.find(l => l.id === LEAD_ID);
  assert.ok(leadA, 'lead do A continua existindo');
  assert.strictEqual(leadA.negocio, 'Negocio do A', 'dados do A intactos');
  assert.strictEqual(leadA.stage, 'prospec', 'stage do A intacto');
  assert.strictEqual(leadA.history.length, 1, 'historico do A intacto');
  assert.strictEqual(leadA.history[0].msgId, 'v1', 'evento do A preservado (nao virou o do B)');

  const rB = await request(app).get('/api/leads').set('Cookie', asB()).expect(200);
  const leadB = rB.body.find(l => l.id === LEAD_ID);
  assert.ok(leadB, 'B tem o proprio lead com o mesmo id');
  assert.strictEqual(leadB.negocio, 'Do B', 'lead do B tem os dados do B');
  assert.strictEqual(leadB.history[0].msgId, 'b1', 'historico do B e o do B');
});

test('leads: DELETE do B remove so o lead do B, o do A permanece', async () => {
  await request(app).delete('/api/leads/' + LEAD_ID).set('Cookie', asB()).expect(200);
  const rA = await request(app).get('/api/leads').set('Cookie', asA()).expect(200);
  assert.ok(rA.body.some(l => l.id === LEAD_ID), 'lead do A continua existindo apos DELETE do B');
  const rB = await request(app).get('/api/leads').set('Cookie', asB()).expect(200);
  assert.ok(!rB.body.some(l => l.id === LEAD_ID), 'lead do B foi removido');
});

test('kv: chave do tenant A e invisivel para o tenant B', async () => {
  await request(app).put('/api/kv/iso_teste').set('Cookie', asA())
    .send({ value: 'segredo-do-A' }).expect(200);

  const rA = await request(app).get('/api/kv/iso_teste').set('Cookie', asA()).expect(200);
  assert.strictEqual(rA.body.value, 'segredo-do-A');

  await request(app).get('/api/kv/iso_teste').set('Cookie', asB()).expect(404);
});

test('assets: arquivo do tenant A e inacessivel para o tenant B', async () => {
  const base64 = Buffer.from('%PDF-1.4 pdf-do-tenant-a').toString('base64');
  const up = await request(app).post('/api/assets').set('Cookie', asA())
    .send({ mime: 'application/pdf', base64 }).expect(200);

  await request(app).get('/api/assets/' + up.body.id).set('Cookie', asA()).expect(200);
  await request(app).get('/api/assets/' + up.body.id).set('Cookie', asB()).expect(404);
});

test('custom-messages: mensagens do tenant A nao aparecem nem sao alteraveis pelo B', async () => {
  await request(app).put('/api/custom-messages/m_iso_1').set('Cookie', asA())
    .send({ profile: 'webdev', category: 'first', title: 'Msg do A', body: 'oi' }).expect(200);

  const rB = await request(app).get('/api/custom-messages').set('Cookie', asB()).expect(200);
  assert.ok(!rB.body.some(m => m.id === 'm_iso_1'), 'B nao ve a mensagem do A');

  // PK e (tenant_id, id): o PUT do B com o mesmo id cria a linha DELE, sem tocar a do A
  await request(app).put('/api/custom-messages/m_iso_1').set('Cookie', asB())
    .send({ profile: 'webdev', category: 'first', title: 'Msg do B', body: 'tchau' }).expect(200);

  const rA = await request(app).get('/api/custom-messages').set('Cookie', asA()).expect(200);
  const mA = rA.body.find(m => m.id === 'm_iso_1');
  assert.strictEqual(mA.title, 'Msg do A', 'mensagem do A intacta');
});

// T2: tenant autenticado mas sem assinatura ativa recebe 402 nas rotas do app.
test('402: tenant sem assinatura e bloqueado via HTTP', async () => {
  const r = await request(app).get('/api/leads')
    .set('Cookie', cookieFor(T_NOSUB)).expect(402);
  assert.strictEqual(r.body.subscriptionRequired, true);
});

// S7: token com session_version desatualizado e recusado; sem sv (legado) segue valido.
test('S7: token com sv desatualizado -> 401; sv correto -> 200', async () => {
  const cookieSv = (sv) => 'sid=' + encodeURIComponent(
    sign({ tenant_id: T_SV, email: SV_EMAIL, sv }, 'segredo-de-teste-com-pelo-menos-32-caracteres')
  );
  // sv do banco e 0; token com sv=1 (revogado) -> 401
  await request(app).get('/api/leads').set('Cookie', cookieSv(1)).expect(401);
  // token com sv=0 (bate com o banco) + assinatura ativa -> 200
  await request(app).get('/api/leads').set('Cookie', cookieSv(0)).expect(200);
});

test('S7: token legado sem sv continua valido (compat de deploy)', async () => {
  // cookieFor NAO inclui sv; deve passar a checagem de revogacao
  await request(app).get('/api/leads').set('Cookie', cookieFor(T_SV)).expect(200);
});
