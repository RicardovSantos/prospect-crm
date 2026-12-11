// Teste gratis de 7 dias: toda conta nova nasce com acesso completo por um periodo e,
// quando ele vence, volta a cair no mesmo 402 de quem nunca assinou.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');

process.env.DATABASE_URL = 'postgres://postgres:test@localhost:5432/prospect';
process.env.APP_PASSWORD = 'senha-de-teste-123456';
process.env.SESSION_SECRET = 'segredo-de-teste-com-pelo-menos-32-caracteres';
process.env.COOKIE_INSECURE = '1';

const { app, init, pool } = require('../server');

const EMAIL = 'trial-novo@teste.com';
let tenantId, cookie;

before(async () => {
  await init();
  await pool.query('DELETE FROM users WHERE email = $1', [EMAIL]);
});

after(async () => {
  if (tenantId) {
    await pool.query('DELETE FROM leads WHERE tenant_id = $1', [tenantId]);
    await pool.query('DELETE FROM subscriptions WHERE tenant_id = $1', [tenantId]);
    await pool.query('DELETE FROM users WHERE tenant_id = $1', [tenantId]);
    await pool.query('DELETE FROM tenants WHERE id = $1', [tenantId]);
  }
  await pool.end();
});

test('registro cria assinatura de teste com 7 dias de prazo', async () => {
  const r = await request(app).post('/api/auth/register')
    .send({ email: EMAIL, password: 'senhaforte123', terms_accepted: true })
    .expect(200);

  tenantId = r.body.tenantId;
  cookie = r.headers['set-cookie'];
  assert.ok(tenantId, 'registro devolve o tenantId');

  const sub = (await pool.query(
    'SELECT status, expires_at FROM subscriptions WHERE tenant_id = $1', [tenantId]
  )).rows[0];
  assert.ok(sub, 'a conta nova ja nasce com linha em subscriptions');
  assert.strictEqual(sub.status, 'trial');

  const dias = (new Date(sub.expires_at) - Date.now()) / 86400000;
  assert.ok(dias > 6.9 && dias <= 7, `prazo deve ser ~7 dias (veio ${dias})`);
});

test('conta em teste usa o app normalmente', async () => {
  await request(app).get('/api/leads').set('Cookie', cookie).expect(200);
  await request(app).put('/api/leads/L_trial').set('Cookie', cookie).send({
    negocio: 'Cliente do teste', stage: 'prospec',
    tags: { contato: false, interesse: false, semzap: false, temsite: false },
    sent: {}, history: [],
  }).expect(200);
});

test('status durante o teste: ativo, com dias restantes', async () => {
  const r = await request(app).get('/api/subscriptions/status').set('Cookie', cookie).expect(200);
  assert.strictEqual(r.body.status, 'trial');
  assert.strictEqual(r.body.active, true);
  assert.strictEqual(r.body.trialDaysLeft, 7);
});

test('teste vencido volta a exigir assinatura (402)', async () => {
  await pool.query(
    "UPDATE subscriptions SET expires_at = now() - interval '1 hour' WHERE tenant_id = $1",
    [tenantId]
  );
  const r = await request(app).get('/api/leads').set('Cookie', cookie).expect(402);
  assert.strictEqual(r.body.subscriptionRequired, true);
});

test('status apos o teste vencer: inativo, sem dias restantes', async () => {
  const r = await request(app).get('/api/subscriptions/status').set('Cookie', cookie).expect(200);
  assert.strictEqual(r.body.status, 'trial');
  assert.strictEqual(r.body.active, false);
  assert.strictEqual(r.body.trialDaysLeft, 0);
});

test('pagamento aprovado depois do teste libera o app de novo', async () => {
  await pool.query(
    `UPDATE subscriptions SET status = 'authorized', expires_at = now() + interval '30 days'
      WHERE tenant_id = $1`, [tenantId]
  );
  await request(app).get('/api/leads').set('Cookie', cookie).expect(200);
  const r = await request(app).get('/api/subscriptions/status').set('Cookie', cookie).expect(200);
  assert.strictEqual(r.body.active, true);
  assert.strictEqual(r.body.trialDaysLeft, null, 'assinante pago nao tem contador de teste');
});
