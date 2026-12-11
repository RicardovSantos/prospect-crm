const crypto = require('crypto');

// token = base64url(payloadJSON).base64url(hmac)
// payload inclui exp (epoch segundos)
function b64url(buf) {
  return Buffer.from(buf).toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  return Buffer.from(str, 'base64');
}
function hmac(data, secret) {
  return crypto.createHmac('sha256', secret).update(data).digest();
}

// ttlSeconds default 7 dias (janela menor caso o token vaze)
function sign(payload, secret, ttlSeconds = 60 * 60 * 24 * 7) {
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds };
  const p = b64url(JSON.stringify(body));
  const sig = b64url(hmac(p, secret));
  return p + '.' + sig;
}

function verify(token, secret) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [p, sig] = token.split('.');
  const expected = b64url(hmac(p, secret));
  // comparacao em tempo constante
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let body;
  try { body = JSON.parse(fromB64url(p).toString('utf8')); } catch { return null; }
  if (!body.exp || body.exp < Math.floor(Date.now() / 1000)) return null;
  return body;
}

module.exports = { sign, verify };
