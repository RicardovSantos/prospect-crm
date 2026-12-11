const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// leads.js e um IIFE de browser. bindLeadSheet() liga os handlers da ficha do
// lead em sequencia. Um `bd.querySelector("#id").addEventListener(...)` sem
// guarda estoura TypeError se o elemento nao existir, abortando o resto da
// ligacao — inclusive o botao "Gerar variacoes com IA" (ligado mais abaixo),
// que ficava morto e SEM aviso ("nada acontece"). Este teste garante que todo
// querySelector por id seja usado com guarda (const x=...; x&&x.addEventListener).
const SRC = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'leads.js'), 'utf8');

test('nenhum querySelector("#id") encadeado sem guarda em leads.js', () => {
  const bad = [];
  const re = /querySelector\("#[^"]+"\)\.(addEventListener|value|checked|disabled|innerHTML|textContent|classList|focus|click)\b/g;
  let m;
  while ((m = re.exec(SRC)) !== null) {
    const line = SRC.slice(0, m.index).split('\n').length;
    bad.push(`linha ${line}: ${m[0]}`);
  }
  assert.deepStrictEqual(
    bad, [],
    'querySelector por id deve ser guardado (const x=...; x&&x.metodo) — um null aqui aborta a ligacao dos handlers seguintes:\n' + bad.join('\n')
  );
});
