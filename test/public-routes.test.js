const { test, after } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { sign } = require('../auth');

process.env.DATABASE_URL = 'postgres://postgres:test@localhost:5432/prospect';
process.env.APP_PASSWORD = 'senha-de-teste-public-routes';
process.env.SESSION_SECRET = 'segredo-de-teste-public-routes-com-32-caracteres';
process.env.COOKIE_INSECURE = '1';

const { app, pool } = require('../server');

after(async () => {
  await pool.end();
});

// As asserções checam a INTENÇÃO (raiz publica e indexavel, sem vazar o app) e nao o texto
// exato do titulo/robots — senao qualquer ajuste de copy ou de SEO quebraria o teste sem
// que nada tivesse deixado de funcionar.
test('raiz entrega a pagina institucional (noindex: projeto de demonstracao)', async () => {
  const response = await request(app).get('/').expect(200);
  assert.match(response.text, /<title>Prospect CRM \|/);
  assert.match(response.text, /<meta name="robots" content="noindex, nofollow">/);
  assert.doesNotMatch(response.text, /googletagmanager|gtag\(/);
  assert.doesNotMatch(response.text, /id="board"/);
});

test('/index.html tambem entrega a pagina institucional', async () => {
  const response = await request(app).get('/index.html').expect(200);
  assert.match(response.text, /<meta name="robots" content="noindex, nofollow">/);
  assert.doesNotMatch(response.text, /id="board"/);
});

test('/app sem sessao entrega somente a tela de acesso', async () => {
  const response = await request(app).get('/app').expect(200);
  assert.match(response.headers['x-robots-tag'], /noindex/);
  assert.match(response.text, /Acesso \| Prospect CRM/);
  assert.doesNotMatch(response.text, /id="board"/);
});

test('/app com sessao valida entrega a aplicacao interna', async () => {
  const token = sign({ u: 'owner' }, process.env.SESSION_SECRET);
  const response = await request(app)
    .get('/app')
    .set('Cookie', `sid=${encodeURIComponent(token)}`)
    .expect(200);
  assert.match(response.headers['x-robots-tag'], /noindex/);
  assert.match(response.text, /id="board"/);
  assert.match(response.text, /src="\/js\/app\.js\?v=/);
});

test('robots bloqueia indexacao e nao existe sitemap (projeto de demonstracao)', async () => {
  const robots = await request(app).get('/robots.txt').expect(200);
  assert.match(robots.text, /Disallow: \//);
  await request(app).get('/sitemap.xml').expect(404);
});

test('paginas auxiliares nao sao indexadas e aliases nao duplicam a raiz', async () => {
  const help = await request(app).get('/help.html').expect(200);
  assert.match(help.headers['x-robots-tag'], /noindex/);
  await request(app).get('/landing.html').expect(301).expect('Location', '/');
  await request(app).get('/access.html').expect(302).expect('Location', '/app');
});

test('rota desconhecida nao revela a aplicacao', async () => {
  const response = await request(app).get('/qualquer-rota').expect(404);
  assert.doesNotMatch(response.text, /id="board"/);
});
