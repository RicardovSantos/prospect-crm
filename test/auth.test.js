const { test } = require('node:test');
const assert = require('node:assert');
const { sign, verify } = require('../auth');

const SECRET = 'segredo-de-teste-123';

test('token assinado e verificado retorna o payload', () => {
  const token = sign({ u: 'owner' }, SECRET);
  const data = verify(token, SECRET);
  assert.strictEqual(data.u, 'owner');
});

test('token adulterado e rejeitado', () => {
  const token = sign({ u: 'owner' }, SECRET);
  const adulterado = token.slice(0, -2) + 'xx';
  assert.strictEqual(verify(adulterado, SECRET), null);
});

test('token com segredo errado e rejeitado', () => {
  const token = sign({ u: 'owner' }, SECRET);
  assert.strictEqual(verify(token, 'outro-segredo'), null);
});

test('token expirado e rejeitado', () => {
  const token = sign({ u: 'owner' }, SECRET, -10); // expirou 10s atras
  assert.strictEqual(verify(token, SECRET), null);
});
