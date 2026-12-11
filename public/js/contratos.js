/* ====================================================================
   CONTRATOS — página geral de contratos
   - até 5 contratos próprios, escritos em texto livre com variáveis
   - separa "editar" (blocos de variáveis) de "enviar" (formulário do cliente)
   - dados fixos do usuário ficam nas configurações (engrenagem)
   ==================================================================== */
(function(){
'use strict';

const $ = id => document.getElementById(id);
const MAX = 5;

function esc(s){return (s||"").replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));}
function fillSpan(val, ph){
  const v = (val||"").trim();
  return v ? esc(v) : '<span class="fill">'+esc(ph)+'</span>';
}
function uid(){ return 'ct_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }

/* ---------- Moeda ---------- */
function parseMoeda(str){
  if(!str) return NaN;
  let s = String(str).trim().replace(/[R$\s]/g,'');
  if(s==='') return NaN;
  if(s.indexOf(',')>-1){ s = s.replace(/\./g,'').replace(',','.'); }
  const n = parseFloat(s);
  return isNaN(n)?NaN:n;
}
function fmtMoeda(n){
  return n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
}

/* ---------- Valor por extenso (reais) ---------- */
function extenso(valor){
  if(isNaN(valor)) return "";
  valor = Math.round(valor*100)/100;
  const inteiro = Math.floor(valor);
  const centavos = Math.round((valor-inteiro)*100);
  let txt = inteiro===0 ? "zero" : porExtenso(inteiro);
  const usaDe = inteiro>=1000000 && (inteiro%1000000===0) && !/mil$/.test(txt);
  txt += usaDe ? " de" : "";
  txt += (inteiro===1?" real":" reais");
  if(centavos>0){ txt += " e "+porExtenso(centavos)+(centavos===1?" centavo":" centavos"); }
  return txt;
}
function porExtenso(n){
  if(n===0) return "zero";
  if(n===100) return "cem";
  const u=["","um","dois","três","quatro","cinco","seis","sete","oito","nove","dez","onze","doze","treze","quatorze","quinze","dezesseis","dezessete","dezoito","dezenove"];
  const d=["","","vinte","trinta","quarenta","cinquenta","sessenta","setenta","oitenta","noventa"];
  const c=["","cento","duzentos","trezentos","quatrocentos","quinhentos","seiscentos","setecentos","oitocentos","novecentos"];
  function ate999(x){
    let r="";
    const cen=Math.floor(x/100), resto=x%100;
    if(cen>0) r+=c[cen];
    if(resto>0){
      if(r) r+=" e ";
      if(resto<20) r+=u[resto];
      else{ r+=d[Math.floor(resto/10)]; if(resto%10>0) r+=" e "+u[resto%10]; }
    }
    return r;
  }
  let partes=[];
  const bilhao=Math.floor(n/1000000000); n%=1000000000;
  const milhao=Math.floor(n/1000000); n%=1000000;
  const milhar=Math.floor(n/1000); n%=1000;
  const resto=n;
  if(bilhao>0) partes.push(ate999(bilhao)+(bilhao===1?" bilhão":" bilhões"));
  if(milhao>0) partes.push(ate999(milhao)+(milhao===1?" milhão":" milhões"));
  if(milhar>0) partes.push(milhar===1?"mil":ate999(milhar)+" mil");
  if(resto>0) partes.push(ate999(resto));
  return partes.join(" e ");
}

/* ---------- Data por extenso ---------- */
const MESES=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
function dataExtensoStr(iso){
  if(!iso) return "";
  const [a,m,d]=iso.split('-');
  return String(parseInt(d,10))+" de "+MESES[parseInt(m,10)-1]+" de "+a;
}

/* ---------- Endereço a partir dos campos do cliente ---------- */
function montaEndereco(){
  const g=id=>($(id)?$(id).value:'').trim();
  const ruaNum = [g('cliRua'), g('cliNum')].filter(Boolean).join(', ');
  const cidUf  = [g('cliCidade'), g('cliUf').toUpperCase()].filter(Boolean).join('/');
  const cep    = g('cliCep');
  return [ruaNum, g('cliCompl'), g('cliBairro'), cidUf, cep ? ('CEP '+cep) : '']
    .filter(Boolean).join(', ');
}

/* ---------- Endereço fixo do usuário (a partir dos subcampos em fixos) ---------- */
function montaEnderecoFixo(){
  const g=k=>String(fixos[k]||'').trim();
  const ruaNum = [g('meu_rua'), g('meu_num')].filter(Boolean).join(', ');
  const cidUf  = [g('meu_cidade'), g('meu_uf').toUpperCase()].filter(Boolean).join('/');
  const cep    = g('meu_cep');
  return [ruaNum, g('meu_compl'), g('meu_bairro'), cidUf, cep ? ('CEP '+cep) : '']
    .filter(Boolean).join(', ');
}

/* ---------- Normaliza telefone para wa.me ---------- */
function normPhoneWa(raw){
  const d=(raw||'').replace(/\D/g,'');
  if(!d) return '';
  if(d.startsWith('55')&&d.length>=12) return d;
  if(d.length===11||d.length===10) return '55'+d;
  return d;
}

/* ---------- ViaCEP ---------- */
async function fetchCep(cep){
  const r = await fetch('https://viacep.com.br/ws/'+cep+'/json/');
  const j = await r.json();
  return (j && !j.erro) ? j : null;
}
async function buscaCep(cep){
  const st = $('cepStatus');
  if(st) st.textContent = 'Buscando endereço…';
  try{
    const j = await fetchCep(cep);
    if(!j){ if(st) st.textContent = 'CEP não encontrado.'; return; }
    if(j.logradouro) $('cliRua').value    = j.logradouro;
    if(j.bairro)     $('cliBairro').value = j.bairro;
    if(j.localidade) $('cliCidade').value = j.localidade;
    if(j.uf)         $('cliUf').value     = j.uf;
    if(st) st.textContent = 'Endereço preenchido ✓ confira e informe o número.';
    if($('cliNum')) $('cliNum').focus();
    renderPreview();
  }catch(e){
    if(st) st.textContent = 'Não consegui consultar o CEP (verifique a internet).';
  }
}

/* ====================================================================
   VARIÁVEIS
   ==================================================================== */
const VARS_CLIENTE = [
  {key:'cliente_nome',      icon:'👤', label:'Nome do cliente'},
  {key:'cliente_cpf',       icon:'🪪', label:'CPF / CNPJ do cliente'},
  {key:'cliente_endereco',  icon:'📍', label:'Endereço do cliente'},
  {key:'cliente_email',     icon:'✉️', label:'E-mail do cliente'}
];
const VARS_FIXOS = [
  {key:'meu_nome',     icon:'👤', label:'Meu nome'},
  {key:'meu_cpf',      icon:'🪪', label:'Meu CPF / CNPJ'},
  {key:'meu_endereco', icon:'📌', label:'Meu endereço'},
  {key:'meu_email',    icon:'✉️', label:'Meu e-mail'},
  {key:'empresa',      icon:'🏢', label:'Empresa / razão social'},
  {key:'produto1',     icon:'📦', label:'Nome produto/serviço 1'},
  {key:'produto2',     icon:'📦', label:'Nome produto/serviço 2'},
  {key:'pix',          icon:'💠', label:'Chave PIX'}
];
const VARS_VALORES = [
  {key:'valor',            icon:'💰', label:'Valor', money:true},
  {key:'entrada',          icon:'⬇️', label:'Entrada / sinal', money:true, deriv:'entrada', base:'valor'},
  {key:'parcela',          icon:'📅', label:'Parcela final', money:true, deriv:'parcela', base:'valor'},
  {key:'valor_produto1',   icon:'💰', label:'Valor produto 1', money:true},
  {key:'entrada_produto1', icon:'⬇️', label:'Entrada produto 1', money:true, deriv:'entrada', base:'valor_produto1'},
  {key:'parcela_produto1', icon:'📅', label:'Parcela produto 1', money:true, deriv:'parcela', base:'valor_produto1'},
  {key:'valor_produto2',   icon:'💰', label:'Valor produto 2', money:true},
  {key:'entrada_produto2', icon:'⬇️', label:'Entrada produto 2', money:true, deriv:'entrada', base:'valor_produto2'},
  {key:'parcela_produto2', icon:'📅', label:'Parcela produto 2', money:true, deriv:'parcela', base:'valor_produto2'},
  {key:'prazo',            icon:'⏱️', label:'Prazo'},
  {key:'data',             icon:'🗓️', label:'Data', date:true}
];
// variáveis preenchidas/ajustadas na hora de enviar (todas exceto a data, que tem campo próprio)
const VALORES_INPUT = VARS_VALORES.filter(v=>!v.date);
// valores base de onde saem entrada/parcela: {valor} é digitado no envio; produtos vêm dos fixos
const BASE_VALORES = ['valor','valor_produto1','valor_produto2'];

/* ====================================================================
   ESTADO + PERSISTÊNCIA
   ==================================================================== */
let contracts = [];          // [{id, nome, descricao, body}]
let fixos = {};              // dados fixos do usuário (ver VARS_FIXOS + endereço, preços, entrada_pct, prazo)
let logo = null;             // { name, size, dataUrl } — opcional, vai no fim do contrato
let selectedId = null;
let ctLeadId = null;

function saveContracts(){
  const data = JSON.stringify(contracts);
  if(window.storage) window.storage.set('custom_contracts', data).catch(function(){});
  try{ localStorage.setItem('custom_contracts', data); }catch(e){}
}
function saveFixos(){
  const data = JSON.stringify(fixos);
  if(window.storage) window.storage.set('contract_fixed', data).catch(function(){});
  try{ localStorage.setItem('contract_fixed', data); }catch(e){}
}
function saveLogo(){
  try{
    if(logo){
      const data = JSON.stringify(logo);
      if(window.storage) window.storage.set('contract_logo', data).catch(function(){});
      localStorage.setItem('contract_logo', data);
    }else{
      if(window.storage && window.storage.delete){ try{ window.storage.delete('contract_logo'); }catch(e){} }
      try{ localStorage.removeItem('contract_logo'); }catch(e){}
    }
  }catch(e){ toast('Imagem grande — salva só nesta sessão'); }
}
function loadLocal(){
  try{ const ls = localStorage.getItem('custom_contracts'); if(ls){ const l=JSON.parse(ls); if(Array.isArray(l)) contracts=l; } }catch(e){}
  try{ const lf = localStorage.getItem('contract_fixed');  if(lf){ const f=JSON.parse(lf); if(f&&typeof f==='object') fixos=f; } }catch(e){}
  try{ const ll = localStorage.getItem('contract_logo');   if(ll){ const g=JSON.parse(ll); if(g&&g.dataUrl) logo=g; } }catch(e){}
}
function loadCloud(){
  (window.cloudReady || Promise.resolve()).then(function(){
    if(!window.storage) return;
    window.storage.get('custom_contracts').then(function(kv){
      if(kv && kv.value){ try{ const l=JSON.parse(kv.value); if(Array.isArray(l)){ contracts=l; renderCards(); fillSelect(); } }catch(e){} }
    }).catch(function(){});
    window.storage.get('contract_fixed').then(function(kv){
      if(kv && kv.value){ try{ const f=JSON.parse(kv.value); if(f&&typeof f==='object'){ fixos=f; renderPreview(); } }catch(e){} }
    }).catch(function(){});
    window.storage.get('contract_logo').then(function(kv){
      if(kv && kv.value){ try{ const g=JSON.parse(kv.value); if(g&&g.dataUrl){ logo=g; renderPreview(); } }catch(e){} }
    }).catch(function(){});
  });
}

/* ====================================================================
   TOAST
   ==================================================================== */
let toastTimer;
function toast(msg){
  const t=$('ctToast'); if(!t) return;
  t.textContent=msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'),2600);
}

/* ====================================================================
   VISÃO: MEUS CONTRATOS (cards)
   ==================================================================== */
function renderCards(){
  const wrap = $('ctCardsEdit'); if(!wrap) return;
  let html = '';
  contracts.forEach(c=>{
    html += `
      <div class="ct-card" data-id="${c.id}">
        <div class="ct-card-body" data-edit="${c.id}">
          <div class="ct-card-name">${esc(c.nome||'Sem título')}</div>
          <div class="ct-card-desc">${esc(c.descricao||'Sem descrição')}</div>
        </div>
        <div class="ct-card-actions">
          <button class="ct-card-btn" data-edit="${c.id}" type="button">✏️ Editar</button>
          <button class="ct-card-btn danger" data-del="${c.id}" type="button">🗑️ Excluir</button>
        </div>
      </div>`;
  });
  if(contracts.length < MAX){
    html += `
      <button class="ct-create-card" id="ctCreateCard" type="button">
        <span class="ct-create-plus">＋</span>
        <span class="ct-create-txt">Criar contrato</span>
      </button>`;
  }
  if(contracts.length === 0){
    html = `<p class="ct-empty-hint">Você ainda não tem contratos. Crie o primeiro 👇</p>` + html;
  }
  wrap.innerHTML = html;

  wrap.querySelectorAll('[data-edit]').forEach(el=>el.addEventListener('click',e=>{
    e.stopPropagation(); openEditor(el.getAttribute('data-edit'));
  }));
  wrap.querySelectorAll('[data-del]').forEach(el=>el.addEventListener('click',e=>{
    e.stopPropagation(); delContract(el.getAttribute('data-del'));
  }));
  const cc = $('ctCreateCard');
  if(cc) cc.addEventListener('click',()=>openTemplatePicker());
}

function delContract(id){
  const c = contracts.find(x=>x.id===id);
  if(!c) return;
  if(!confirm('Excluir o contrato "'+(c.nome||'sem título')+'"?')) return;
  contracts = contracts.filter(x=>x.id!==id);
  if(selectedId===id) selectedId = null;
  saveContracts(); renderCards(); fillSelect();
  toast('Contrato excluído.');
}

/* ====================================================================
   MODELOS PRONTOS (templates)
   ==================================================================== */
const TEMPLATES = [
{
  nome:'Site / Landing page',
  descricao:'Desenvolvimento e entrega de site ou landing page.',
  body:`CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE DESENVOLVIMENTO DE SITE

CONTRATADO: {meu_nome}, inscrito(a) no CPF/CNPJ sob nº {meu_cpf}, com endereço em {meu_endereco}, e-mail {meu_email}.

CONTRATANTE: {cliente_nome}, inscrito(a) no CPF/CNPJ sob nº {cliente_cpf}, com endereço em {cliente_endereco}, e-mail {cliente_email}.

As partes acima têm, entre si, justo e contratado o presente Contrato de Prestação de Serviços, que se regerá pelas cláusulas seguintes.

CLÁUSULA 1ª — DO OBJETO
O CONTRATADO se obriga a desenvolver e entregar ao CONTRATANTE um site/landing page, conforme o seguinte escopo: [descreva as páginas, recursos e funcionalidades]. O serviço inclui layout responsivo, formulário de contato e publicação no domínio do CONTRATANTE.

CLÁUSULA 2ª — DAS OBRIGAÇÕES DO CONTRATADO
a) Executar os serviços com qualidade técnica e dentro do prazo ajustado;
b) Entregar o site funcionando nos principais navegadores e dispositivos;
c) Realizar os ajustes solicitados dentro do escopo contratado.

CLÁUSULA 3ª — DAS OBRIGAÇÕES DO CONTRATANTE
a) Fornecer textos, imagens, logotipo e demais materiais necessários;
b) Disponibilizar os acessos (domínio, hospedagem, redes) quando aplicável;
c) Aprovar ou solicitar ajustes em cada etapa dentro do prazo combinado.

CLÁUSULA 4ª — DO VALOR E DA FORMA DE PAGAMENTO
Pelos serviços, o CONTRATANTE pagará ao CONTRATADO o valor total de {valor}, sendo {entrada} a título de entrada e o restante de {parcela} na entrega final. Os pagamentos serão feitos via PIX, chave: {pix}.

CLÁUSULA 5ª — DO PRAZO
O prazo de entrega é de {prazo}, contado a partir do recebimento de todo o material e do pagamento da entrada.

CLÁUSULA 6ª — DOS AJUSTES E REVISÕES
Estão inclusas [número] rodadas de revisão. Alterações além do escopo serão orçadas à parte.

CLÁUSULA 7ª — DA PROPRIEDADE INTELECTUAL
Após a quitação integral, os direitos sobre o site desenvolvido serão transferidos ao CONTRATANTE. Componentes e licenças de terceiros seguem seus respectivos termos.

CLÁUSULA 8ª — DA RESCISÃO
O contrato poderá ser rescindido por qualquer das partes mediante aviso prévio por escrito. Os valores referentes às etapas já executadas não serão restituídos.

CLÁUSULA 9ª — DO FORO
Fica eleito o foro da comarca do CONTRATADO para dirimir quaisquer dúvidas oriundas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Contratado


_______________________________
{cliente_nome} — Contratante`
},
{
  nome:'Software sob medida',
  descricao:'Desenvolvimento de sistema ou aplicativo personalizado.',
  body:`CONTRATO DE DESENVOLVIMENTO DE SOFTWARE SOB MEDIDA

CONTRATADO: {meu_nome}, inscrito(a) no CPF/CNPJ sob nº {meu_cpf}, com endereço em {meu_endereco}, e-mail {meu_email}.

CONTRATANTE: {cliente_nome}, inscrito(a) no CPF/CNPJ sob nº {cliente_cpf}, com endereço em {cliente_endereco}, e-mail {cliente_email}.

CLÁUSULA 1ª — DO OBJETO
O CONTRATADO desenvolverá software/aplicativo personalizado conforme especificação: [descreva as funcionalidades e regras de negócio]. As entregas seguirão as etapas acordadas entre as partes.

CLÁUSULA 2ª — DAS OBRIGAÇÕES DO CONTRATADO
a) Desenvolver as funcionalidades descritas no escopo;
b) Realizar testes e corrigir defeitos identificados na homologação;
c) Disponibilizar o sistema para uso após a aprovação do CONTRATANTE.

CLÁUSULA 3ª — DAS OBRIGAÇÕES DO CONTRATANTE
a) Fornecer as informações e acessos necessários ao desenvolvimento;
b) Validar as entregas e reportar problemas no prazo combinado;
c) Efetuar os pagamentos nas datas ajustadas.

CLÁUSULA 4ª — DO VALOR E DA FORMA DE PAGAMENTO
O valor total dos serviços é de {valor}, sendo {entrada} de entrada e {parcela} na entrega final, pagos via PIX, chave: {pix}.

CLÁUSULA 5ª — DO PRAZO
O prazo estimado de entrega é de {prazo}, podendo ser revisto em caso de mudança de escopo solicitada pelo CONTRATANTE.

CLÁUSULA 6ª — DA GARANTIA E MANUTENÇÃO
O CONTRATADO garante a correção de defeitos por [período de garantia] após a entrega. Novas funcionalidades e manutenção evolutiva serão orçadas à parte.

CLÁUSULA 7ª — DA PROPRIEDADE INTELECTUAL E CONFIDENCIALIDADE
Quitado o contrato, o código-fonte desenvolvido sob medida pertencerá ao CONTRATANTE. As partes manterão sigilo sobre as informações trocadas.

CLÁUSULA 8ª — DA RESCISÃO
Em caso de rescisão, serão devidos os valores das etapas já concluídas, sem restituição do que já foi pago por elas.

CLÁUSULA 9ª — DO FORO
Fica eleito o foro da comarca do CONTRATADO para dirimir dúvidas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Contratado


_______________________________
{cliente_nome} — Contratante`
},
{
  nome:'Automação de processos',
  descricao:'Bots, integrações e automações (n8n, APIs, fluxos).',
  body:`CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE AUTOMAÇÃO

CONTRATADO: {meu_nome}, CPF/CNPJ nº {meu_cpf}, endereço {meu_endereco}, e-mail {meu_email}.

CONTRATANTE: {cliente_nome}, CPF/CNPJ nº {cliente_cpf}, endereço {cliente_endereco}, e-mail {cliente_email}.

CLÁUSULA 1ª — DO OBJETO
O CONTRATADO implementará automações e integrações entre sistemas conforme escopo: [descreva os fluxos, gatilhos e ferramentas envolvidas]. Inclui configuração, testes e entrega em funcionamento.

CLÁUSULA 2ª — DAS OBRIGAÇÕES DO CONTRATADO
a) Configurar as automações descritas no escopo;
b) Testar os fluxos e documentar o funcionamento básico;
c) Orientar o CONTRATANTE sobre o uso da solução entregue.

CLÁUSULA 3ª — DAS OBRIGAÇÕES DO CONTRATANTE
a) Fornecer os acessos às ferramentas, contas e APIs necessárias;
b) Arcar com as assinaturas e custos das plataformas de terceiros;
c) Validar os fluxos entregues no prazo combinado.

CLÁUSULA 4ª — DO VALOR E DA FORMA DE PAGAMENTO
O valor total é de {valor}, sendo {entrada} de entrada e {parcela} na entrega, via PIX, chave: {pix}.

CLÁUSULA 5ª — DO PRAZO
O prazo de implementação é de {prazo}, a contar da liberação dos acessos e do pagamento da entrada.

CLÁUSULA 6ª — DAS FERRAMENTAS DE TERCEIROS
O funcionamento das automações depende de serviços de terceiros (APIs e plataformas). Alterações ou indisponibilidades nessas ferramentas não são de responsabilidade do CONTRATADO.

CLÁUSULA 7ª — DA MANUTENÇÃO
Ajustes decorrentes de mudanças nas plataformas integradas, após a entrega, serão orçados à parte.

CLÁUSULA 8ª — DA RESCISÃO E DO FORO
A rescisão poderá ocorrer mediante aviso prévio, devidos os valores das etapas executadas. Fica eleito o foro da comarca do CONTRATADO.

Local e data: {data}.


_______________________________
{meu_nome} — Contratado


_______________________________
{cliente_nome} — Contratante`
},
{
  nome:'Produto / serviço digital',
  descricao:'Venda de curso, mentoria ou infoproduto.',
  body:`CONTRATO DE VENDA DE PRODUTO/SERVIÇO DIGITAL

VENDEDOR: {meu_nome}, CPF/CNPJ nº {meu_cpf}, endereço {meu_endereco}, e-mail {meu_email}.

COMPRADOR: {cliente_nome}, CPF/CNPJ nº {cliente_cpf}, endereço {cliente_endereco}, e-mail {cliente_email}.

CLÁUSULA 1ª — DO OBJETO
O VENDEDOR concede ao COMPRADOR acesso ao produto/serviço digital: [nome do curso/mentoria/produto e o que inclui]. O acesso é pessoal e intransferível.

CLÁUSULA 2ª — DO VALOR E DA FORMA DE PAGAMENTO
O valor do produto digital é de {valor}, podendo ser pago em entrada de {entrada} e {parcela} restante, via PIX, chave: {pix}.

CLÁUSULA 3ª — DA ENTREGA E DO ACESSO
O acesso será liberado em até [prazo de liberação] após a confirmação do pagamento, pela plataforma/área de membros indicada pelo VENDEDOR. O acesso permanece disponível por {prazo}.

CLÁUSULA 4ª — DO DIREITO DE ARREPENDIMENTO
Nos termos do art. 49 do Código de Defesa do Consumidor, o COMPRADOR poderá desistir da compra em até 7 (sete) dias corridos, com devolução integral do valor pago.

CLÁUSULA 5ª — DA PROPRIEDADE INTELECTUAL
Todo o conteúdo é protegido por direitos autorais. É vedada a reprodução, revenda ou compartilhamento do material sem autorização expressa do VENDEDOR.

CLÁUSULA 6ª — DAS OBRIGAÇÕES DO COMPRADOR
Utilizar o conteúdo de forma pessoal, manter sigilo dos dados de acesso e não distribuir o material a terceiros.

CLÁUSULA 7ª — DO FORO
Fica eleito o foro da comarca do VENDEDOR para dirimir dúvidas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Vendedor


_______________________________
{cliente_nome} — Comprador`
},
{
  nome:'Representação comercial / vendas',
  descricao:'Prestação de serviços de vendas com comissão.',
  body:`CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE VENDAS

CONTRATADO (REPRESENTANTE): {meu_nome}, CPF/CNPJ nº {meu_cpf}, endereço {meu_endereco}, e-mail {meu_email}.

CONTRATANTE: {cliente_nome}, CPF/CNPJ nº {cliente_cpf}, endereço {cliente_endereco}, e-mail {cliente_email}.

CLÁUSULA 1ª — DO OBJETO
O CONTRATADO prestará serviços de prospecção e venda dos produtos/serviços do CONTRATANTE: [descreva os produtos/serviços e a região ou canal de atuação].

CLÁUSULA 2ª — DA REMUNERAÇÃO (COMISSÃO)
O CONTRATADO receberá comissão de [percentual]% sobre cada venda efetivamente concretizada e paga. O pagamento das comissões ocorrerá [periodicidade], via PIX, chave: {pix}.

CLÁUSULA 3ª — DAS OBRIGAÇÕES DO CONTRATADO
a) Prospectar clientes e divulgar os produtos/serviços com ética;
b) Repassar ao CONTRATANTE os pedidos e informações dos clientes;
c) Não representar concorrentes diretos sem autorização.

CLÁUSULA 4ª — DAS OBRIGAÇÕES DO CONTRATANTE
a) Fornecer materiais, preços e condições atualizados;
b) Honrar as vendas intermediadas pelo CONTRATADO;
c) Pagar as comissões devidas nos prazos ajustados.

CLÁUSULA 5ª — DA AUSÊNCIA DE VÍNCULO EMPREGATÍCIO
O presente contrato não gera vínculo empregatício entre as partes, tratando-se de prestação de serviços autônoma.

CLÁUSULA 6ª — DO PRAZO E DA RESCISÃO
O contrato vigora por {prazo} e pode ser rescindido por qualquer das partes mediante aviso prévio, preservadas as comissões já devidas.

CLÁUSULA 7ª — DO FORO
Fica eleito o foro da comarca do CONTRATANTE para dirimir dúvidas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Representante


_______________________________
{cliente_nome} — Contratante`
},
{
  nome:'Honorários advocatícios',
  descricao:'Contratação de advogado para causa ou consultoria.',
  body:`CONTRATO DE PRESTAÇÃO DE SERVIÇOS ADVOCATÍCIOS

ADVOGADO(A) (CONTRATADO): {meu_nome}, inscrito(a) na OAB sob nº [número OAB], CPF {meu_cpf}, endereço profissional {meu_endereco}, e-mail {meu_email}.

CLIENTE (CONTRATANTE): {cliente_nome}, CPF/CNPJ nº {cliente_cpf}, endereço {cliente_endereco}, e-mail {cliente_email}.

CLÁUSULA 1ª — DO OBJETO
O CONTRATADO prestará serviços advocatícios ao CONTRATANTE referentes a: [descreva a causa, processo ou consultoria]. Trata-se de obrigação de meio, não se garantindo resultado.

CLÁUSULA 2ª — DOS HONORÁRIOS
Pelos serviços, o CONTRATANTE pagará honorários de {valor}, sendo {entrada} no ato da contratação e {parcela} restante conforme ajustado, via PIX, chave: {pix}.

CLÁUSULA 3ª — DOS HONORÁRIOS DE ÊXITO
Em caso de êxito, serão devidos honorários adicionais de [percentual]% sobre o proveito econômico obtido, sem prejuízo dos honorários sucumbenciais, que pertencem ao ADVOGADO.

CLÁUSULA 4ª — DAS DESPESAS
Custas processuais, taxas, perícias e demais despesas correrão por conta do CONTRATANTE.

CLÁUSULA 5ª — DAS OBRIGAÇÕES DO CONTRATANTE
Fornecer documentos e informações verdadeiras, comparecer quando necessário e manter dados de contato atualizados.

CLÁUSULA 6ª — DA VIGÊNCIA E DA REVOGAÇÃO
O contrato vigora por {prazo} ou até a conclusão do objeto. A revogação do mandato não exime o CONTRATANTE do pagamento dos honorários proporcionais aos serviços já prestados.

CLÁUSULA 7ª — DO FORO
Fica eleito o foro da comarca do CONTRATADO para dirimir dúvidas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Advogado(a)


_______________________________
{cliente_nome} — Cliente`
},
{
  nome:'Gestão de redes sociais',
  descricao:'Social media: conteúdo e postagens.',
  body:`CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE GESTÃO DE REDES SOCIAIS

CONTRATADO: {meu_nome}, CPF/CNPJ nº {meu_cpf}, endereço {meu_endereco}, e-mail {meu_email}.

CONTRATANTE: {cliente_nome}, CPF/CNPJ nº {cliente_cpf}, endereço {cliente_endereco}, e-mail {cliente_email}.

CLÁUSULA 1ª — DO OBJETO
O CONTRATADO prestará serviços de gestão de redes sociais do CONTRATANTE nas plataformas: [Instagram, Facebook, TikTok etc.], incluindo planejamento, criação de conteúdo e publicações.

CLÁUSULA 2ª — DOS ENTREGÁVEIS
Serão entregues, por mês: [quantidade] postagens, [quantidade] stories e [demais entregáveis], além de relatório simples de desempenho.

CLÁUSULA 3ª — DO VALOR E DA FORMA DE PAGAMENTO
O valor mensal dos serviços é de {valor}, com vencimento todo dia [dia] de cada mês, pago via PIX, chave: {pix}.

CLÁUSULA 4ª — DAS OBRIGAÇÕES DO CONTRATANTE
a) Fornecer acesso às contas, materiais e informações da marca;
b) Aprovar os conteúdos dentro do prazo combinado;
c) Responder dúvidas necessárias à produção.

CLÁUSULA 5ª — DOS DIREITOS DE IMAGEM E CONTEÚDO
O CONTRATANTE autoriza o uso de sua marca e materiais para a execução dos serviços. Os conteúdos produzidos poderão ser usados pelo CONTRATADO em seu portfólio, salvo objeção expressa.

CLÁUSULA 6ª — DO PRAZO E DA RESCISÃO
O contrato vigora por {prazo}, renovável, e pode ser rescindido mediante aviso prévio de [dias] dias, sem restituição do mês em andamento.

CLÁUSULA 7ª — DO FORO
Fica eleito o foro da comarca do CONTRATADO para dirimir dúvidas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Contratado


_______________________________
{cliente_nome} — Contratante`
},
{
  nome:'Tráfego pago / marketing',
  descricao:'Gestão de anúncios e campanhas.',
  body:`CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE GESTÃO DE TRÁFEGO PAGO

CONTRATADO: {meu_nome}, CPF/CNPJ nº {meu_cpf}, endereço {meu_endereco}, e-mail {meu_email}.

CONTRATANTE: {cliente_nome}, CPF/CNPJ nº {cliente_cpf}, endereço {cliente_endereco}, e-mail {cliente_email}.

CLÁUSULA 1ª — DO OBJETO
O CONTRATADO prestará serviços de gestão de campanhas de tráfego pago nas plataformas: [Meta Ads, Google Ads etc.], incluindo criação, configuração, acompanhamento e otimização dos anúncios.

CLÁUSULA 2ª — DA REMUNERAÇÃO
Pela gestão, o CONTRATANTE pagará ao CONTRATADO o valor de {valor} por mês, via PIX, chave: {pix}.

CLÁUSULA 3ª — DA VERBA DE MÍDIA (INVESTIMENTO EM ANÚNCIOS)
A verba investida nos anúncios é paga diretamente às plataformas pelo CONTRATANTE e NÃO está incluída na remuneração do CONTRATADO.

CLÁUSULA 4ª — DOS RESULTADOS
O CONTRATADO empregará as melhores práticas, mas não garante resultados específicos de vendas ou faturamento, por dependerem de fatores externos (produto, preço, mercado e plataformas).

CLÁUSULA 5ª — DAS OBRIGAÇÕES DO CONTRATANTE
a) Fornecer acessos às contas de anúncio, páginas e materiais;
b) Disponibilizar a verba de mídia;
c) Aprovar criativos e segmentações quando solicitado.

CLÁUSULA 6ª — DO PRAZO E DA RESCISÃO
O contrato vigora por {prazo}, renovável, podendo ser rescindido mediante aviso prévio de [dias] dias.

CLÁUSULA 7ª — DO FORO
Fica eleito o foro da comarca do CONTRATADO para dirimir dúvidas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Contratado


_______________________________
{cliente_nome} — Contratante`
},
{
  nome:'Locação residencial',
  descricao:'Aluguel de imóvel residencial.',
  body:`CONTRATO DE LOCAÇÃO RESIDENCIAL

LOCADOR: {meu_nome}, CPF/CNPJ nº {meu_cpf}, endereço {meu_endereco}, e-mail {meu_email}.

LOCATÁRIO: {cliente_nome}, CPF nº {cliente_cpf}, endereço {cliente_endereco}, e-mail {cliente_email}.

CLÁUSULA 1ª — DO OBJETO
O LOCADOR dá em locação ao LOCATÁRIO, para fins exclusivamente residenciais, o imóvel situado em: [endereço completo do imóvel].

CLÁUSULA 2ª — DO PRAZO
A locação vigora pelo prazo de {prazo}, iniciando-se em {data}, prorrogável conforme a lei.

CLÁUSULA 3ª — DO ALUGUEL E DO PAGAMENTO
O aluguel mensal é de {valor}, com vencimento todo dia [dia] de cada mês, pago via PIX, chave: {pix}. O atraso implicará multa e juros legais.

CLÁUSULA 4ª — DA GARANTIA
A locação é garantida por: [caução / fiador / seguro-fiança], conforme ajustado entre as partes.

CLÁUSULA 5ª — DAS DESPESAS
Correrão por conta do LOCATÁRIO as contas de consumo (água, luz, gás), condomínio e IPTU, salvo disposição em contrário.

CLÁUSULA 6ª — DA CONSERVAÇÃO E DEVOLUÇÃO
O LOCATÁRIO receberá o imóvel em bom estado e o devolverá nas mesmas condições, ressalvado o desgaste natural. Benfeitorias dependem de autorização prévia do LOCADOR.

CLÁUSULA 7ª — DA RESCISÃO
A rescisão antecipada sujeita a parte que der causa às penalidades legais e contratuais.

CLÁUSULA 8ª — DO FORO
Fica eleito o foro da comarca de localização do imóvel para dirimir dúvidas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Locador


_______________________________
{cliente_nome} — Locatário`
},
{
  nome:'Prestação de serviços (geral)',
  descricao:'Modelo genérico de prestação de serviços / consultoria.',
  body:`CONTRATO DE PRESTAÇÃO DE SERVIÇOS

CONTRATADO: {meu_nome}, CPF/CNPJ nº {meu_cpf}, endereço {meu_endereco}, e-mail {meu_email}.

CONTRATANTE: {cliente_nome}, CPF/CNPJ nº {cliente_cpf}, endereço {cliente_endereco}, e-mail {cliente_email}.

CLÁUSULA 1ª — DO OBJETO
O CONTRATADO prestará ao CONTRATANTE os seguintes serviços: [descreva detalhadamente os serviços contratados].

CLÁUSULA 2ª — DAS OBRIGAÇÕES DO CONTRATADO
Executar os serviços com zelo e qualidade técnica, dentro do prazo e do escopo acordados.

CLÁUSULA 3ª — DAS OBRIGAÇÕES DO CONTRATANTE
Fornecer as informações e condições necessárias e efetuar os pagamentos nas datas combinadas.

CLÁUSULA 4ª — DO VALOR E DA FORMA DE PAGAMENTO
O valor total dos serviços é de {valor}, sendo {entrada} de entrada e {parcela} restante, pagos via PIX, chave: {pix}.

CLÁUSULA 5ª — DO PRAZO
Os serviços serão executados no prazo de {prazo}, contado do início dos trabalhos.

CLÁUSULA 6ª — DA RESCISÃO
O contrato poderá ser rescindido por qualquer das partes mediante aviso prévio, devidos os valores dos serviços já prestados.

CLÁUSULA 7ª — DO FORO
Fica eleito o foro da comarca do CONTRATADO para dirimir dúvidas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Contratado


_______________________________
{cliente_nome} — Contratante`
},

/* ── CREDENCIAMENTO DE SOLUÇÃO DE PAGAMENTO (Executivo de Vendas) ── */
{
  id:"tpl-credenciamento",
  nome:"Credenciamento de solução de pagamento",
  descricao:"Maquininha / POS · taxas e condições",
  body:`CONTRATO DE CREDENCIAMENTO — SOLUÇÃO DE PAGAMENTO

CONTRATANTE: {cliente_nome}, inscrito no CPF/CNPJ sob o nº {cliente_cpf}, com estabelecimento em {cliente_endereco}, doravante denominado CONTRATANTE.

CREDENCIADORA / CONTRATADO: {meu_nome} ({empresa}), doravante denominado CONTRATADO.

CLÁUSULA 1ª — DO OBJETO
Credenciamento do CONTRATANTE para utilização de solução de pagamento eletrônico (POS/maquininha), incluindo {produto1} e {produto2}, nas condições descritas neste instrumento.

CLÁUSULA 2ª — DAS TAXAS E CONDIÇÕES
As taxas de processamento acordadas são:
• Débito: conforme tabela entregue no ato do credenciamento
• Crédito à vista: conforme tabela entregue no ato do credenciamento
• Crédito parcelado: conforme tabela entregue no ato do credenciamento
Antecipação de recebíveis disponível conforme política vigente.

CLÁUSULA 3ª — DO EQUIPAMENTO
O equipamento disponibilizado permanece de propriedade da CONTRATADA. Em caso de devolução, o equipamento deve ser devolvido em perfeito estado.

CLÁUSULA 4ª — DO PRAZO
O presente contrato tem vigência por prazo indeterminado, podendo ser rescindido por qualquer das partes mediante aviso prévio de 30 (trinta) dias.

CLÁUSULA 5ª — DO FORO
Fica eleito o foro da comarca de domicílio do CONTRATANTE para dirimir quaisquer dúvidas oriundas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Contratado


_______________________________
{cliente_nome} — Contratante`
},

/* ── PROCURAÇÃO (Advogado) ── */
{
  id:"tpl-procuracao",
  nome:"Procuração",
  descricao:"Outorga de poderes ao advogado",
  body:`PROCURAÇÃO

OUTORGANTE: {cliente_nome}, inscrito no CPF/CNPJ sob o nº {cliente_cpf}, residente e domiciliado em {cliente_endereco}, doravante denominado OUTORGANTE.

OUTORGADO: {meu_nome}, inscrito na OAB sob o nº {produto1}, com escritório situado em {meu_endereco}, doravante denominado OUTORGADO.

PODERES OUTORGADOS:
Pelo presente instrumento, o OUTORGANTE confere ao OUTORGADO amplos poderes para representá-lo em juízo ou fora dele, podendo o(a) OUTORGADO(a):

• Propor ações, responder a demandas, apresentar defesas e recursos em todas as instâncias;
• Assinar petições, contratos e documentos pertinentes ao mandato;
• Transigir, desistir, firmar acordos e dar quitação;
• Substabelecer estes poderes, com ou sem reservas;
• Praticar todos os demais atos necessários ao fiel cumprimento deste mandato.

FINALIDADE: {produto2}

VALIDADE: Este instrumento é válido pelo prazo de {prazo}, a contar da data de assinatura, ou até o encerramento do mandato para o qual foi outorgado.

Local e data: {data}.


_______________________________
{cliente_nome} — Outorgante


_______________________________
{meu_nome} (OAB nº {produto1}) — Outorgado`
},

/* ── CONSULTORIA EMPRESARIAL (Consultor) ── */
{
  id:"tpl-consultoria",
  nome:"Contrato de consultoria empresarial",
  descricao:"Diagnóstico, planejamento e gestão",
  body:`CONTRATO DE PRESTAÇÃO DE SERVIÇOS DE CONSULTORIA EMPRESARIAL

CONTRATANTE: {cliente_nome}, inscrito no CPF/CNPJ sob o nº {cliente_cpf}, com sede em {cliente_endereco}, doravante denominado CONTRATANTE.

CONTRATADO: {meu_nome} ({empresa}), consultor empresarial, doravante denominado CONTRATADO.

CLÁUSULA 1ª — DO OBJETO
Prestação de serviços de consultoria empresarial nas áreas de {produto1} e {produto2}, compreendendo diagnóstico, elaboração de plano de ação e acompanhamento de implementação.

CLÁUSULA 2ª — DAS OBRIGAÇÕES DO CONTRATADO
Realizar diagnóstico da situação atual, apresentar relatório com recomendações e acompanhar a implementação das melhorias acordadas, com reuniões periódicas conforme cronograma.

CLÁUSULA 3ª — DAS OBRIGAÇÕES DO CONTRATANTE
Fornecer acesso às informações e às pessoas necessárias ao trabalho de consultoria, participar das reuniões e implementar as ações acordadas dentro dos prazos estabelecidos.

CLÁUSULA 4ª — DO VALOR E DA FORMA DE PAGAMENTO
O valor total da consultoria é de {valor}, sendo {entrada} de entrada e o restante conforme cronograma de entregas, via PIX, chave: {pix}.

CLÁUSULA 5ª — DO PRAZO
O projeto terá duração de {prazo}, podendo ser prorrogado mediante acordo entre as partes.

CLÁUSULA 6ª — DA CONFIDENCIALIDADE
As informações obtidas durante a consultoria são de caráter estritamente confidencial e não poderão ser divulgadas a terceiros.

CLÁUSULA 7ª — DO FORO
Fica eleito o foro da comarca do CONTRATADO para dirimir quaisquer dúvidas oriundas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Contratado (Consultor)


_______________________________
{cliente_nome} — Contratante`
},

/* ── INTERMEDIAÇÃO IMOBILIÁRIA (Corretor) ── */
{
  id:"tpl-intermediacao",
  nome:"Contrato de intermediação imobiliária",
  descricao:"Compra, venda ou locação de imóvel",
  body:`CONTRATO DE INTERMEDIAÇÃO IMOBILIÁRIA

COMITENTE/CONTRATANTE: {cliente_nome}, inscrito no CPF/CNPJ sob o nº {cliente_cpf}, residente em {cliente_endereco}, doravante denominado COMITENTE.

CORRETOR/CONTRATADO: {meu_nome} ({empresa}), inscrito no CRECI sob o nº {produto1}, doravante denominado CORRETOR.

CLÁUSULA 1ª — DO OBJETO
Intermediação {produto2} do imóvel situado em [endereço completo do imóvel], doravante denominado IMÓVEL, nas condições descritas neste instrumento.

CLÁUSULA 2ª — DA EXCLUSIVIDADE
O COMITENTE outorga ao CORRETOR exclusividade de intermediação pelo prazo de {prazo} a contar da assinatura deste instrumento.

CLÁUSULA 3ª — DA COMISSÃO
Pela intermediação, o CORRETOR fará jus à comissão de {valor} sobre o valor total da transação, a ser paga no ato da conclusão do negócio.

CLÁUSULA 4ª — DAS OBRIGAÇÕES DO CORRETOR
Divulgar o imóvel pelos canais adequados, apresentar propostas ao COMITENTE e acompanhar as visitas e negociações até a conclusão do negócio.

CLÁUSULA 5ª — DAS OBRIGAÇÕES DO COMITENTE
Fornecer documentação do imóvel, permitir visitas e manter o CORRETOR informado sobre quaisquer negociações diretas.

CLÁUSULA 6ª — DO FORO
Fica eleito o foro da comarca de localização do imóvel para dirimir quaisquer dúvidas oriundas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Corretor (CRECI nº {produto1})


_______________________________
{cliente_nome} — Comitente`
},

/* ── ADESÃO DE SEGURO (Agente de Seguros) ── */
{
  id:"tpl-seguro",
  nome:"Proposta de seguro / Adesão",
  descricao:"Seguros auto, vida, saúde ou empresarial",
  body:`PROPOSTA DE SEGURO / INSTRUMENTO DE ADESÃO

PROPONENTE/SEGURADO: {cliente_nome}, inscrito no CPF/CNPJ sob o nº {cliente_cpf}, residente em {cliente_endereco}, doravante denominado SEGURADO.

CORRETOR DE SEGUROS: {meu_nome} ({empresa}), inscrito na SUSEP sob o nº {produto1}, doravante denominado CORRETOR.

CLÁUSULA 1ª — DO OBJETO
Contratação de seguro na modalidade {produto2}, com as coberturas, prêmios e condições descritas na apólice emitida pela seguradora indicada.

CLÁUSULA 2ª — DO PRÊMIO
O prêmio total é de {valor}, a ser pago conforme condições da apólice (à vista ou parcelado), nos vencimentos acordados.

CLÁUSULA 3ª — DA VIGÊNCIA
O presente seguro terá vigência de {prazo} a contar da data de emissão da apólice ou do primeiro pagamento, o que ocorrer primeiro.

CLÁUSULA 4ª — DAS OBRIGAÇÕES DO SEGURADO
Pagar o prêmio nas datas acordadas, informar corretamente os dados necessários à emissão da apólice e comunicar qualquer sinistro imediatamente.

CLÁUSULA 5ª — DAS OBRIGAÇÕES DO CORRETOR
Apresentar as opções de cobertura adequadas ao perfil do SEGURADO, assessorar na contratação e auxiliar no processo de sinistros.

CLÁUSULA 6ª — DO FORO
Fica eleito o foro da comarca de domicílio do SEGURADO para dirimir quaisquer dúvidas oriundas deste instrumento.

Local e data: {data}.


_______________________________
{meu_nome} — Corretor de Seguros (SUSEP nº {produto1})


_______________________________
{cliente_nome} — Segurado / Proponente`
},

/* ── PRESTAÇÃO DE SERVIÇOS CONTÁBEIS (Contador) ── */
{
  id:"tpl-contabil",
  nome:"Contrato de prestação de serviços contábeis",
  descricao:"Contabilidade, fiscal e folha de pagamento",
  body:`CONTRATO DE PRESTAÇÃO DE SERVIÇOS CONTÁBEIS

CONTRATANTE: {cliente_nome}, inscrito no CPF/CNPJ sob o nº {cliente_cpf}, com sede em {cliente_endereco}, doravante denominado CONTRATANTE.

CONTRATADO: {meu_nome} ({empresa}), contador inscrito no CRC sob o nº {produto1}, doravante denominado CONTRATADO.

CLÁUSULA 1ª — DO OBJETO
Prestação de serviços de contabilidade e assessoria fiscal, abrangendo: escrituração contábil e fiscal, apuração de impostos, obrigações acessórias, {produto2} e demais serviços acordados entre as partes.

CLÁUSULA 2ª — DAS OBRIGAÇÕES DO CONTRATADO
Manter a escrituração em dia, entregar as obrigações acessórias dentro dos prazos legais, orientar o CONTRATANTE sobre questões tributárias e fiscais e manter sigilo sobre as informações.

CLÁUSULA 3ª — DAS OBRIGAÇÕES DO CONTRATANTE
Fornecer todos os documentos fiscais, notas fiscais e informações necessárias até o dia 5 (cinco) de cada mês, mantendo o CONTRATADO atualizado sobre alterações societárias ou operacionais.

CLÁUSULA 4ª — DO VALOR E DA FORMA DE PAGAMENTO
O honorário mensal é de {valor}, vencendo todo dia {parcela} de cada mês, pago via PIX, chave: {pix}.

CLÁUSULA 5ª — DO PRAZO
O presente contrato tem vigência por prazo indeterminado, podendo ser rescindido por qualquer das partes mediante aviso prévio de 30 (trinta) dias.

CLÁUSULA 6ª — DA RESPONSABILIDADE
O CONTRATADO responde pelos serviços prestados dentro dos limites das informações e documentos fornecidos pelo CONTRATANTE.

CLÁUSULA 7ª — DO FORO
Fica eleito o foro da comarca do CONTRATADO para dirimir quaisquer dúvidas oriundas deste contrato.

Local e data: {data}.


_______________________________
{meu_nome} — Contratado (CRC nº {produto1})


_______________________________
{cliente_nome} — Contratante`
}
];

function openTemplatePicker(){
  document.querySelector('#ctTemplateModal')?.remove();
  const cards = TEMPLATES.map((t,i)=>`
    <button class="ct-tpl-card" data-tpl="${i}" type="button">
      <span class="ct-tpl-name">${esc(t.nome)}</span>
      <span class="ct-tpl-desc">${esc(t.descricao)}</span>
    </button>`).join('');
  const modal = document.createElement('div');
  modal.id = 'ctTemplateModal';
  modal.innerHTML = `
    <div class="ctm-backdrop"></div>
    <div class="ctm-panel">
      <div class="ctm-hd">
        <span>Escolha um modelo</span>
        <button class="ctm-close" type="button" aria-label="Fechar">✕</button>
      </div>
      <div class="ctm-body">
        <p class="hint" style="margin-bottom:12px">Modelos de referência já com as variáveis no lugar. Escolha um, ajuste o que precisar e salve. Revise sempre o conteúdo antes de enviar.</p>
        <div class="ct-tpl-grid">
          <button class="ct-tpl-card blank" data-tpl="blank" type="button">
            <span class="ct-tpl-name">📝 Começar do zero</span>
            <span class="ct-tpl-desc">Editor em branco, sem modelo.</span>
          </button>
          ${cards}
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);
  const close=()=>modal.remove();
  modal.querySelector('.ctm-close').addEventListener('click',close);
  modal.querySelector('.ctm-backdrop').addEventListener('click',close);
  modal.querySelectorAll('[data-tpl]').forEach(b=>b.addEventListener('click',()=>{
    const v = b.getAttribute('data-tpl');
    close();
    if(v==='blank') openEditor(null);
    else openEditor(null, TEMPLATES[parseInt(v,10)]);
  }));
}

/* ====================================================================
   EDITOR (criar / editar)
   ==================================================================== */
let editorTA = null;

function chipsHtml(list){
  return list.map(v=>`<button class="varbtn" data-var="{${v.key}}" type="button">${v.icon} ${esc(v.label)}</button>`).join('');
}

function openEditor(id, tpl){
  document.querySelector('#ctEditorModal')?.remove();
  const isNew = !id;
  const c = isNew
    ? {id:uid(), nome:(tpl&&tpl.nome)||'', descricao:(tpl&&tpl.descricao)||'', body:(tpl&&tpl.body)||''}
    : contracts.find(x=>x.id===id);
  if(!c) return;

  const modal = document.createElement('div');
  modal.id = 'ctEditorModal';
  modal.innerHTML = `
    <div class="ctm-backdrop"></div>
    <div class="ctm-panel">
      <div class="ctm-hd">
        <span>${isNew?'Criar contrato':'Editar contrato'}</span>
        <button class="ctm-close" type="button" aria-label="Fechar">✕</button>
      </div>
      <div class="ctm-body">
        <div class="field">
          <label>Nome do contrato</label>
          <input type="text" id="ctEdNome" placeholder="Ex.: Contrato de prestação de serviço" value="${esc(c.nome)}">
        </div>
        <div class="field">
          <label>Breve descrição</label>
          <input type="text" id="ctEdDesc" placeholder="Ex.: Para clientes de maquininha de cartão" value="${esc(c.descricao)}">
        </div>

        <details class="cev-group" open>
          <summary class="cev-group-hd">📋 Dados do cliente</summary>
          <div class="var-btns">${chipsHtml(VARS_CLIENTE)}</div>
        </details>
        <details class="cev-group">
          <summary class="cev-group-hd">👤 Meus dados (fixos) <span class="cev-gear" id="ctEdGear" title="Editar meus dados">⚙️</span></summary>
          <div class="var-btns">${chipsHtml(VARS_FIXOS)}</div>
        </details>
        <details class="cev-group">
          <summary class="cev-group-hd">💲 Valores e prazo (opcionais)</summary>
          <div class="var-btns">${chipsHtml(VARS_VALORES)}</div>
        </details>

        <div class="field" style="margin-top:12px">
          <label>Texto do contrato</label>
          <textarea id="ctEdBody" rows="14" placeholder="Digite ou cole o texto do contrato aqui. Clique nos blocos acima para inserir as variáveis onde o cursor estiver.">${esc(c.body)}</textarea>
          <div class="hint">As variáveis ficam como {nome_da_variavel} e são preenchidas na hora de enviar.</div>
        </div>
      </div>
      <div class="ctm-foot">
        <button class="btn ghost" id="ctEdCancel" type="button">Cancelar</button>
        <button class="btn dark" id="ctEdSave" type="button">💾 Salvar contrato</button>
      </div>
    </div>`;
  document.body.appendChild(modal);

  editorTA = modal.querySelector('#ctEdBody');
  // inserção de variável no cursor
  modal.querySelectorAll('.varbtn').forEach(b=>b.addEventListener('click',()=>{
    const ta = editorTA; if(!ta) return;
    const v = b.getAttribute('data-var');
    const s = ta.selectionStart, en = ta.selectionEnd;
    ta.value = ta.value.slice(0,s) + v + ta.value.slice(en);
    ta.selectionStart = ta.selectionEnd = s + v.length;
    ta.focus();
  }));
  modal.querySelector('#ctEdGear').addEventListener('click',e=>{ e.preventDefault(); openFixosModal(); });

  const close=()=>{ modal.remove(); editorTA=null; };
  modal.querySelector('.ctm-close').addEventListener('click',close);
  modal.querySelector('.ctm-backdrop').addEventListener('click',close);
  modal.querySelector('#ctEdCancel').addEventListener('click',close);

  modal.querySelector('#ctEdSave').addEventListener('click',()=>{
    const nome = modal.querySelector('#ctEdNome').value.trim();
    if(!nome){ toast('Dê um nome ao contrato.'); return; }
    c.nome = nome;
    c.descricao = modal.querySelector('#ctEdDesc').value.trim();
    c.body = modal.querySelector('#ctEdBody').value;
    if(isNew){
      if(contracts.length >= MAX){ toast('Limite de '+MAX+' contratos atingido.'); return; }
      contracts.push(c);
    }
    saveContracts(); renderCards(); fillSelect();
    if(selectedId===c.id) selectContract(c.id);
    close();
    toast('Contrato salvo ✓');
  });

  setTimeout(()=>modal.querySelector('#ctEdNome')?.focus(),50);
}

/* ====================================================================
   MODAL DADOS FIXOS (engrenagem)
   ==================================================================== */
function fixRow(key, label, iconName, opts){
  opts = opts || {};
  const type = opts.type || 'text';
  const ph = opts.ph!=null ? opts.ph : label;
  const varTag = opts.noVar ? '' : `<span class="mvm-var">{${key}}</span>`;
  const im = opts.inputmode ? ` inputmode="${opts.inputmode}"` : '';
  const ml = opts.maxlength ? ` maxlength="${opts.maxlength}"` : '';
  const ic = window.enIcon ? window.enIcon(iconName,'width="13" height="13"') : '';
  return `
    <div class="mvm-row">
      <div class="mvm-lbl">${ic} ${esc(label)}${varTag}</div>
      <input class="mvm-input" type="${type}"${im}${ml} data-fix="${key}" value="${esc(fixos[key]||'')}" placeholder="${esc(ph)}">
    </div>`;
}

function openFixosModal(){
  document.querySelector('#ctFixosModal')?.remove();
  const modal = document.createElement('div');
  modal.id = 'ctFixosModal';
  modal.innerHTML = `
    <div class="mvm-backdrop"></div>
    <div class="mvm-panel">
      <div class="mvm-hd"><span>${window.enIcon?window.enIcon('settings','width="18" height="18"'):''} Meus dados (fixos)</span><button class="mvm-close" type="button">✕</button></div>
      <p class="mvm-hint">Preencha uma vez — entram automaticamente em todos os contratos.</p>

      <div class="mvm-sec">Identificação</div>
      <div class="mvm-fields">
        ${fixRow('meu_nome','Meu nome','user-round')}
        ${fixRow('empresa','Empresa / razão social','archive',{ph:'Opcional'})}
        ${fixRow('meu_cpf','Meu CPF / CNPJ','credit-card')}
        ${fixRow('meu_email','Meu e-mail','mail',{type:'email'})}
        ${fixRow('pix','Chave PIX','zap')}
      </div>

      <div class="mvm-sec">Meu endereço <span class="mvm-var">{meu_endereco}</span></div>
      <div class="mvm-fields">
        <div class="row2">
          <div class="mvm-row">
            <div class="mvm-lbl">${window.enIcon?window.enIcon('map-pin','width="13" height="13"'):''} CEP</div>
            <input class="mvm-input" type="text" inputmode="numeric" maxlength="9" data-fix="meu_cep" value="${esc(fixos.meu_cep||'')}" placeholder="00000-000">
            <div class="hint" id="fixCepStatus">Digite o CEP para preencher automaticamente.</div>
          </div>
          <div class="mvm-row">
            <div class="mvm-lbl">${window.enIcon?window.enIcon('hash','width="13" height="13"'):''} Número</div>
            <input class="mvm-input" type="text" inputmode="numeric" data-fix="meu_num" value="${esc(fixos.meu_num||'')}" placeholder="Ex.: 123">
          </div>
        </div>
        ${fixRow('meu_rua','Logradouro (rua / avenida)','map-pin',{noVar:true,ph:'Preenchido pelo CEP'})}
        <div class="row2">
          ${fixRow('meu_bairro','Bairro','map-pin',{noVar:true,ph:'Preenchido pelo CEP'})}
          ${fixRow('meu_compl','Complemento','plus',{noVar:true,ph:'Opcional'})}
        </div>
        <div class="row2">
          ${fixRow('meu_cidade','Cidade','map-pin',{noVar:true,ph:'Preenchido pelo CEP'})}
          ${fixRow('meu_uf','Estado (UF)','map-pin',{noVar:true,ph:'UF',maxlength:2})}
        </div>
      </div>

      <div class="mvm-sec">Produtos / serviços</div>
      <div class="mvm-fields">
        ${fixRow('produto1','Nome produto/serviço 1','archive')}
        ${fixRow('valor_produto1','Valor produto 1','dollar-sign',{inputmode:'decimal',ph:'Ex.: 2.500,00'})}
        ${fixRow('produto2','Nome produto/serviço 2','archive')}
        ${fixRow('valor_produto2','Valor produto 2','dollar-sign',{inputmode:'decimal',ph:'Ex.: 1.200,00'})}
      </div>

      <div class="mvm-sec">Entrada e prazo</div>
      <div class="mvm-fields">
        ${fixRow('entrada_pct','Entrada (%)','percent',{noVar:true,inputmode:'numeric',ph:'Ex.: 20'})}
        <div class="hint">A entrada e a parcela final de cada valor são calculadas com essa porcentagem.</div>
        ${fixRow('prazo','Prazo','timer',{ph:'Ex.: 30 dias'})}
      </div>

      <div class="mvm-sec">Logo (opcional)</div>
      <div class="mvm-fields">
        <div id="fixLogoStatus"></div>
        <label class="file-drop" for="ctLogoFile">Toque para escolher a logo (PNG, JPG ou WEBP)</label>
        <input type="file" id="ctLogoFile" accept="image/*" style="display:none">
        <div class="hint">A logo aparece pequena e centralizada no fim do contrato. Se não escolher, o contrato fica sem.</div>
      </div>

      <button class="btn mvm-save" type="button">${window.enIcon?window.enIcon('check','width="16" height="16"'):'✓'} Salvar e fechar</button>
    </div>`;
  document.body.appendChild(modal);

  modal.querySelectorAll('.mvm-input').forEach(inp=>inp.addEventListener('input',()=>{
    fixos[inp.getAttribute('data-fix')] = inp.value;
    saveFixos(); renderPreview();
  }));

  // UF sempre maiúsculo
  const ufEl = modal.querySelector('[data-fix="meu_uf"]');
  if(ufEl) ufEl.addEventListener('input',()=>{ ufEl.value = ufEl.value.toUpperCase(); });

  // CEP + ViaCEP no endereço fixo
  const cepEl = modal.querySelector('[data-fix="meu_cep"]');
  if(cepEl) cepEl.addEventListener('input',async()=>{
    let v = cepEl.value.replace(/\D/g,'').slice(0,8);
    cepEl.value = v.length>5 ? v.slice(0,5)+'-'+v.slice(5) : v;
    fixos.meu_cep = cepEl.value; saveFixos(); renderPreview();
    if(v.length===8){
      const st = modal.querySelector('#fixCepStatus');
      if(st) st.textContent = 'Buscando endereço…';
      try{
        const j = await fetchCep(v);
        if(!j){ if(st) st.textContent = 'CEP não encontrado.'; return; }
        const set=(k,val)=>{ const el=modal.querySelector('[data-fix="'+k+'"]'); if(el&&val){ el.value=val; fixos[k]=val; } };
        set('meu_rua',j.logradouro); set('meu_bairro',j.bairro); set('meu_cidade',j.localidade); set('meu_uf',j.uf);
        saveFixos(); renderPreview();
        if(st) st.textContent = 'Endereço preenchido ✓ confira e informe o número.';
        const num = modal.querySelector('[data-fix="meu_num"]'); if(num) num.focus();
      }catch(e){ if(st) st.textContent = 'Não consegui consultar o CEP (verifique a internet).'; }
    }
  });

  // Logo
  const renderLogoStatus = ()=>{
    const el = modal.querySelector('#fixLogoStatus'); if(!el) return;
    if(logo){
      const kb=(logo.size/1024).toFixed(0);
      el.innerHTML = `<div class="ct-logo-status">
        <span>🖼</span><span class="nm">${esc(logo.name)}</span><span class="kb">${kb} KB</span>
        <button id="ctRemoveLogo" type="button">remover</button></div>`;
      const rm = el.querySelector('#ctRemoveLogo');
      rm && rm.addEventListener('click',()=>{ logo=null; saveLogo(); renderLogoStatus(); renderPreview(); toast('Logo removida'); });
    } else el.innerHTML='';
  };
  renderLogoStatus();
  modal.querySelector('#ctLogoFile').addEventListener('change',e=>{
    const f = e.target.files[0]; if(!f) return;
    if(!/^image\//.test(f.type) && !/\.(png|jpe?g|webp|gif)$/i.test(f.name)){ toast('Escolha uma imagem (PNG, JPG ou WEBP)'); return; }
    const r = new FileReader();
    r.onload = ()=>{ logo={ name:f.name, size:f.size, dataUrl:String(r.result) }; saveLogo(); renderLogoStatus(); renderPreview(); toast('Logo carregada 🖼✓'); };
    r.readAsDataURL(f);
    e.target.value='';
  });

  const close=()=>modal.remove();
  modal.querySelector('.mvm-close').addEventListener('click',close);
  modal.querySelector('.mvm-backdrop').addEventListener('click',close);
  modal.querySelector('.mvm-save').addEventListener('click',close);
  setTimeout(()=>modal.querySelector('.mvm-input')?.focus(),50);
}

/* ====================================================================
   VISÃO: ENVIAR
   ==================================================================== */
function fillSelect(){
  const sel = $('ctSelect'); if(!sel) return;
  if(contracts.length===0){
    sel.innerHTML = '<option value="">— nenhum contrato criado —</option>';
    selectedId = null;
    buildDynFields(''); renderPreview();
    return;
  }
  if(!selectedId || !contracts.find(c=>c.id===selectedId)) selectedId = contracts[0].id;
  sel.innerHTML = contracts.map(c=>
    `<option value="${c.id}"${c.id===selectedId?' selected':''}>${esc(c.nome||'Sem título')}</option>`).join('');
  selectContract(selectedId);
}

function selectContract(id){
  selectedId = id;
  const c = contracts.find(x=>x.id===id);
  buildDynFields(c ? c.body : '');
  renderPreview();
}

function usedVars(body){
  const set = {};
  (String(body).match(/\{(\w+)\}/g)||[]).forEach(m=>{ set[m.slice(1,-1)]=true; });
  return set;
}

let dynValues = {};   // conteúdo atual / override dos campos da tela de enviar
let dynTouched = {};  // {key:true} depois que o usuário edita o campo manualmente
let valorSrc = 'valor_produto1';  // de qual produto o {valor} genérico puxa o preço

/* ---------- Defaults e cálculos dos valores ---------- */
function entradaPct(){
  const p = parseFloat(String(fixos.entrada_pct||'').replace(',','.'));
  return isNaN(p) ? NaN : p;
}
// string "crua" (número/decimal) de uma variável de dinheiro, respeitando override, fixos e cálculo
function rawMoney(key){
  if(dynTouched[key]) return dynValues[key]||'';
  const spec = VARS_VALORES.find(v=>v.key===key);
  if(spec && spec.deriv){
    const base = parseMoeda(rawMoney(spec.base));
    const p = entradaPct();
    if(isNaN(base) || isNaN(p)) return '';
    const v = spec.deriv==='entrada' ? base*p/100 : base*(100-p)/100;
    return fmtMoeda(v);
  }
  if(key==='valor') return rawMoney(valorSrc);          // {valor} genérico: segue o produto escolhido
  return fixos[key]!=null ? String(fixos[key]) : '';   // produtos: preço vem dos fixos
}
function rawPrazo(){
  if(dynTouched.prazo) return dynValues.prazo||'';
  return fixos.prazo!=null ? String(fixos.prazo) : '';
}
// valor a exibir no campo de envio (número formatado)
function dynDisplay(key){
  if(key==='prazo') return rawPrazo();
  const raw = rawMoney(key);
  const n = parseMoeda(raw);
  return isNaN(n) ? (raw||'') : fmtMoeda(n);
}

// rótulo de cada opção do seletor de produto para o {valor} genérico
function prodOpt(nameKey, valKey, fallback){
  const nm = String(fixos[nameKey]||'').trim();
  const n = parseMoeda(fixos[valKey]);
  const valStr = isNaN(n) ? 'sem valor' : ('R$ '+fmtMoeda(n));
  return esc((nm || fallback) + ' (' + valStr + ')');
}

function buildDynFields(body){
  const cont = $('ctDynFields'); if(!cont) return;
  const used = usedVars(body);
  const campos = VALORES_INPUT.filter(v=>used[v.key]);
  $('ctValLabel').style.display = campos.length ? '' : 'none';

  let html = '';
  // o {valor} genérico (e entrada/parcela que dependem dele) puxa o preço de um produto
  const usaGenerico = used.valor || used.entrada || used.parcela;
  if(usaGenerico){
    html += `<div class="field">
      <label>🧾 Valor base — qual produto?</label>
      <select id="dynValorSrc">
        <option value="valor_produto1"${valorSrc==='valor_produto1'?' selected':''}>${prodOpt('produto1','valor_produto1','Produto 1')}</option>
        <option value="valor_produto2"${valorSrc==='valor_produto2'?' selected':''}>${prodOpt('produto2','valor_produto2','Produto 2')}</option>
      </select>
      <div class="hint">O Valor (e a entrada/parcela) usa o preço do produto escolhido.</div>
    </div>`;
  }

  html += campos.map(v=>{
    const def = dynDisplay(v.key);                               // valor da variável (placeholder dinâmico)
    const cur = dynTouched[v.key] ? (dynValues[v.key]||'') : ''; // só mostra o que o usuário digitou
    const ph  = def || (v.money ? 'Ex.: 2.500,00' : '');
    const hint = v.money ? '<div class="hint">Deixe em branco para usar o valor da variável. Número + por extenso entram juntos no contrato.</div>' : '<div class="hint">Deixe em branco para usar o valor da variável.</div>';
    return `<div class="field">
      <label>${v.icon} ${esc(v.label)}</label>
      <input type="text" id="dyn_${v.key}" data-dyn="${v.key}" value="${esc(cur)}" placeholder="${esc(ph)}">
      ${hint}
    </div>`;
  }).join('');
  cont.innerHTML = html;

  const srcSel = $('dynValorSrc');
  if(srcSel) srcSel.addEventListener('change',()=>{ valorSrc = srcSel.value; refreshDynFields(); renderPreview(); });

  cont.querySelectorAll('[data-dyn]').forEach(inp=>inp.addEventListener('input',()=>{
    const key = inp.getAttribute('data-dyn');
    dynValues[key] = inp.value;
    dynTouched[key] = inp.value.trim() !== '';  // em branco volta a usar o valor da variável
    refreshDynFields();   // recalcula os placeholders dos campos derivados
    renderPreview();
  }));
}

// atualiza o placeholder dinâmico dos campos não editados (ex.: ao trocar de produto ou digitar o valor)
function refreshDynFields(){
  const cont = $('ctDynFields'); if(!cont) return;
  cont.querySelectorAll('[data-dyn]').forEach(inp=>{
    const key = inp.getAttribute('data-dyn');
    const v = VALORES_INPUT.find(x=>x.key===key);
    inp.placeholder = dynDisplay(key) || (v && v.money ? 'Ex.: 2.500,00' : '');
  });
}

/* ---------- Resolve o valor de cada variável ---------- */
function varValue(key){
  switch(key){
    case 'cliente_nome':     return ($('cliNome')?$('cliNome').value:'').trim();
    case 'cliente_cpf':      return ($('cliDoc')?$('cliDoc').value:'').trim();
    case 'cliente_endereco': return montaEndereco();
    case 'cliente_email':    return ($('cliEmail')?$('cliEmail').value:'').trim();
    case 'meu_endereco':     return montaEnderecoFixo();
    case 'data':             return dataExtensoStr($('dataAssin')?$('dataAssin').value:'');
    case 'prazo':            return rawPrazo().trim();
  }
  const spec = VARS_VALORES.find(v=>v.key===key);
  if(spec && spec.money){
    const n = parseMoeda(rawMoney(key));
    return isNaN(n) ? '' : ('R$ '+fmtMoeda(n)+' ('+extenso(n)+')');
  }
  if(key in fixos) return String(fixos[key]||'').trim();
  return '';
}

const VAR_PH = {};
[].concat(VARS_CLIENTE,VARS_FIXOS,VARS_VALORES).forEach(v=>{ VAR_PH[v.key]='['+v.label+']'; });

function renderPreview(){
  const doc = $('doc'); if(!doc) return;
  const c = contracts.find(x=>x.id===selectedId);
  if(!c){
    doc.innerHTML = '<div class="empty">Selecione um contrato para visualizar.</div>';
    return;
  }
  let text = esc(c.body);
  text = text.replace(/\{(\w+)\}/g, (m, key)=>{
    if(!(key in VAR_PH)) return m;            // token desconhecido: mantém
    return fillSpan(varValue(key), VAR_PH[key]);
  });
  const paras = text.split(/\n\s*\n/).map(p=>'<p>'+p.replace(/\n/g,'<br>')+'</p>').join('');
  let html = paras || '<div class="empty">Este contrato está vazio.</div>';
  if(logo && logo.dataUrl){
    html += '<div class="ct-logo"><img src="'+logo.dataUrl+'" alt="logo"></div>';
  }
  doc.innerHTML = html;
}

/* ====================================================================
   VISÃO (abas)
   ==================================================================== */
function showView(v){
  document.querySelectorAll('.ct-vtab').forEach(b=>b.classList.toggle('on', b.getAttribute('data-ctview')===v));
  $('ctViewEdit').style.display = v==='edit' ? '' : 'none';
  $('ctViewSend').style.display = v==='send' ? '' : 'none';
  if(v==='send') fillSelect();
}

/* ====================================================================
   PDF / E-MAIL / WHATSAPP
   ==================================================================== */
function dataUrlToFile(dataUrl, filename){
  const arr = dataUrl.split(','), mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]); let n = bstr.length; const u8 = new Uint8Array(n);
  while(n--) u8[n] = bstr.charCodeAt(n);
  return new File([u8], filename, {type:mime});
}
function downloadDataUrl(dataUrl, filename){
  const a = document.createElement('a'); a.href = dataUrl; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
}

async function gerarContratoPdfDataUrl(){
  const doc = $('doc');
  const RENDER_SCALE = 2;
  const canvas = await html2canvas(doc, { scale:RENDER_SCALE, useCORS:true, backgroundColor:'#ffffff' });
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit:'pt', format:'a4' });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const MARGIN = 42;
  const imgW = pageW - MARGIN*2;
  const ptPerPx = imgW / canvas.width;
  const pageHeightPx = (pageH - MARGIN*2) / ptPerPx;

  const docRect = doc.getBoundingClientRect();
  const zones = [];
  doc.querySelectorAll('p').forEach(el=>{
    const r = el.getBoundingClientRect();
    const top = (r.top - docRect.top) * RENDER_SCALE;
    const bottom = (r.bottom - docRect.top) * RENDER_SCALE;
    if(bottom > top) zones.push({ top, bottom });
  });
  zones.sort((a,b)=>a.top-b.top);
  function safeBreak(y){ for(const z of zones){ if(y > z.top && y < z.bottom) return z.top; } return y; }

  let cursor = 0, first = true;
  while(cursor < canvas.height){
    let breakAt = Math.min(cursor + pageHeightPx, canvas.height);
    if(breakAt < canvas.height) breakAt = safeBreak(breakAt);
    if(breakAt <= cursor) breakAt = Math.min(cursor + pageHeightPx, canvas.height);
    const sliceHeightPx = breakAt - cursor;
    const slice = document.createElement('canvas');
    slice.width = canvas.width; slice.height = sliceHeightPx;
    slice.getContext('2d').drawImage(canvas, 0, cursor, canvas.width, sliceHeightPx, 0, 0, canvas.width, sliceHeightPx);
    const sliceData = slice.toDataURL('image/jpeg', 0.92);
    if(!first) pdf.addPage();
    first = false;
    pdf.addImage(sliceData, 'JPEG', MARGIN, MARGIN, imgW, sliceHeightPx*ptPerPx);
    cursor = breakAt;
  }
  return pdf.output('datauristring');
}

function contratoFilename(){
  const cli = ($('cliNome')?$('cliNome').value:'').trim() || 'cliente';
  return `Contrato-${cli.replace(/[^\w\- ]+/g,'').trim().replace(/\s+/g,'-')}.pdf`;
}
function podeGerar(){
  if(!selectedId || !contracts.find(c=>c.id===selectedId)){ toast('Escolha um contrato primeiro.'); return false; }
  if(!($('cliNome')&&$('cliNome').value.trim())){ toast('Preencha ao menos o nome do cliente.'); return false; }
  return true;
}
function ctMarkGerado(){
  if(!ctLeadId) return;
  const lead = window.getLead ? getLead(ctLeadId) : null;
  if(lead){ lead.contratoGerado = true; if(window.scheduleSave) scheduleSave(); if(window.renderBoard) renderBoard(); }
}

/* ---------- PDF / imprimir ---------- */
function wirePdf(){
  $('btnPdf').addEventListener('click',()=>{
    if(!podeGerar()) return;
    ctMarkGerado();
    window.print();
  });
}

/* ---------- E-mail ---------- */
let ctEmailPending = null;
function wireEmail(){
  const btn = $('btnEmail');
  const origHTML = btn.innerHTML;
  btn.addEventListener('click',async()=>{
    if(!podeGerar()) return;
    const cli = $('cliNome').value.trim();
    const c = contracts.find(x=>x.id===selectedId);
    const para = $('cliEmail').value.trim();
    const assunto = `Contrato — ${c.nome||''}`.trim();
    const corpo = `Olá ${cli},\n\nSegue em anexo o contrato "${c.nome||''}" para assinatura.\n\nQualquer dúvida, fico à disposição.`;

    if(ctEmailPending){
      const { file, corpo:pc, assunto:pa } = ctEmailPending;
      ctEmailPending = null; btn.innerHTML = origHTML;
      try{ await navigator.share({ files:[file], text:pc, title:pa }); ctMarkGerado(); toast('Contrato compartilhado 📄✓'); }
      catch(e){ if(!(e&&e.name==='AbortError')) toast('Não foi possível compartilhar. Tente de novo.'); }
      return;
    }

    btn.disabled = true; btn.innerHTML = '⏳ Gerando PDF...';
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const mailWin = isMobile ? null : window.open('about:blank','_blank');
    try{
      const dataUrl = await gerarContratoPdfDataUrl();
      const filename = contratoFilename();
      const file = dataUrlToFile(dataUrl, filename);
      if(navigator.canShare && navigator.canShare({files:[file]})){
        ctEmailPending = { file, corpo, assunto };
        btn.disabled = false; btn.innerHTML = '📤 Toque para enviar';
        toast('PDF pronto — toque no botão novamente para enviar 👆');
        return;
      }
      downloadDataUrl(dataUrl, filename);
      const mailto = 'mailto:' + encodeURIComponent(para)
        + '?subject=' + encodeURIComponent(assunto)
        + '&body=' + encodeURIComponent(corpo + '\n\n(PDF já baixado — é só anexar a este e-mail.)');
      if(mailWin && !mailWin.closed) mailWin.location.href = mailto; else window.open(mailto,'_blank');
      ctMarkGerado();
      toast('PDF baixado · anexe ao e-mail 📎');
      btn.disabled = false; btn.innerHTML = origHTML;
    }catch(e){
      if(mailWin && !mailWin.closed) mailWin.close();
      toast('Não foi possível gerar o PDF. Tente novamente.');
      btn.disabled = false; btn.innerHTML = origHTML;
    }
  });
}

/* ---------- WhatsApp ---------- */
function wireWzap(){
  const btn = $('btnCtWzap');
  const origHTML = btn.innerHTML;
  btn.addEventListener('click',async()=>{
    if(!podeGerar()) return;
    const cli = $('cliNome').value.trim();
    const lead = ctLeadId && window.getLead ? getLead(ctLeadId) : null;
    const phone = normPhoneWa((lead && lead.phone) ? lead.phone
                : ($('cliPhone') ? $('cliPhone').value : ''));
    const text = `Olá ${cli}! Segue o contrato para assinatura. 📄\n\nQualquer dúvida estou à disposição.`;
    const waUrl = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : null;

    // Abre WhatsApp antes do await — evita bloqueio de popup
    if(waUrl) window.open(waUrl,'_blank');

    btn.disabled = true; btn.innerHTML = '⏳ Gerando PDF...';
    try{
      const dataUrl = await gerarContratoPdfDataUrl();
      downloadDataUrl(dataUrl, contratoFilename());
      toast(waUrl?'PDF salvo — anexe no WhatsApp que abriu 📎✓':'PDF baixado — abra o WhatsApp e envie 📎');
      ctMarkGerado();
    }catch(e){
      toast('Não foi possível gerar o PDF. Tente novamente.');
    }finally{
      btn.disabled = false; btn.innerHTML = origHTML;
    }
  });
}

/* ====================================================================
   DATA / LIMPAR
   ==================================================================== */
function setDataHoje(){
  const h=new Date();
  const iso = h.getFullYear()+'-'+String(h.getMonth()+1).padStart(2,'0')+'-'+String(h.getDate()).padStart(2,'0');
  if($('dataAssin')) $('dataAssin').value = iso;
}

/* ====================================================================
   INTEGRAÇÃO COM LEADS
   ==================================================================== */
window.ctPrefillFromLead = function(id){
  ctLeadId = id;
  const lead = window.getLead ? getLead(id) : null;
  if(lead && $('cliNome')) $('cliNome').value = lead.negocio || lead.nome || '';
  if(lead && lead.phone && $('cliPhone')) $('cliPhone').value = lead.phone;
  showView('send');
  renderPreview();
};
window.ctSetStandalone = function(){ ctLeadId = null; renderPreview(); };

/* ====================================================================
   INIT
   ==================================================================== */
function init(){
  loadLocal();

  document.querySelectorAll('.ct-vtab').forEach(b=>b.addEventListener('click',()=>showView(b.getAttribute('data-ctview'))));
  $('ctGear').addEventListener('click',openFixosModal);
  $('ctSelect').addEventListener('change',()=>selectContract($('ctSelect').value));

  // campos do cliente -> atualiza preview
  ['cliNome','cliDoc','cliRua','cliNum','cliCompl','cliBairro','cliCidade','cliUf','cliEmail','dataAssin']
    .forEach(id=>{ const el=$(id); if(el) el.addEventListener('input',renderPreview); });

  // CEP + ViaCEP
  const cep = $('cliCep');
  if(cep) cep.addEventListener('input',()=>{
    let v = cep.value.replace(/\D/g,'').slice(0,8);
    cep.value = v.length>5 ? v.slice(0,5)+'-'+v.slice(5) : v;
    if(v.length===8) buscaCep(v);
    renderPreview();
  });
  const uf = $('cliUf');
  if(uf) uf.addEventListener('input',()=>{ uf.value = uf.value.toUpperCase(); });

  const lim = $('btnLimpar');
  if(lim) lim.addEventListener('click',()=>{
    ['cliNome','cliDoc','cliCep','cliRua','cliNum','cliCompl','cliBairro','cliCidade','cliUf','cliEmail']
      .forEach(id=>{ if($(id)) $(id).value=''; });
    dynValues = {}; dynTouched = {};
    if($('cepStatus')) $('cepStatus').textContent='Digite o CEP para preencher o endereço automaticamente.';
    setDataHoje();
    if(selectedId) buildDynFields((contracts.find(c=>c.id===selectedId)||{}).body||'');
    renderPreview();
    toast('Dados limpos.');
  });

  wirePdf(); wireEmail(); wireWzap();

  setDataHoje();
  renderCards();
  loadCloud();
}

if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
else init();

})();
