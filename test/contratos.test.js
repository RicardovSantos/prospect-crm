const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// contratos.js e um IIFE de browser (usa window/document), entao nao da pra
// require(). Estes testes fazem analise estatica do arquivo para garantir que
// os modelos so usem variaveis que o renderizador sabe substituir — bug em que
// {cliente_doc}/{empresa}/{meu_bairro} apareciam crus no preview e no PDF.
const SRC = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'contratos.js'), 'utf8');

// chaves de variaveis definidas nas listas VARS_* (key:'...')
function definedVarKeys() {
  const keys = new Set();
  for (const m of SRC.matchAll(/key:'(\w+)'/g)) keys.add(m[1]);
  return keys;
}

// regiao do array TEMPLATES: la dentro, todo {palavra} e uma variavel de contrato
function templatesRegion() {
  const start = SRC.indexOf('const TEMPLATES = [');
  const end = SRC.indexOf('function openTemplatePicker');
  assert.ok(start > -1 && end > start, 'nao localizei a regiao do TEMPLATES');
  return SRC.slice(start, end);
}

test('todos os {tokens} dos modelos sao variaveis definidas (renderizaveis)', () => {
  const known = definedVarKeys();
  const region = templatesRegion();
  const offenders = new Set();
  for (const m of region.matchAll(/\{(\w+)\}/g)) {
    if (!known.has(m[1])) offenders.add(m[1]);
  }
  assert.deepStrictEqual(
    [...offenders], [],
    'modelos referenciam variaveis inexistentes (apareceriam cruas no PDF): ' + [...offenders].join(', ')
  );
});

test('regressao: tokens quebrados antigos nao voltam', () => {
  const region = templatesRegion();
  assert.ok(!region.includes('{cliente_doc}'), '{cliente_doc} deve virar {cliente_cpf}');
  assert.ok(!region.includes('{meu_bairro}'), '{meu_bairro} nao e variavel valida');
});

test('empresa foi registrada como variavel (usada em 5 modelos)', () => {
  assert.ok(definedVarKeys().has('empresa'), 'empresa precisa estar nas VARS_FIXOS');
});
