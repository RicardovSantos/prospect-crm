const { test, before } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://postgres:test@localhost:5432/prospect';
process.env.APP_PASSWORD = 'senha-de-teste-123456';
process.env.SESSION_SECRET = 'segredo-de-teste-com-pelo-menos-32-caracteres';
process.env.COOKIE_INSECURE = '1';

const { app, init, pool } = require('../server');
let agent;

before(async () => {
  await init();
  agent = request.agent(app);
  await agent.post('/api/login').send({ password: 'senha-de-teste-123456' }).expect(200); // tenant 'owner'
});

test('custom-messages: CRUD por perfil e categoria', async () => {
  // cria uma mensagem de prospeccao com spintax nos 4 campos
  await agent.put('/api/custom-messages/cxtest1').send({
    profile: 'webdev', category: 'first', title: 'Teste',
    body: '{Oi|Olá}, {nome}', saudacao: '{Oi|Olá}', intro: 'i', corpo: 'c', finalizacao: 'f',
    position: 0,
  }).expect(200);

  let r = await agent.get('/api/custom-messages').expect(200);
  let m = r.body.find(x => x.id === 'cxtest1');
  assert.ok(m, 'mensagem deve existir');
  assert.strictEqual(m.profile, 'webdev');
  assert.strictEqual(m.category, 'first');
  assert.strictEqual(m.saudacao, '{Oi|Olá}');

  // update: muda titulo
  await agent.put('/api/custom-messages/cxtest1').send({
    profile: 'webdev', category: 'first', title: 'Atualizado',
    body: '{Oi|Olá}, {nome}', saudacao: '{Oi|Olá}', intro: 'i', corpo: 'c', finalizacao: 'f',
    position: 0,
  }).expect(200);
  r = await agent.get('/api/custom-messages').expect(200);
  m = r.body.find(x => x.id === 'cxtest1');
  assert.strictEqual(m.title, 'Atualizado');

  // categoria invalida e rejeitada
  await agent.put('/api/custom-messages/cxbad').send({ profile: 'webdev', category: 'xpto' }).expect(400);
  // profile obrigatorio
  await agent.put('/api/custom-messages/cxbad').send({ category: 'first' }).expect(400);

  // delete
  await agent.delete('/api/custom-messages/cxtest1').expect(200);
  r = await agent.get('/api/custom-messages').expect(200);
  assert.ok(!r.body.some(x => x.id === 'cxtest1'), 'mensagem deve ter sido removida');
});

test('custom-messages: body vazio ("") fica vazio, nao null (regressao: quebrava spin() no render de TODOS os cards)', async () => {
  // Exatamente o payload que o botao "+ Nova mensagem personalizada" envia ao criar um
  // rascunho ainda sem texto. Antes da correcao, "m.body || null" transformava "" em
  // null, e spin(null) lancava TypeError ao renderizar QUALQUER card (nao so este).
  await agent.put('/api/custom-messages/cxempty').send({
    profile: 'webdev', category: 'first', title: 'Nova mensagem',
    body: '', saudacao: '', intro: '', corpo: '', finalizacao: '',
  }).expect(200);

  const r = await agent.get('/api/custom-messages').expect(200);
  const m = r.body.find(x => x.id === 'cxempty');
  assert.ok(m, 'mensagem deve existir');
  assert.strictEqual(m.body, '', 'body vazio deve permanecer string vazia, nao null');
  assert.strictEqual(m.saudacao, '');

  await agent.delete('/api/custom-messages/cxempty').expect(200);
});

test('custom-messages: isolamento por perfil', async () => {
  await agent.put('/api/custom-messages/cxA').send({ profile: 'webdev', category: 'follow', title: 'A', body: 'a' }).expect(200);
  await agent.put('/api/custom-messages/cxB').send({ profile: 'vendas', category: 'follow', title: 'B', body: 'b' }).expect(200);
  const r = await agent.get('/api/custom-messages').expect(200);
  const a = r.body.find(x => x.id === 'cxA');
  const b = r.body.find(x => x.id === 'cxB');
  assert.strictEqual(a.profile, 'webdev');
  assert.strictEqual(b.profile, 'vendas');
  await agent.delete('/api/custom-messages/cxA').expect(200);
  await agent.delete('/api/custom-messages/cxB').expect(200);
});

test('migração: blobs kv antigos viram linhas na tabela (perfil atual)', async () => {
  const T = 'tmig_test';
  // limpa estado de execucoes anteriores
  await pool.query('DELETE FROM custom_messages WHERE tenant_id = $1', [T]);
  await pool.query('DELETE FROM kv WHERE tenant_id = $1', [T]);

  const setKv = (key, val) => pool.query(
    'INSERT INTO kv (tenant_id, key, value) VALUES ($1,$2,$3) ON CONFLICT (tenant_id,key) DO UPDATE SET value=$3',
    [T, key, val]
  );
  await setKv('prospect_cfg', JSON.stringify({ profile: 'vendas' }));
  await setKv('custom_msgs', JSON.stringify({
    salao: [{ id: 'mig-cx1', title: 'T1', body: 'B1', saudacao: '{Oi|Olá}', intro: 'i', corpo: 'c', finalizacao: 'f' }],
  }));
  await setKv('custom_follow_msgs', JSON.stringify([{ id: 'mig-cf1', title: 'F1', body: 'fb' }]));

  await init(); // dispara migrateCustomMessages()

  const rows = (await pool.query('SELECT * FROM custom_messages WHERE tenant_id = $1', [T])).rows;
  const cx1 = rows.find(r => r.id === 'mig-cx1');
  const cf1 = rows.find(r => r.id === 'mig-cf1');
  assert.ok(cx1, 'mensagem de prospeccao migrada');
  assert.strictEqual(cx1.profile, 'vendas');
  assert.strictEqual(cx1.category, 'first');
  assert.strictEqual(cx1.saudacao, '{Oi|Olá}');
  assert.ok(cf1, 'mensagem de follow migrada');
  assert.strictEqual(cf1.category, 'follow');

  const flag = (await pool.query('SELECT value FROM kv WHERE tenant_id=$1 AND key=$2', [T, 'custom_msgs_migrated_v2'])).rows[0];
  assert.strictEqual(flag && flag.value, 'true');

  // idempotência: rodar de novo não duplica
  await init();
  const count = (await pool.query('SELECT count(*)::int AS n FROM custom_messages WHERE tenant_id=$1', [T])).rows[0].n;
  assert.strictEqual(count, 2, 'migração não deve duplicar');

  await pool.query('DELETE FROM custom_messages WHERE tenant_id = $1', [T]);
  await pool.query('DELETE FROM kv WHERE tenant_id = $1', [T]);
});
