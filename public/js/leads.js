/* ================= CONSTANTES ================= */
const STAGES = [
  {id:"prospec",   name:"Prospecção",            color:"#7C3AED"},
  {id:"aguardando",name:"Aguardando Retorno",    color:"#3B5BFF"},
  {id:"interesse", name:"Interesse no Produto ✅",color:"#16A34A"},
  {id:"followup",  name:"Follow-up",             color:"#D97706"},
  {id:"vencidos",  name:"Vencidos ⛔",            color:"#DC2626"},
];
const nicheIcos = {salao:"💇", barbearia:"💈", estetica:"✨", lojista:"🛍️", academia:"🏋️", restaurante:"🍽️", clinica:"🏥", petshop:"🐾"};
const nicheNames = {salao:"Salão", barbearia:"Barbearia", estetica:"Estética", lojista:"Lojista", academia:"Academia", restaurante:"Restaurante", clinica:"Clínica", petshop:"Pet Shop"};
const SENT_KEYS = [
  {k:"p1",   label:"P1 · Prospecção"},
  {k:"f1",   label:"F1 · Follow-up"},
  {k:"prop", label:"PROP · Proposta"},
  {k:"cont", label:"CONT · Contrato"},
];

// Frameworks de copywriting para prospecção — 4 mais eficazes em vendas B2C/B2B locais
const ABORDAGENS = {
  AIDA:{
    label:"AIDA", desc:"Atenção · Interesse · Desejo · Ação",
    saudacao:"✋ ATENÇÃO — frase impactante que para o cliente na hora\nEx.: Você sabia que 8 em 10 clientes buscam o {negocio} no Google antes de visitar?",
    intro:"💡 INTERESSE — dado ou pergunta relevante que gera curiosidade\nEx.: O {negocio} ainda depende só do boca a boca? Tem como mudar isso rápido.",
    corpo:"❤️ DESEJO — resultados reais, provas sociais e benefícios concretos\nEx.: Criamos sites para negócios em {cidade} que triplicaram as visitas em 30 dias.",
    finalizacao:"🎯 AÇÃO — proposta clara, simples e sem pressão\nEx.: Posso te mostrar como funciona em 5 min. Quando tiver um tempinho?"
  },
  PAS:{
    label:"PAS", desc:"Problema · Agitação · Solução",
    saudacao:"😟 PROBLEMA — identifique uma dor real do cliente\nEx.: Muitos {negocio} perdem clientes todo dia por não aparecer no Google...",
    intro:"🔥 AGITAÇÃO — mostre as consequências de não resolver isso\nEx.: Enquanto isso, a concorrência aparece na frente e fica com esses clientes.",
    corpo:"✅ SOLUÇÃO — apresente como você resolve de forma única e rápida\nEx.: Criamos a presença digital completa do {negocio} em até 48h por {produto1}.",
    finalizacao:"💬 CONVITE — próximo passo leve, sem pressão\nEx.: Quer ver um exemplo de como ficaria para o {negocio}?"
  },
  BAB:{
    label:"BAB", desc:"Before · After · Bridge",
    saudacao:"⏮ BEFORE — descreva a situação atual do cliente\nEx.: Hoje o {negocio} não aparece nas buscas e depende só de indicação.",
    intro:"⏭ AFTER — pinte o cenário ideal após a transformação\nEx.: Imagina o {negocio} aparecendo no topo do Google quando alguém buscar em {cidade}?",
    corpo:"🌉 BRIDGE — como você conecta o antes ao depois\nEx.: Site + Google Maps + redes em 48h — é exatamente o que fazemos por {produto1}.",
    finalizacao:"🚀 PRÓXIMO PASSO — convite leve e direto\nEx.: Me dá 5 minutos e te mostro como ficaria. Topa?"
  },
  FAB:{
    label:"FAB", desc:"Feature · Advantage · Benefit",
    saudacao:"⚙️ FEATURE — apresente o que você oferece de forma clara\nEx.: Criamos sites profissionais para {negocio} integrados ao Google Maps e redes sociais.",
    intro:"📈 ADVANTAGE — o diferencial que te separa da concorrência\nEx.: Tudo pronto em 48h, sem complicação, com suporte contínuo de {meu_nome}.",
    corpo:"🏆 BENEFIT — o que muda concretamente na vida do cliente\nEx.: O {negocio} começa a atrair novos clientes todo mês em {cidade} sem precisar fazer nada.",
    finalizacao:"💬 PROPOSTA — fechamento direto com oferta clara\nEx.: Posso montar uma prévia gratuita para o {negocio}. Quer ver?"
  }
};

/* ================= STORAGE (artifact + local + memória) ================= */
const memStore = {};
async function stGet(key){
  if(window.storage && window.storage.get){
    try{ const r = await window.storage.get(key); if(r && r.value!=null) return r.value; }catch(e){}
  }
  try{ const v = localStorage.getItem(key); if(v!=null) return v; }catch(e){}
  return memStore[key] ?? null;
}
async function stSet(key,val){
  let saved=false;
  try{ localStorage.setItem(key,val); saved=true; }catch(e){}
  memStore[key]=val;
  if(window.storage && window.storage.set){
    try{ await window.storage.set(key,val); saved=true; }catch(e){}
  }
  return saved;
}

/* ================= ESTADO ================= */
let leads = [];
let cfg = { profile:"webdev", deadlines:{aguardando:6, followup:6, interesse:60, vencidos:15}, myVars:{meu_nome:"",empresa:"",produto1:"",produto2:"",meu_bairro:"",meu_endereco:""}, abordagem:"AIDA", bannerMsg:"", propMsg:"" };
let _activeLead = null; // referência ao lead aberto, usada pelo modal de variáveis
let currentLeadId = null;
let currentTab = "first";
let openMsgId = null;
let editingMsgId = null; // qual mensagem personalizada está em modo edição
let editingInfoId = null; // qual mensagem de infos está em modo edição
let spunBodies = {};
let spunSections = {}; // cache por seção (saudacao/intro/corpo/finalizacao) das mensagens personalizadas com blocos
let searchTerm = "";
let nicheFilter = "";
let saveTimer = null;
let savingNow = false;
let lastSyncedLeads = null;   // última versão do banco que conhecemos (string JSON)

function scheduleSave(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveLeadsMerged, 250);
}

// Salva só os leads alterados localmente via REST (PUT por id, DELETE p/ excluídos).
// Leads não tocados pelo usuário preservam a versão do banco (ex.: atualizações do n8n).
async function saveLeadsMerged(){
  saveTimer = null;
  if(savingNow){ scheduleSave(); return; }
  savingNow = true;
  try{
    let baseArr = [];
    try{ baseArr = JSON.parse(lastSyncedLeads || "[]"); }catch(e){}
    const baseById = {};
    baseArr.forEach(l => { baseById[l.id] = JSON.stringify(l); });

    const localById = {};
    leads.forEach(l => { localById[l.id] = l; });

    const toUpsert = leads.filter(l => baseById[l.id] !== JSON.stringify(l));
    const toDelete = baseArr.filter(l => !localById[l.id]).map(l => l.id);
    if(!toUpsert.length && !toDelete.length){ savingNow = false; return; }

    await Promise.all([
      ...toUpsert.map(l =>
        fetch("/api/leads/" + encodeURIComponent(l.id), {
          method: "PUT",
          headers: {"Content-Type":"application/json"},
          body: JSON.stringify(l)
        })
      ),
      ...toDelete.map(id =>
        fetch("/api/leads/" + encodeURIComponent(id), { method: "DELETE" })
      )
    ]);
    lastSyncedLeads = JSON.stringify(leads);
  }catch(e){
    // Mantém lastSyncedLeads intacto para retentar na próxima ação do usuário
  }finally{
    savingNow = false;
  }
}

// True se o usuário está com algum painel/modal aberto ou digitando.
function isUserBusy(){
  if(document.querySelector(".sheet.open")) return true;
  if(document.querySelector(".confirm-wrap.open")) return true;
  if(document.querySelector("#wfOverlay.open, #tplOverlay.open, #fsOverlay.open")) return true;
  const ae = document.activeElement;
  if(ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable)) return true;
  return false;
}

// Re-lê o banco via REST e atualiza o quadro quando há mudanças (ex.: n8n moveu um lead).
// Merge: alterações locais não salvas ainda vencem; demais leads usam versão do servidor.
async function syncLeadsFromCloud(){
  if(saveTimer || savingNow) return;   // há edição local pendente
  if(isUserBusy()) return;             // usuário interagindo
  try{
    const r = await fetch("/api/leads");
    if(!r.ok) return;
    const serverArr = await r.json();
    const serialized = JSON.stringify(serverArr);
    if(serialized === lastSyncedLeads) return; // sem mudanças no servidor

    // Detecta leads que o usuário alterou localmente desde o último sync
    let baseArr = [];
    try{ baseArr = JSON.parse(lastSyncedLeads || "[]"); }catch(e){}
    const baseById = {};
    baseArr.forEach(l => { baseById[l.id] = JSON.stringify(l); });
    const changedLocally = new Set();
    leads.forEach(l => { if(baseById[l.id] !== JSON.stringify(l)) changedLocally.add(l.id); });

    // Merge: servidor vence para leads não tocados; local vence para os editados
    const localById = {};
    leads.forEach(l => { localById[l.id] = l; });
    const merged = [];
    const seen = new Set();
    serverArr.forEach(sl => {
      seen.add(sl.id);
      merged.push(changedLocally.has(sl.id) && localById[sl.id] ? localById[sl.id] : sl);
    });
    leads.forEach(l => { if(!seen.has(l.id)) merged.push(l); }); // novos locais não salvos

    leads = merged;
    lastSyncedLeads = serialized;
    renderBoard();
  }catch(e){}
}
function saveCfg(){ stSet("prospect_cfg", JSON.stringify(cfg)); }
window.enSetProfile = function(id){
  if(!id) return;
  cfg.profile = id;
  saveCfg();
  var s = document.getElementById('cfgProfile');
  if(s) s.value = id;
};

/* ================= HELPERS ================= */
function uid(){ return "L"+Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function formatBRL(n){ return Number(n||0).toLocaleString("pt-BR",{style:"currency",currency:"BRL"}); }
function digits(s){ return String(s||"").replace(/\D/g,""); }
function normPhone(s){
  let d = digits(s);
  if(!d) return "";
  if(d.startsWith("0")) d = d.replace(/^0+/,"");
  if(!d.startsWith("55")) d = "55"+d;
  return d;
}
// Celular válido p/ WhatsApp no BR: 55 + DDD(2) + 9 + 8 dígitos = 13 dígitos.
// Fixos (10 dígitos locais) ou números antigos sem o 9 NÃO abrem o WhatsApp.
function isWhatsApp(d){
  if(!d || !d.startsWith("55")) return false;
  const local = d.slice(2);          // DDD + número
  if(local.length !== 11) return false;
  if(parseInt(local.slice(0,2),10) < 11) return false;
  if(local[2] !== "9") return false; // o "9" obrigatório do celular
  return true;
}
function fmtPhone(d){
  if(!d) return "—";
  const local = d.startsWith("55") ? d.slice(2) : d;
  if(local.length>=10){
    const ddd = local.slice(0,2), rest = local.slice(2);
    const p1 = rest.slice(0, rest.length-4), p2 = rest.slice(-4);
    return `+55 ${ddd} ${p1}-${p2}`;
  }
  return "+"+d;
}
function guessNiche(cat){
  const c = String(cat||"").toLowerCase();
  if(/barbe/.test(c)) return "barbearia";
  if(/est[eé]t|c[ií]lio|sobrancel|manicure|pedicure|massot|spa|depila|micropig|lash/.test(c)) return "estetica";
  if(/sal[aã]o|cabel|beleza|beauty|hair/.test(c)) return "salao";
  if(/acad|gym|fit|cross|treino|pilates|yoga|crossfit/.test(c)) return "academia";
  if(/restaur|lanchon|pizz|hamburguer|burger|bar |padaria|panificad|cafeter/.test(c)) return "restaurante";
  if(/cl[ií]nica|consult[oó]rio|m[eé]dic|odont|fisio|psico|nutri|farmac/.test(c)) return "clinica";
  if(/pet|veterin|animal|banho.*tosa|tosa.*banho/.test(c)) return "petshop";
  return "lojista";
}
function isSocial(url){ return /instagram\.com|facebook\.com|fb\.com/i.test(String(url||"")); }
// "site próprio" = tem URL preenchida que NÃO é Instagram/Facebook.
// Queremos prospectar quem ainda não tem site próprio (sem URL ou só rede social).
function hasOwnSite(url){ const u=String(url||"").trim(); return !!u && !isSocial(u); }
function firstNameFromBiz(name){
  // tenta achar um nome de pessoa no nome do negócio (ex.: "Studio Aline Souza")
  const stop = /^(studio|stúdio|salao|salão|espaço|espaco|barbearia|clinica|clínica|estetica|estética|beleza|hair|nail|beauty|de|da|do|e|by|center|centro|cia|the|la|le)$/i;
  const words = String(name||"").split(/[\s|·\-–]+/).filter(w=>/^[A-ZÀ-Ü][a-zà-ü]{2,}$/.test(w) && !stop.test(w));
  return words[0]||"";
}
function timeAgo(ts){
  const d = new Date(ts);
  return d.toLocaleDateString("pt-BR",{day:"2-digit",month:"short"})+" "+d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});
}

let toastT;
function toast(msg){
  const t=document.getElementById("toast"); t.textContent=msg; t.classList.add("show");
  clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove("show"),1900);
}

/* ================= TEMPLATES DE MENSAGEM ================= */
/* saudações alternáveis pelo botão 🎲 (com e sem nome) */
const GREETINGS = [
  "Oi, {nome}", "Olá, {nome}", "Oi {nome}", "Olá {nome}",  // com nome
  "Oi", "Olá", "Opa", "E aí",                              // sem nome
];
function applyGreeting(body, lead, m){
  // mensagem personalizada com saudação própria (texto ou spintax/IA): não sobrescreve
  if(m && m.custom && m.saudacao) return body;
  const g = lead && lead.greet;
  if(!g) return body;
  // troca só a saudação inicial ("Oi, {nome}" / "Olá, {nome}") pela variação escolhida
  return body.replace(/^(Oi|Olá|Ola),?\s*\{nome\}/, g);
}
function shuffleGreeting(lead){
  let g;
  do { g = GREETINGS[Math.floor(Math.random()*GREETINGS.length)]; }
  while(g===lead.greet);
  lead.greet = g; scheduleSave();
}
function leadVars(lead){
  return { nome:lead.nome||"", negocio:lead.negocio||"", bairro:lead.bairro||"", cidade:lead.city||"" };
}
function renderBodyText(body, lead, m){
  const v = leadVars(lead);
  const mv = cfg.myVars||{};
  return applyGreeting(body, lead, m)
    .replace(/\{nome\}/g, v.nome||"[Nome]")
    .replace(/\{negocio\}/g, v.negocio||"[Estabelecimento]")
    .replace(/\{bairro\}/g, v.bairro||"[Bairro]")
    .replace(/\{cidade\}/g, v.cidade||"[Cidade]")
    .replace(/\{meu_nome\}/g, mv.meu_nome||"[Meu nome]")
    .replace(/\{empresa\}/g, mv.empresa||"[Empresa]")
    .replace(/\{produto1\}/g, mv.produto1||"[Produto 1]")
    .replace(/\{produto2\}/g, mv.produto2||"[Produto 2]")
    .replace(/\{meu_bairro\}/g, mv.meu_bairro||"[Meu bairro]")
    .replace(/\{meu_endereco\}/g, mv.meu_endereco||"[Meu endereço]")
;
}
function renderBodyHtml(body, lead, m){
  const v = leadVars(lead);
  const mv = cfg.myVars||{};
  let h = esc(applyGreeting(body, lead, m));
  const fill = (val,ph)=> val ? `<span class="fl">${esc(val)}</span>` : `<span class="ph">${ph}</span>`;
  h = h.replace(/\{nome\}/g, fill(v.nome,"[Nome]"));
  h = h.replace(/\{negocio\}/g, fill(v.negocio,"[Estabelecimento]"));
  h = h.replace(/\{bairro\}/g, fill(v.bairro,"[Bairro]"));
  h = h.replace(/\{cidade\}/g, fill(v.cidade,"[Cidade]"));
  h = h.replace(/\{meu_nome\}/g, fill(mv.meu_nome,"[Meu nome]"));
  h = h.replace(/\{empresa\}/g, fill(mv.empresa,"[Empresa]"));
  h = h.replace(/\{produto1\}/g, fill(mv.produto1,"[Produto 1]"));
  h = h.replace(/\{produto2\}/g, fill(mv.produto2,"[Produto 2]"));
  h = h.replace(/\{meu_bairro\}/g, fill(mv.meu_bairro,"[Meu bairro]"));
  h = h.replace(/\{meu_endereco\}/g, fill(mv.meu_endereco,"[Meu endereço]"));
  return h;
}
function assembleSections(m){
  return [m.saudacao,m.intro,m.corpo,m.finalizacao]
    .map(s=>(s||"").trim()).filter(Boolean).join("\n\n");
}
// Mensagem personalizada com blocos (saudacao/intro/corpo/finalizacao)? Só as da aba "first" têm isso.
function isSectionedMsg(m){ return !!(m && m.custom && 'saudacao' in m); }
function spinMsgSections(m){
  return {
    saudacao: spin(m.saudacao||""),
    intro: spin(m.intro||""),
    corpo: spin(m.corpo||""),
    finalizacao: spin(m.finalizacao||""),
  };
}
function getSectionsFromWrap(wrap, mid){
  const get=(sec)=>{const el=wrap.querySelector(`.custom-section-ta[data-section="${sec}"][data-mid="${mid}"]`); return el?el.value:"";};
  return {saudacao:get("saudacao"),intro:get("intro"),corpo:get("corpo"),finalizacao:get("finalizacao")};
}
function buildCustomEditor(m, lead){
  const mv = cfg.myVars||{};
  const ab = ABORDAGENS[cfg.abordagem||"AIDA"];
  const saudacao   = m.saudacao   || "";
  const intro      = m.intro      || "";
  const corpo      = m.corpo      || ((!m.saudacao&&!m.intro&&!m.finalizacao)?(m.body||""):"");
  const finalizacao= m.finalizacao|| "";
  const mid = m.id;
  const abBtns = Object.keys(ABORDAGENS).map(k=>
    `<button class="ab-btn${(cfg.abordagem||"AIDA")===k?" active":""}" data-ab="${k}">${k}</button>`
  ).join("");
  const myChip=(key,icon,label)=>`<button class="varbtn" data-var="{${key}}" title="${esc((mv[key]||"")?"Valor: "+mv[key]:"Use ⚙️ para definir")}">${icon} ${label}</button>`;
  const gearSvg=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
  return `
  <div class="custom-edit-wrap">
    <div class="cev-title-row">
      <input class="custom-title-input" type="text" placeholder="Título da mensagem" value="${esc(m.title)}" data-custom-title="${mid}">
      <button class="cev-myvars-btn" data-open-myvars title="Configurar minhas variáveis">${gearSvg}</button>
    </div>
    <details class="cev-group">
      <summary class="cev-group-hd">📋 Variáveis do cliente</summary>
      <div class="var-btns">
        <button class="varbtn" data-var="{nome}">👤 Nome</button>
        <button class="varbtn" data-var="{negocio}">🏪 Negócio</button>
        <button class="varbtn" data-var="{bairro}">📍 Bairro</button>
        <button class="varbtn" data-var="{cidade}">🏙️ Cidade</button>
      </div>
    </details>
    <details class="cev-group">
      <summary class="cev-group-hd">👤 Minhas variáveis</summary>
      <div class="var-btns">
        ${myChip("meu_nome","👤","Meu nome")}
        ${myChip("empresa","🏢","Empresa")}
        ${myChip("produto1","📦","Produto 1")}
        ${myChip("produto2","📦","Produto 2")}
        ${myChip("meu_bairro","📍","Meu bairro")}
        ${myChip("meu_endereco","📌","Endereço")}
      </div>
    </details>
    <div class="cev-approach-row">
      <span class="cev-approach-lbl">Abordagem:</span>
      ${abBtns}
      <span class="cev-approach-desc">${ab.desc}</span>
    </div>
    <div class="cev-blocks-label">✍️ Monte sua mensagem bloco a bloco</div>
    <div class="custom-section">
      <div class="custom-section-hd">Saudação</div>
      <textarea class="custom-section-ta" rows="2" data-section="saudacao" data-mid="${mid}" placeholder="${ab.saudacao}">${esc(saudacao)}</textarea>
      <div class="ai-variation-block" data-ai-block="saudacao" data-mid="${mid}" style="display:none"></div>
    </div>
    <div class="custom-section">
      <div class="custom-section-hd">Introdução</div>
      <textarea class="custom-section-ta" rows="3" data-section="intro" data-mid="${mid}" placeholder="${ab.intro}">${esc(intro)}</textarea>
      <div class="ai-variation-block" data-ai-block="intro" data-mid="${mid}" style="display:none"></div>
    </div>
    <div class="custom-section">
      <div class="custom-section-hd">Corpo</div>
      <textarea class="custom-section-ta" rows="5" data-section="corpo" data-mid="${mid}" placeholder="${ab.corpo}">${esc(corpo)}</textarea>
      <div class="ai-variation-block" data-ai-block="corpo" data-mid="${mid}" style="display:none"></div>
    </div>
    <div class="custom-section">
      <div class="custom-section-hd">Finalização</div>
      <textarea class="custom-section-ta" rows="2" data-section="finalizacao" data-mid="${mid}" placeholder="${ab.finalizacao}">${esc(finalizacao)}</textarea>
      <div class="ai-variation-block" data-ai-block="finalizacao" data-mid="${mid}" style="display:none"></div>
    </div>
    <div class="ai-variation-row">
      <button class="ai-btn" data-ai-generate="${mid}">✨ Gerar variações com IA</button>
    </div>
    <div class="msg-actions" style="margin-top:10px">
      <button class="btn dark" data-save-custom="${mid}">💾 Salvar mensagem</button>
      <button class="btn danger" data-del-custom="${mid}">🗑️ Excluir</button>
    </div>
  </div>`;
}
function buildInfoEditor(m, lead){
  const mv = cfg.myVars||{};
  const mid = m.id;
  const myChip=(key,icon,label)=>`<button class="varbtn" data-var="{${key}}" title="${esc((mv[key]||"")?"Valor: "+mv[key]:"Use ⚙️ para definir")}">${icon} ${label}</button>`;
  const gearSvg=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
  return `
  <div class="info-edit-wrap">
    <div class="cev-title-row">
      <input class="custom-title-input" type="text" placeholder="Título da mensagem" value="${esc(m.title)}" data-info-title="${mid}">
      <button class="cev-myvars-btn" data-open-myvars title="Configurar minhas variáveis">${gearSvg}</button>
    </div>
    <details class="cev-group">
      <summary class="cev-group-hd">📋 Variáveis do cliente</summary>
      <div class="var-btns">
        <button class="varbtn" data-var="{nome}">👤 Nome</button>
        <button class="varbtn" data-var="{negocio}">🏪 Negócio</button>
        <button class="varbtn" data-var="{bairro}">📍 Bairro</button>
        <button class="varbtn" data-var="{cidade}">🏙️ Cidade</button>
      </div>
    </details>
    <details class="cev-group">
      <summary class="cev-group-hd">👤 Minhas variáveis</summary>
      <div class="var-btns">
        ${myChip("meu_nome","👤","Meu nome")}
        ${myChip("empresa","🏢","Empresa")}
        ${myChip("produto1","📦","Produto 1")}
        ${myChip("produto2","📦","Produto 2")}
        ${myChip("meu_bairro","📍","Meu bairro")}
        ${myChip("meu_endereco","📌","Endereço")}
      </div>
    </details>
    <textarea class="info-body-ta" rows="10" data-mid="${mid}" placeholder="Digite o texto da mensagem aqui...">${esc(m.body||"")}</textarea>
    <div class="msg-actions" style="margin-top:10px">
      <button class="btn dark" data-save-info="${mid}">💾 Salvar</button>
      <button class="btn danger" data-del-info="${mid}">🗑️ Excluir</button>
    </div>
  </div>`;
}
function buildSimpleCustomEditor(m, lead, tab){
  const mv = cfg.myVars||{};
  const mid = m.id;
  const myChip=(key,icon,label)=>`<button class="varbtn" data-var="{${key}}" title="${esc((mv[key]||"")?"Valor: "+mv[key]:"Use ⚙️ para definir")}">${icon} ${label}</button>`;
  const gearSvg=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
  const saveAttr = tab==="follow" ? `data-save-follow` : `data-save-reply`;
  const delAttr  = tab==="follow" ? `data-del-follow`  : `data-del-reply`;
  return `
  <div class="info-edit-wrap">
    <div class="cev-title-row">
      <input class="custom-title-input" type="text" placeholder="Título da mensagem" value="${esc(m.title)}" data-info-title="${mid}">
      <button class="cev-myvars-btn" data-open-myvars title="Configurar minhas variáveis">${gearSvg}</button>
    </div>
    <details class="cev-group">
      <summary class="cev-group-hd">📋 Variáveis do cliente</summary>
      <div class="var-btns">
        <button class="varbtn" data-var="{nome}">👤 Nome</button>
        <button class="varbtn" data-var="{negocio}">🏪 Negócio</button>
        <button class="varbtn" data-var="{bairro}">📍 Bairro</button>
        <button class="varbtn" data-var="{cidade}">🏙️ Cidade</button>
      </div>
    </details>
    <details class="cev-group">
      <summary class="cev-group-hd">👤 Minhas variáveis</summary>
      <div class="var-btns">
        ${myChip("meu_nome","👤","Meu nome")}
        ${myChip("empresa","🏢","Empresa")}
        ${myChip("produto1","📦","Produto 1")}
        ${myChip("produto2","📦","Produto 2")}
        ${myChip("meu_bairro","📍","Meu bairro")}
        ${myChip("meu_endereco","📌","Endereço")}
      </div>
    </details>
    <textarea class="info-body-ta" rows="10" data-mid="${mid}" placeholder="Digite o texto da mensagem aqui...">${esc(m.body||"")}</textarea>
    <div class="msg-actions" style="margin-top:10px">
      <button class="btn dark" ${saveAttr}="${mid}">💾 Salvar</button>
      <button class="btn danger" ${delAttr}="${mid}">🗑️ Excluir</button>
    </div>
  </div>`;
}
function openMyVarsModal(onUpdate){
  document.querySelector("#myVarsModal")?.remove();
  const mv = cfg.myVars||{};
  const fields = [
    {key:"meu_nome",    label:"Meu nome",      ph:"Ex.: João Silva"},
    {key:"empresa",     label:"Minha empresa",  ph:"Ex.: Minha Empresa"},
    {key:"produto1",    label:"Produto 1",      ph:"Ex.: Site profissional"},
    {key:"produto2",    label:"Produto 2",      ph:"Ex.: Landing page"},
    {key:"meu_bairro",  label:"Meu bairro",     ph:"Ex.: Centro"},
    {key:"meu_endereco",label:"Meu endereço",   ph:"Ex.: Rua das Flores, 123"}
  ];
  const fieldsHtml = fields.map(f=>`
    <div class="mvm-row">
      <div class="mvm-lbl">${f.label}<span class="mvm-var">{${f.key}}</span></div>
      <input class="mvm-input" type="text" data-myvar="${f.key}" placeholder="${f.ph}" value="${esc(mv[f.key]||"")}">
    </div>`).join("");
  const modal = document.createElement("div");
  modal.id = "myVarsModal";
  modal.innerHTML = `
    <div class="mvm-backdrop"></div>
    <div class="mvm-panel">
      <div class="mvm-hd"><span>⚙️ Minhas variáveis</span><button class="mvm-close">✕</button></div>
      <p class="mvm-hint">Preencha seus dados uma vez — eles entram automaticamente em todas as mensagens.</p>
      <div class="mvm-fields">${fieldsHtml}</div>
      <button class="btn dark mvm-save" style="width:100%;justify-content:center">✅ Salvar e fechar</button>
    </div>`;
  document.body.appendChild(modal);
  modal.querySelectorAll(".mvm-input").forEach(inp=>inp.addEventListener("input",()=>{
    if(!cfg.myVars) cfg.myVars={};
    cfg.myVars[inp.dataset.myvar]=inp.value;
    saveCfg();
    if(onUpdate) onUpdate();
  }));
  const close=()=>modal.remove();
  modal.querySelector(".mvm-close").addEventListener("click",close);
  modal.querySelector(".mvm-backdrop").addEventListener("click",close);
  modal.querySelector(".mvm-save").addEventListener("click",close);
  setTimeout(()=>modal.querySelector(".mvm-input")?.focus(),50);
}
/* ===== Mensagens personalizadas por perfil (store em mensagens.js) ===== */
function curProfile(){ return cfg.profile || "webdev"; }
function customsFor(category){ return cmBucket(curProfile(), category); }
// Achata todas as mensagens de todos os perfis/categorias — usado em lookups por id
// (o histórico de um lead pode referenciar msg criada sob qualquer perfil).
function allCustomMsgs(){
  const out=[];
  Object.values(customMsgs).forEach(p=>{ if(p) CM_CATEGORIES.forEach(c=>{ if(p[c]) out.push(...p[c]); }); });
  return out;
}

function msgsForTab(tab, lead){
  const pm = profileMessages[cfg.profile] || profileMessages.webdev;
  if(tab==="first"){
    return [...pm.first, ...customsFor("first").map(m=>({...m,custom:true}))];
  }
  if(tab==="follow"){
    return [...pm.follow, ...customsFor("follow").map(m=>({...m,custom:true}))];
  }
  if(tab==="reply"){
    return [...pm.reply, ...customsFor("reply").map(m=>({...m,custom:true}))];
  }
  return customsFor("info");
}

/* ================= IMPORTAÇÃO ================= */
function parseCSV(text){
  const rows=[]; let row=[], cur="", q=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(q){
      if(ch==='"'){ if(text[i+1]==='"'){cur+='"';i++;} else q=false; }
      else cur+=ch;
    }else{
      if(ch==='"') q=true;
      else if(ch===','||ch===';'){ row.push(cur); cur=""; }
      else if(ch==='\n'||ch==='\r'){ if(cur!==""||row.length){row.push(cur);rows.push(row);row=[];cur="";} if(ch==='\r'&&text[i+1]==='\n')i++; }
      else cur+=ch;
    }
  }
  if(cur!==""||row.length){row.push(cur);rows.push(row);}
  if(rows.length<2) return [];
  const head = rows[0].map(h=>h.trim().toLowerCase());
  return rows.slice(1).map(r=>{
    const o={}; head.forEach((h,i)=>o[h]=(r[i]||"").trim()); return o;
  });
}
function isInternalFormat(o){
  // detecta lead já no formato interno do app (gerado pelo conversor)
  return o && typeof o === "object" && ("stage" in o) && ("sent" in o) && ("tags" in o);
}
function importData(raw){
  raw = raw.trim();
  if(!raw){ toast("Cole o JSON ou CSV primeiro"); return 0; }
  let arr = null;
  try{
    const j = JSON.parse(raw);
    arr = Array.isArray(j) ? j : (Array.isArray(j.leads)? j.leads : [j]);
  }catch(e){ arr = parseCSV(raw); }
  if(!arr || !arr.length){ toast("Não consegui ler os dados 😕"); return 0; }

  // ── formato interno (gerado pelo conversor da planilha) ──
  if(arr.length && isInternalFormat(arr[0])){
    const existingIds   = new Set(leads.map(l=>l.id));
    const existingPhones= new Set(leads.map(l=>l.phone).filter(Boolean));
    let added=0, skipped=0;
    arr.forEach(o=>{
      if(existingIds.has(o.id)){ skipped++; return; }
      if(o.phone && existingPhones.has(o.phone)){ skipped++; return; }
      // garantir campos obrigatórios que podem estar ausentes em versões antigas
      if(!o.tags)    o.tags    = {contato:false,interesse:false,semzap:!o.phone};
      if(!o.sent)    o.sent    = {};
      if(!o.history) o.history = [];
      if(!o.createdAt) o.createdAt = Date.now();
      if(o.phone) existingPhones.add(o.phone);
      existingIds.add(o.id);
      leads.push(o);
      added++;
    });
    scheduleSave(); renderBoard();
    toast(`${added} lead${added===1?"":"s"} importado${added===1?"":"s"}${skipped?` · ${skipped} ignorado${skipped===1?"":"s"} (duplicado)`:""}`);
    return added;
  }

  // ── formato raw: planilha do Maps / JSON simples / CSV ──
  const existing = new Set(leads.map(l=>l.phone).filter(Boolean));
  let added=0, noWa=0, comSite=0;
  arr.forEach(o=>{
    const get=(...keys)=>{ for(const k of keys){ for(const kk of Object.keys(o)){ if(kk.toLowerCase()===k) return o[kk]; } } return ""; };
    const negocio = String(get("name","nome","negocio","negócio","empresa")||"").trim();
    if(!negocio) return;
    // aceita 'phone', 'telefone', 'fone', 'numero', 'whatsapp'
    const phone = normPhone(get("phone","telefone","fone","numero","número","whatsapp"));
    const email = String(get("email","e-mail","mail")||"").trim().toLowerCase();
    if(phone && existing.has(phone)) return;
    if(phone) existing.add(phone);
    const validWa = isWhatsApp(phone);   // regra do 9
    const categoria = String(get("category","categoria")||"").trim();
    const website   = String(get("website","site","link","url")||"").trim();
    // aceita nicho já mapeado (nicho) ou deriva da categoria
    const nicheRaw = String(get("nicho","niche")||"").toLowerCase();
    const niche = ["salao","barbearia","estetica","lojista","academia","restaurante","clinica","petshop"].includes(nicheRaw)
      ? nicheRaw : guessNiche(categoria);
    // FILTRO DE SITE: só queremos quem AINDA não tem site próprio.
    //  - sem URL         → entra (prospecto)
    //  - Instagram/Face  → entra (não tem site, usa rede social)
    //  - site próprio    → vai pra Vencidos pra ser excluído
    let stage, semzap=false, temsite=false, hist;
    if(hasOwnSite(website)){
      stage = "vencidos"; temsite = true; comSite++;
      hist = [{label:`Já tem site próprio (${website}) → Vencidos`, ts:Date.now()}];
    } else if(validWa){
      // respeita stage/status já mapeado, se houver
      const stageRaw = String(get("stage","status","estagio","estágio")||"").toLowerCase();
      const stageMap = {prospec:"prospec",aguardando:"aguardando",interesse:"interesse",
        followup:"followup","follow-up":"followup",vencidos:"vencidos",ultimo:"followup"};
      stage = stageMap[stageRaw] || "prospec";
      hist = [];
    } else {
      // sem site próprio mas número não é WhatsApp válido
      stage = "vencidos"; semzap = true; noWa++;
      hist = [{label: phone ? "Número sem padrão de WhatsApp (sem o 9) → Vencidos"
                             : "Importado sem telefone → Vencidos", ts:Date.now()}];
    }
    leads.push({
      id:uid(), negocio, categoria,
      nome: String(get("nome","contact","contato")||firstNameFromBiz(negocio)).trim(),
      phone, email,
      city:   String(get("city","cidade")||"").trim(),
      bairro: String(get("county","bairro","neighborhood","regiao","região")||"").trim(),
      website, niche, stage,
      tags:{ contato:false, interesse:false, semzap, temsite },
      sent:{},
      history: hist,
      createdAt:Date.now()
    });
    added++;
  });
  scheduleSave(); renderBoard();
  const extras = [
    comSite?`${comSite} já tem site → Vencidos`:"",
    noWa?`${noWa} sem WhatsApp → Vencidos`:""
  ].filter(Boolean).join(" · ");
  toast(`${added} lead${added===1?"":"s"} importado${added===1?"":"s"}${extras?` · ${extras}`:""}`);
  return added;
}

/* ================= BOARD ================= */
function leadMatches(l){
  if(l.archived) return false;
  if(nicheFilter && l.niche!==nicheFilter) return false;
  if(!searchTerm) return true;
  const t = searchTerm.toLowerCase();
  return [l.negocio,l.nome,l.bairro,l.city,l.categoria,l.phone,l.email].join(" ").toLowerCase().includes(t);
}
function renderBoard(){
  const board=document.getElementById("board");
  board.innerHTML="";
  const visible = leads.filter(leadMatches);
  document.getElementById("statTotal").textContent = visible.length;
  STAGES.forEach(st=>{
    const items = visible.filter(l=>l.stage===st.id);
    const col=document.createElement("section");
    col.className="col";
    const clearBtn = (st.id==="vencidos" && items.length)
      ? `<button class="col-clear" data-clear-vencidos title="Arquivar vencidos" aria-label="Arquivar vencidos">📦</button>` : "";
    col.innerHTML=`
      <div class="col-hd" style="--c:${st.color}">
        <span class="nm">${st.name}</span><span class="ct">${items.length}</span>${clearBtn}
      </div>
      <div class="col-bd"></div>`;
    const clr=col.querySelector("[data-clear-vencidos]");
    if(clr) clr.addEventListener("click",e=>{ e.stopPropagation(); archiveVencidos(); });
    const bd=col.querySelector(".col-bd");
    if(!items.length){
      bd.innerHTML=`<div class="col-empty">${st.id==="prospec"?"Importe leads pelo botão abaixo 👇":"Nenhum card aqui"}</div>`;
    }
    items.sort((a,b)=>b.createdAt-a.createdAt).forEach(l=>bd.appendChild(cardEl(l)));
    board.appendChild(col);
  });
  renderArchivedInfo();
}
function cardEl(l){
  const el=document.createElement("article");
  el.className="card";
  const tags=[];
  if(l.tags.interesse) tags.push(`<span class="tag ok">Interesse no produto ✅</span>`);
  if(l.tags.contato)   tags.push(`<span class="tag blue">Contato Feito 📨</span>`);
  if(l.tags.semzap)    tags.push(`<span class="tag red">Não tem WhatsApp 📵</span>`);
  if(l.tags.temsite)   tags.push(`<span class="tag red">Já tem site 🌐</span>`);
  if(l.tags.vencido)   tags.push(`<span class="tag red">Vencidos ⛔</span>`);
  if(isSocial(l.website)) tags.push(`<span class="tag amber">Rede social 📱</span>`);
  const pills = SENT_KEYS.map(s=>{
    let done=!!l.sent[s.k];
    if(s.k==='cont') done=!!l.contratoGerado;
    return `<span class="sp ${done?"on":""}">${s.k.toUpperCase()}${done?" ✓":""}</span>`;
  }).join("");
  let timerBadge='';
  if(['aguardando','followup','interesse','vencidos'].includes(l.stage)){
    const days=stageDays(l);
    if(days!==null){
      const c=stageTimerColor(l.stage,days)||{text:'#6B7280',bg:'#F3F4F6'};
      timerBadge=`<span class="stage-timer" style="color:${c.text};background:${c.bg}">${days}D</span>`;
    }
  }
  const loc=[l.bairro,l.city].filter(Boolean).join(", ");
  el.innerHTML=`
    ${tags.length?`<div class="tags">${tags.join("")}</div>`:""}
    <div class="nm">${esc(l.negocio)}</div>
    <div class="meta">
      <span>${nicheIcos[l.niche]||"🏷️"} ${nicheNames[l.niche]||""}</span>
      ${loc?`<span class="dot"></span><span>📍 ${esc(loc)}</span>`:""}
    </div>
    <div class="sent-pills">${pills}${timerBadge}</div>`;
  el.addEventListener("click",()=>openLead(l.id));
  return el;
}

/* ================= LEAD SHEET ================= */
function getLead(id){ return leads.find(l=>l.id===id); }

function openLead(id){
  currentLeadId=id; currentTab="first"; openMsgId=null; editingMsgId=null; editingInfoId=null; spunBodies={}; spunSections={};
  const lead=getLead(id);
  // sugere a aba certa pelo estágio
  if(lead.stage==="interesse") currentTab="reply";
  else if(lead.stage==="aguardando"||lead.stage==="followup") currentTab="follow";
  renderLeadSheet();
  openSheet("leadSheet");
}

function renderProcesso(lead){
  const ic = window.enIcon || (()=>'');
  function step(done,label,extra){
    const badge = done
      ? ic('check-circle','width="15" height="15" style="color:#16A34A"')
      : ic('circle','width="15" height="15" style="opacity:.3"');
    return '<div class="proc-step'+(done?' done':'')
      +'"><span class="proc-dot"></span>'
      +'<span class="proc-label">'+label+'</span>'
      +'<span class="proc-badge">'+badge+'</span>'
      +(extra||'')+'</div>';
  }
  return '<div class="blk proc-blk">'
    +'<div class="blk-title">'+ic('check-circle')+' Processo</div>'
    +'<div class="proc-track">'
    +step(!!(lead.sent&&lead.sent.prop),'Proposta enviada')
    +step(!!lead.contratoGerado,'Contrato gerado',lead.contratoGerado?'<button class="btn ghost proc-btn" id="btnVerContrato">'+ic('file-text','width="12" height="12"')+' abrir</button>':'')
    +'</div>'
    +'</div>';
}
function renderLeadSheet(){
  const lead=getLead(currentLeadId); if(!lead) return;
  document.getElementById("lsTitle").textContent=lead.negocio;
  const stg = STAGES.find(s=>s.id===lead.stage);
  document.getElementById("lsSub").textContent=`${lead.categoria||nicheNames[lead.niche]} · ${stg?stg.name:""}`;
  const bd=document.getElementById("lsBody");
  const prevBanner=bd.querySelector("#bannerMsg");
  if(prevBanner) cfg.bannerMsg=prevBanner.value;
  const prevProp=bd.querySelector("#propMsg");
  if(prevProp) cfg.propMsg=prevProp.value;
  const ic = window.enIcon || (()=>'');

  const tabsHtml = `
    <div class="tabs">
      <button class="tab ${currentTab==="first"?"on":""}" data-tab="first">${ic('send','width="13" height="13"')} Prospecção</button>
      <button class="tab ${currentTab==="follow"?"on":""}" data-tab="follow">${ic('timer','width="13" height="13"')} Follow-up</button>
      <button class="tab ${currentTab==="reply"?"on":""}" data-tab="reply">${ic('reply','width="13" height="13"')} Respondeu</button>
      <button class="tab ${currentTab==="info"?"on":""}" data-tab="info">${ic('info','width="13" height="13"')} Infos</button>
    </div>`;

  const msgs = msgsForTab(currentTab, lead);
  const sentMap = {first:"p1"};
  const copyIconSvg = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>`;
  const emailIconSvg = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/></svg>`;
  const zapIconSvg = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.5A9.9 9.9 0 1 0 12.04 2zm5.8 14.1c-.25.7-1.45 1.35-2 1.4-.55.1-1.2.15-1.95-.1-.45-.15-1.05-.35-1.8-.65-3.15-1.35-5.2-4.55-5.35-4.75-.15-.2-1.3-1.7-1.3-3.25s.8-2.3 1.1-2.6c.3-.3.65-.4.85-.4h.6c.2 0 .45-.05.7.55.25.6.85 2.1.95 2.25.1.15.15.35.05.55-.1.2-.15.35-.3.55l-.45.55c-.15.15-.3.3-.15.6.15.3.75 1.25 1.65 2.05 1.15 1 2.1 1.35 2.4 1.5.3.15.5.1.65-.05.2-.2.75-.85.95-1.15.2-.3.4-.25.65-.15.25.1 1.7.8 2 .95.3.15.5.2.55.3.1.15.1.7-.15 1.4z"/></svg>`;
  const msgListHtml = msgs.map((m,i)=>{
    const open = openMsgId===m.id;
    const sentBadge = wasSentMsg(lead,m.id) ? `<span class="badge sent">Enviada ✓</span>` : "";
    const chevSvg = `<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;

    if(currentTab==="info"){
      const isEditing = open && editingInfoId===m.id;
      let bodyContent;
      if(isEditing){
        bodyContent = buildInfoEditor(m, lead);
      } else {
        bodyContent = `
          <button class="btn-edit-custom" data-edit-info="${m.id}">✏️ Editar</button>
          <div class="preview-wrap">
            <div class="preview">${renderBodyHtml(m.body||"",lead)}</div>
            <button class="btn-copy-icon" data-copy="${m.id}" title="Copiar mensagem">${copyIconSvg}</button>
          </div>
          <div class="msg-actions">
            <button class="btn email" data-email="${m.id}" ${lead.email?"":"disabled"}>${emailIconSvg} Enviar E-mail</button>
            <button class="btn zap" data-send="${m.id}" ${lead.phone?"":"disabled"}>${zapIconSvg} Enviar no WhatsApp</button>
          </div>`;
      }
      return `
      <div class="msg-item ${open?"on":""}" id="mi-${m.id}">
        <button class="msg-hd" data-msg="${m.id}">
          <div class="ti"><b>${esc(m.title)}</b></div>
          ${sentBadge}
          ${chevSvg}
        </button>
        <div class="msg-body">${bodyContent}</div>
      </div>`;
    }

    if(isSectionedMsg(m)){
      if(!spunSections[m.id]) spunSections[m.id] = spinMsgSections(m);
      spunBodies[m.id] = assembleSections(spunSections[m.id]);
    } else if(!spunBodies[m.id]){
      spunBodies[m.id] = spin(m.body);
    }
    let badge="";
    if(m.custom) badge=`<span class="badge all">Personalizada</span>`;
    const isEditing = m.custom && open && editingMsgId===m.id;
    let bodyContent;
    if(isEditing){
      bodyContent = currentTab==="first" ? buildCustomEditor(m, lead) : buildSimpleCustomEditor(m, lead, currentTab);
    } else {
      const editBtn = m.custom
        ? (currentTab==="first"
            ? `<button class="btn-edit-custom" data-edit-custom="${m.id}">✏️ Editar</button>`
            : currentTab==="follow"
              ? `<button class="btn-edit-custom" data-edit-follow="${m.id}">✏️ Editar</button>`
              : `<button class="btn-edit-custom" data-edit-reply-custom="${m.id}">✏️ Editar</button>`)
        : "";
      bodyContent = `
        ${editBtn}
        <div class="prev-bar">
          <span class="pb-l">Prévia</span>
          <div style="display:flex;gap:5px">
            <button class="greet-btn" data-greet="${m.id}" title="Variar a saudação: Oi/Olá, com ou sem nome">🎲 Saudação</button>
            <button class="spin-btn" data-spin="${m.id}" title="Gerar variação aleatória do texto">🔀 Variar</button>
          </div>
        </div>
        <div class="preview-wrap">
          <div class="preview">${renderBodyHtml(spunBodies[m.id],lead,m)}</div>
          <button class="btn-copy-icon" data-copy="${m.id}" title="Copiar mensagem">${copyIconSvg}</button>
        </div>
        <div class="msg-actions">
          <button class="btn email" data-email="${m.id}" ${lead.email?"":"disabled"}>${emailIconSvg} Enviar E-mail</button>
          <button class="btn zap" data-send="${m.id}" ${lead.phone?"":"disabled"}>${zapIconSvg} Enviar no WhatsApp</button>
        </div>`;
    }
    return `
    <div class="msg-item ${open?"on":""}" id="mi-${m.id}">
      <button class="msg-hd" data-msg="${m.id}">
        <div class="ti"><b>${esc(m.title)}</b><span>${esc(m.angle||"")}</span></div>
        ${sentBadge}${badge}
        ${chevSvg}
      </button>
      <div class="msg-body">${bodyContent}</div>
    </div>`;
  }).join("");

  const moveOptions = STAGES.map(s=>`<option value="${s.id}" ${lead.stage===s.id?"selected":""}>${s.name}</option>`).join("");
  const histHtml = (lead.history||[]).slice().reverse().map(h=>
    `<li><span class="when">${timeAgo(h.ts)}</span><span>${esc(h.label)}</span></li>`).join("");

  bd.innerHTML = `
    <div class="blk">
      <div class="blk-title">${ic('phone')} Contato</div>
      <div class="contact-row">
        <span><b style="color:var(--chumbo)">${fmtPhone(lead.phone)}</b></span>
        ${lead.email?`<a href="mailto:${esc(lead.email)}">${ic('mail','width="12" height="12"')} ${esc(lead.email)}</a>`:`<span class="muted-tag">sem e-mail</span>`}
        ${lead.website?`<a href="${esc(lead.website)}" target="_blank" rel="noopener">${ic('external-link','width="12" height="12"')} abrir link</a>`:`<span class="muted-tag">sem site/rede</span>`}
      </div>
    </div>
    <div class="blk">
      <div class="blk-title">${ic('file-pen-line')} Personalizar mensagem</div>
      <div class="f-grid">
        <div class="f"><label>Nome do contato</label><input id="fNome" value="${esc(lead.nome)}" placeholder="Ex.: Mariana"></div>
        <div class="f"><label>Bairro</label><input id="fBairro" value="${esc(lead.bairro)}" placeholder="Ex.: Penha"></div>
        <div class="f full"><label>Nome do negócio</label><input id="fNegocio" value="${esc(lead.negocio)}"></div>
        <div class="f full"><label>E-mail do lead</label><input id="fEmail" type="email" value="${esc(lead.email||'')}" placeholder="Ex.: contato@negocio.com"></div>
        <div class="f full"><label>WhatsApp / Telefone</label><input id="fPhone" type="tel" inputmode="numeric" value="${esc(lead.phone||'')}" placeholder="(11) 98765-4321"></div>
      </div>
    </div>
    <div class="blk">
      <div class="blk-title">${ic('message-square')} Mensagens</div>
      ${tabsHtml}
      ${msgListHtml || `<div class="col-empty">Nenhuma mensagem nesta aba</div>`}
      ${currentTab==="first"&&customsFor("first").length<3?`<button class="btn-add-msg" id="btnAddCustomMsg"><span class="bam-icon">+</span> Nova mensagem personalizada</button>`:""}
      ${currentTab==="follow"&&customsFor("follow").length<3?`<button class="btn-add-msg" id="btnAddFollowMsg"><span class="bam-icon">+</span> Nova mensagem personalizada</button>`:""}
      ${currentTab==="reply"&&customsFor("reply").length<3?`<button class="btn-add-msg" id="btnAddReplyMsg"><span class="bam-icon">+</span> Nova mensagem personalizada</button>`:""}
      ${currentTab==="info"&&customsFor("info").length<15?`<button class="btn-add-msg" id="btnAddInfoMsg"><span class="bam-icon">+</span> Nova mensagem de informação</button>`:""}
    </div>
    <div class="blk">
      <div class="blk-title">${ic('image')} Banner</div>
      <div class="f"><label>Mensagem que vai junto</label>
        <textarea class="send-msg" id="bannerMsg" rows="2" placeholder="Mensagem enviada com o banner…">${esc(cfg.bannerMsg||defaultBannerMsg())}</textarea>
      </div>
      <button class="btn zap" id="btnBanner" ${lead.phone?"":"disabled"} style="width:100%">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.5A9.9 9.9 0 1 0 12.04 2zm5.8 14.1c-.25.7-1.45 1.35-2 1.4-.55.1-1.2.15-1.95-.1-.45-.15-1.05-.35-1.8-.65-3.15-1.35-5.2-4.55-5.35-4.75-.15-.2-1.3-1.7-1.3-3.25s.8-2.3 1.1-2.6c.3-.3.65-.4.85-.4h.6c.2 0 .45-.05.7.55.25.6.85 2.1.95 2.25.1.15.15.35.05.55-.1.2-.15.35-.3.55l-.45.55c-.15.15-.3.3-.15.6.15.3.75 1.25 1.65 2.05 1.15 1 2.1 1.35 2.4 1.5.3.15.5.1.65-.05.2-.2.75-.85.95-1.15.2-.3.4-.25.65-.15.25.1 1.7.8 2 .95.3.15.5.2.55.3.1.15.1.7-.15 1.4z"/></svg>
        Enviar banner no WhatsApp
      </button>
      <div class="note">${bannerImg?`Banner carregado: <b>${esc(bannerImg.name)}</b>`:"Nenhum banner carregado — suba seu banner nas Configurações."}</div>
    </div>
    <div class="blk">
      <div class="blk-title">${ic('file-text')} Proposta comercial</div>
      ${lead.sent.prop?`<div class="note" style="margin:0 0 10px;color:var(--ok)">${ic('check','width="13" height="13"')} Proposta enviada em ${timeAgo(lead.sent.prop)}</div>`:""}
      <div class="f"><label>Mensagem que vai junto</label>
        <textarea class="send-msg" id="propMsg" rows="3" placeholder="Mensagem enviada com o PDF…">${esc(cfg.propMsg||defaultPropMsg())}</textarea>
      </div>
      <button class="btn zap" id="btnProposta" ${lead.phone?"":"disabled"} style="width:100%">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.5A9.9 9.9 0 1 0 12.04 2zm5.8 14.1c-.25.7-1.45 1.35-2 1.4-.55.1-1.2.15-1.95-.1-.45-.15-1.05-.35-1.8-.65-3.15-1.35-5.2-4.55-5.35-4.75-.15-.2-1.3-1.7-1.3-3.25s.8-2.3 1.1-2.6c.3-.3.65-.4.85-.4h.6c.2 0 .45-.05.7.55.25.6.85 2.1.95 2.25.1.15.15.35.05.55-.1.2-.15.35-.3.55l-.45.55c-.15.15-.3.3-.15.6.15.3.75 1.25 1.65 2.05 1.15 1 2.1 1.35 2.4 1.5.3.15.5.1.65-.05.2-.2.75-.85.95-1.15.2-.3.4-.25.65-.15.25.1 1.7.8 2 .95.3.15.5.2.55.3.1.15.1.7-.15 1.4z"/></svg>
        Enviar proposta (PDF) no WhatsApp
      </button>
      <div class="note">${propostaPDF?`PDF carregado: <b>${esc(propostaPDF.name)}</b>`:"Nenhum PDF carregado — suba sua proposta nas Configurações."}</div>
    </div>
    <div class="blk">
      <div class="blk-title">${ic('mail')} E-mail</div>
      ${lead.sent.email?`<div class="note" style="margin:0 0 10px;color:var(--ok)">${ic('check','width="13" height="13"')} E-mail enviado em ${timeAgo(lead.sent.email)}</div>`:""}
      <button class="btn ghost" id="btnEmail" ${lead.email?"":"disabled"} style="width:100%">${ic('send','width="15" height="15"')} Enviar e-mail</button>
      <div class="note" id="noteEmail">${lead.email?`Para: <b>${esc(lead.email)}</b>`:"Sem e-mail — preencha o campo E-mail acima"}</div>
    </div>
    <div class="blk">
      ${renderProcesso(lead)}
    <div class="blk">
      <div class="blk-title">${ic('layers')} Projeto</div>
      <div class="act-grid">
        <button class="btn ghost" id="btnContrato">${ic('file-text','width="14" height="14"')} Gerar contrato</button>
      </div>
    </div>
    <div class="blk">
      <div class="blk-title">${ic('layout-grid')} Card</div>
      <div class="f"><label>Mover para a coluna</label>
        <select id="fStage">${moveOptions}</select>
      </div>
      <div style="height:10px"></div>
      <div class="act-grid">
        <button class="btn ghost" id="btnToggleInteresse">${lead.tags.interesse?ic('check-circle','width="14" height="14"')+" Interesse marcado":"Marcar interesse"}</button>
        <button class="btn ghost" id="btnSemZap">${lead.tags.semzap?"Sem WhatsApp":"Não tem WhatsApp"}</button>
        ${lead.archived?`<button class="btn danger full" id="btnDeleteLead">${ic('trash-2','width="14" height="14"')} Excluir permanentemente</button>`:`<button class="btn ghost full" id="btnArchiveLead">${ic('archive','width="14" height="14"')} Arquivar</button>`}
      </div>
    </div>
    ${histHtml?`<div class="blk"><div class="blk-title">${ic('clock')} Histórico</div><ul class="hist">${histHtml}</ul></div>`:""}
  `;

  bindLeadSheet(lead);
}
function wasSentMsg(lead,msgId){
  return (lead.history||[]).some(h=>h.msgId===msgId);
}
function bindLeadSheet(lead){
  const bd=document.getElementById("lsBody");
  // campos
  const sync=(id,key)=>{ const el=bd.querySelector(id); el&&el.addEventListener("input",()=>{ lead[key]=el.value; scheduleSave(); refreshPreviews(lead); }); };
  sync("#fNome","nome"); sync("#fNegocio","negocio"); sync("#fBairro","bairro"); sync("#fEmail","email");
  const syncMsg=(id,cfgKey)=>{ const el=bd.querySelector(id); el&&el.addEventListener("input",()=>{ cfg[cfgKey]=el.value; saveCfg(); }); };
  syncMsg("#bannerMsg","bannerMsg"); syncMsg("#propMsg","propMsg");
  const emailFld=bd.querySelector('#fEmail');
  if(emailFld) emailFld.addEventListener('input',()=>{
    const v=emailFld.value.trim();
    const btnE=bd.querySelector('#btnEmail'); if(btnE) btnE.disabled=!v;
    const noteE=bd.querySelector('#noteEmail'); if(noteE) noteE.innerHTML=v?`Para: <b>${esc(v)}</b>`:'⚠️ Sem e-mail — preencha o campo E-mail acima';
  });
  const btnEmail=bd.querySelector('#btnEmail');
  if(btnEmail) btnEmail.addEventListener('click',()=>{
    if(!lead.email){ toast('Sem e-mail cadastrado'); return; }
    const subject=encodeURIComponent(`Olá, ${lead.negocio||lead.nome}!`);
    const body=encodeURIComponent(`Olá${lead.nome?' '+lead.nome:''}!\n\nEntramos em contato para apresentar nossos serviços.\n\nQualquer dúvida estamos à disposição.`);
    window.open(`mailto:${lead.email}?subject=${subject}&body=${body}`,'_self');
    lead.sent=lead.sent||{}; lead.sent.email=Date.now();
    scheduleSave(); toast('E-mail aberto ✓');
  });
  const phoneFld=bd.querySelector('#fPhone');
  if(phoneFld) phoneFld.addEventListener('input',()=>{
    const d=phoneFld.value.replace(/\D/g,'');
    lead.phone=(d.startsWith('55')&&d.length>=12)?d:(d.length>=10?'55'+d:d);
    scheduleSave(); refreshPreviews(lead);
    const wa=!!(lead.phone&&lead.phone.length>=12);
    bd.querySelector('#btnBanner')&&(bd.querySelector('#btnBanner').disabled=!wa);
    bd.querySelector('#btnProposta')&&(bd.querySelector('#btnProposta').disabled=!wa);
    bd.querySelectorAll('.btn.zap[data-send]').forEach(b=>b.disabled=!wa);
  });
  // variar saudação (🎲)
  bd.querySelectorAll("[data-greet]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const id=b.dataset.greet;
    const m=id?findMsg(id,lead):null;
    if(isSectionedMsg(m)){
      // mensagem com blocos: reembaralha só a saudação, sem tocar em intro/corpo/finalização
      if(!spunSections[id]) spunSections[id]=spinMsgSections(m);
      spunSections[id].saudacao=spin(m.saudacao||"");
      spunBodies[id]=assembleSections(spunSections[id]);
      const item=document.getElementById("mi-"+id);
      if(item){ const pv=item.querySelector(".preview"); if(pv) pv.innerHTML=renderBodyHtml(spunBodies[id],lead,m); }
    } else {
      shuffleGreeting(lead); renderLeadSheet();
    }
    toast("Saudação trocada 🎲");
  }));
  // tabs
  bd.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{
    currentTab=b.dataset.tab; openMsgId=null; editingMsgId=null; editingInfoId=null; renderLeadSheet();
  }));
  // accordion
  bd.querySelectorAll("[data-msg]").forEach(b=>b.addEventListener("click",()=>{
    const id=b.dataset.msg;
    if(openMsgId===id){ openMsgId=null; editingMsgId=null; editingInfoId=null; }
    else{ openMsgId=id; editingInfoId=null; }
    renderLeadSheet();
  }));
  // editar mensagem personalizada
  bd.querySelectorAll("[data-edit-custom]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    editingMsgId=b.dataset.editCustom;
    openMsgId=b.dataset.editCustom;
    renderLeadSheet();
  }));
  // variar texto (🔀 spintax)
  bd.querySelectorAll("[data-spin]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const id=b.dataset.spin;
    const m=findMsg(id,lead); if(!m) return;
    if(isSectionedMsg(m)){
      spunSections[id]=spinMsgSections(m);
      spunBodies[id]=assembleSections(spunSections[id]);
    } else {
      spunBodies[id]=spin(m.body);
    }
    const item=document.getElementById("mi-"+id);
    if(item){ const pv=item.querySelector(".preview"); if(pv) pv.innerHTML=renderBodyHtml(spunBodies[id],lead,m); }
    toast("🔀 Texto variado");
  }));
  // copiar
  bd.querySelectorAll("[data-copy]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const m=findMsg(b.dataset.copy,lead);
    copyText(renderBodyText(spunBodies[m.id]||m.body,lead,m));
    markSent(lead,m,"copiada");
  }));
  // enviar whatsapp
  bd.querySelectorAll("[data-send]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const m=findMsg(b.dataset.send,lead);
    sendWhatsApp(lead,m);
  }));
  // enviar email
  bd.querySelectorAll("[data-email]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const m=findMsg(b.dataset.email,lead);
    sendEmail(lead,m);
  }));
  _activeLead = lead;
  // variáveis no cursor (rastreia último textarea ativo em qualquer editor)
  let lastCustomTA = null;
  bd.querySelectorAll(".custom-section-ta, .info-body-ta").forEach(ta=>ta.addEventListener("focus",()=>{ lastCustomTA=ta; }));
  bd.querySelectorAll(".varbtn").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const ta = lastCustomTA;
    if(!ta) return;
    const s=ta.selectionStart, en=ta.selectionEnd;
    ta.value=ta.value.slice(0,s)+b.dataset.var+ta.value.slice(en);
    ta.selectionStart=ta.selectionEnd=s+b.dataset.var.length;
    ta.focus();
    ta.dispatchEvent(new Event("input"));
  }));
  // abrir modal de minhas variáveis
  bd.querySelectorAll("[data-open-myvars]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    openMyVarsModal(()=>{
      // atualiza live-preview e prévia do card enquanto edita no modal
      bd.querySelectorAll(".custom-section-ta").forEach(ta=>{
        const mid=ta.dataset.mid;
        const wrap=ta.closest(".custom-edit-wrap"); if(!wrap) return;
        const sections=getSectionsFromWrap(wrap,mid);
        const fakeM={custom:true,saudacao:sections.saudacao};
        const lp=wrap.querySelector("#clp-"+mid);
        if(lp) lp.innerHTML=renderBodyHtml(assembleSections(sections),lead,fakeM);
        spunBodies[mid]=spin(assembleSections(sections));
        const item=document.getElementById("mi-"+mid);
        if(item){ const pv=item.querySelector(".preview"); if(pv) pv.innerHTML=renderBodyHtml(spunBodies[mid],lead,fakeM); }
      });
      refreshPreviews(lead);
    });
  }));
  // botões de abordagem
  bd.querySelectorAll(".ab-btn").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    cfg.abordagem=b.dataset.ab; saveCfg();
    bd.querySelectorAll(".ab-btn").forEach(btn=>btn.classList.toggle("active",btn.dataset.ab===cfg.abordagem));
    const ab=ABORDAGENS[cfg.abordagem];
    const descEl=bd.querySelector(".cev-approach-desc"); if(descEl) descEl.textContent=ab.desc;
    const mid=b.closest(".custom-edit-wrap")?.querySelector(".custom-section-ta")?.dataset.mid;
    if(!mid) return;
    ["saudacao","intro","corpo","finalizacao"].forEach(sec=>{
      const ta=bd.querySelector(`.custom-section-ta[data-section="${sec}"][data-mid="${mid}"]`);
      if(ta) ta.placeholder=ab[sec];
    });
  }));
  // mensagem personalizada: live-preview ao digitar nos blocos
  bd.querySelectorAll(".custom-section-ta").forEach(ta=>ta.addEventListener("input",()=>{
    const mid=ta.dataset.mid;
    const wrap=ta.closest(".custom-edit-wrap"); if(!wrap) return;
    const sections=getSectionsFromWrap(wrap,mid);
    const fakeM={custom:true,saudacao:sections.saudacao};
    const lp=wrap.querySelector("#clp-"+mid);
    if(lp) lp.innerHTML=renderBodyHtml(assembleSections(sections),lead,fakeM);
    spunBodies[mid]=spin(assembleSections(sections));
    const item=document.getElementById("mi-"+mid);
    if(item){ const pv=item.querySelector(".preview"); if(pv) pv.innerHTML=renderBodyHtml(spunBodies[mid],lead,fakeM); }
  }));
  // mensagem personalizada: salvar
  bd.querySelectorAll("[data-save-custom]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const id=b.dataset.saveCustom;
    const titleEl=bd.querySelector(".custom-title-input[data-custom-title='"+id+"']");
    const title=titleEl?titleEl.value.trim()||"Mensagem personalizada":"Mensagem personalizada";
    const wrap=bd.querySelector(".custom-edit-wrap");
    const sections=wrap?getSectionsFromWrap(wrap,id):{};
    function buildSpintax(sec,original){
      if(!wrap||!original) return original;
      const v2=wrap.querySelector(`.ai-variation-ta[data-ai-section="${sec}"][data-mid="${id}"][data-ai-var="2"]`)?.value.trim()||"";
      const v3=wrap.querySelector(`.ai-variation-ta[data-ai-section="${sec}"][data-mid="${id}"][data-ai-var="3"]`)?.value.trim()||"";
      const parts=[original,v2,v3].filter(Boolean);
      return parts.length>1?"{"+parts.join("|")+"}":original;
    }
    const finalSections={
      saudacao:buildSpintax("saudacao",sections.saudacao||""),
      intro:buildSpintax("intro",sections.intro||""),
      corpo:buildSpintax("corpo",sections.corpo||""),
      finalizacao:buildSpintax("finalizacao",sections.finalizacao||""),
    };
    const body=assembleSections(finalSections);
    const entry={id,title,body,saudacao:finalSections.saudacao,intro:finalSections.intro,corpo:finalSections.corpo,finalizacao:finalSections.finalizacao};
    saveCustomMsg(curProfile(),"first",entry); delete spunSections[id]; spunBodies[id]=spin(body); editingMsgId=null; renderLeadSheet();
    toast("✅ Mensagem salva");
  }));
  // mensagem personalizada: excluir
  bd.querySelectorAll("[data-del-custom]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const id=b.dataset.delCustom;
    deleteCustomMsg(curProfile(),"first",id);
    delete spunBodies[id]; delete spunSections[id]; openMsgId=null; editingMsgId=null; renderLeadSheet();
    toast("Mensagem excluída");
  }));
  // nova mensagem personalizada
  const bac=bd.querySelector("#btnAddCustomMsg");
  bac&&bac.addEventListener("click",()=>{
    if(customsFor("first").length>=3){ toast("Máximo de 3 mensagens personalizadas por perfil"); return; }
    const id="cx"+Date.now();
    saveCustomMsg(curProfile(),"first",{id,title:"Nova mensagem",body:"",saudacao:"",intro:"",corpo:"",finalizacao:""});
    openMsgId=id; editingMsgId=id; renderLeadSheet();
  });
  // infos: editar
  bd.querySelectorAll("[data-edit-info]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    editingInfoId=b.dataset.editInfo; openMsgId=b.dataset.editInfo; renderLeadSheet();
  }));
  // infos: salvar
  bd.querySelectorAll("[data-save-info]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const id=b.dataset.saveInfo;
    const titleEl=bd.querySelector(".custom-title-input[data-info-title='"+id+"']");
    const title=titleEl?titleEl.value.trim()||"Mensagem de informação":"Mensagem de informação";
    const ta=bd.querySelector(".info-body-ta[data-mid='"+id+"']");
    const body=ta?ta.value:"";
    saveCustomMsg(curProfile(),"info",{id,title,body}); editingInfoId=null; renderLeadSheet();
    toast("✅ Mensagem salva");
  }));
  // infos: excluir
  bd.querySelectorAll("[data-del-info]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const id=b.dataset.delInfo;
    deleteCustomMsg(curProfile(),"info",id);
    openMsgId=null; editingInfoId=null; renderLeadSheet();
    toast("Mensagem excluída");
  }));
  // infos: nova mensagem
  const bai=bd.querySelector("#btnAddInfoMsg");
  bai&&bai.addEventListener("click",()=>{
    if(customsFor("info").length>=15){ toast("Máximo de 15 mensagens de informação"); return; }
    const id="inf"+Date.now();
    saveCustomMsg(curProfile(),"info",{id,title:"Nova mensagem de informação",body:""});
    openMsgId=id; editingInfoId=id; renderLeadSheet();
  });
  // follow custom: editar
  bd.querySelectorAll("[data-edit-follow]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    editingMsgId=b.dataset.editFollow; openMsgId=b.dataset.editFollow; renderLeadSheet();
  }));
  // follow custom: salvar
  bd.querySelectorAll("[data-save-follow]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const id=b.dataset.saveFollow;
    const titleEl=bd.querySelector(".custom-title-input[data-info-title='"+id+"']");
    const title=titleEl?titleEl.value.trim()||"Mensagem personalizada":"Mensagem personalizada";
    const ta=bd.querySelector(".info-body-ta[data-mid='"+id+"']");
    const body=ta?ta.value:"";
    saveCustomMsg(curProfile(),"follow",{id,title,body}); spunBodies[id]=spin(body); editingMsgId=null; renderLeadSheet();
    toast("✅ Mensagem salva");
  }));
  // follow custom: excluir
  bd.querySelectorAll("[data-del-follow]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const id=b.dataset.delFollow;
    deleteCustomMsg(curProfile(),"follow",id);
    delete spunBodies[id]; openMsgId=null; editingMsgId=null; renderLeadSheet();
    toast("Mensagem excluída");
  }));
  // follow: nova mensagem
  const baf=bd.querySelector("#btnAddFollowMsg");
  baf&&baf.addEventListener("click",()=>{
    if(customsFor("follow").length>=3){ toast("Máximo de 3 mensagens personalizadas"); return; }
    const id="cf"+Date.now();
    saveCustomMsg(curProfile(),"follow",{id,title:"Nova mensagem",body:""});
    openMsgId=id; editingMsgId=id; renderLeadSheet();
  });
  // reply custom: editar
  bd.querySelectorAll("[data-edit-reply-custom]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    editingMsgId=b.dataset.editReplyCustom; openMsgId=b.dataset.editReplyCustom; renderLeadSheet();
  }));
  // reply custom: salvar
  bd.querySelectorAll("[data-save-reply]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const id=b.dataset.saveReply;
    const titleEl=bd.querySelector(".custom-title-input[data-info-title='"+id+"']");
    const title=titleEl?titleEl.value.trim()||"Mensagem personalizada":"Mensagem personalizada";
    const ta=bd.querySelector(".info-body-ta[data-mid='"+id+"']");
    const body=ta?ta.value:"";
    saveCustomMsg(curProfile(),"reply",{id,title,body}); spunBodies[id]=spin(body); editingMsgId=null; renderLeadSheet();
    toast("✅ Mensagem salva");
  }));
  // reply custom: excluir
  bd.querySelectorAll("[data-del-reply]").forEach(b=>b.addEventListener("click",e=>{
    e.stopPropagation();
    const id=b.dataset.delReply;
    deleteCustomMsg(curProfile(),"reply",id);
    delete spunBodies[id]; openMsgId=null; editingMsgId=null; renderLeadSheet();
    toast("Mensagem excluída");
  }));
  // reply: nova mensagem
  const bar=bd.querySelector("#btnAddReplyMsg");
  bar&&bar.addEventListener("click",()=>{
    if(customsFor("reply").length>=3){ toast("Máximo de 3 mensagens personalizadas"); return; }
    const id="cr"+Date.now();
    saveCustomMsg(curProfile(),"reply",{id,title:"Nova mensagem",body:""});
    openMsgId=id; editingMsgId=id; renderLeadSheet();
  });
  // mover
  const sel=bd.querySelector("#fStage");
  sel&&sel.addEventListener("change",()=>{
    moveLead(lead, sel.value, true);
  });
  // interesse
  const bti=bd.querySelector("#btnToggleInteresse");
  bti&&bti.addEventListener("click",()=>{
    lead.tags.interesse=!lead.tags.interesse;
    if(lead.tags.interesse){
      lead.history.push({label:"Marcado: Interesse no produto ✅",ts:Date.now()});
      moveLead(lead,"interesse",false);
    }
    scheduleSave(); renderLeadSheet(); renderBoard();
  });
  // sem whatsapp
  const bsz=bd.querySelector("#btnSemZap");
  bsz&&bsz.addEventListener("click",()=>{
    lead.tags.semzap=!lead.tags.semzap;
    if(lead.tags.semzap){
      lead.history.push({label:"Marcado: Não tem WhatsApp 📵",ts:Date.now()});
      moveLead(lead,"vencidos",false);
    }
    scheduleSave(); renderLeadSheet(); renderBoard();
  });
  // proposta em PDF
  const bb=bd.querySelector("#btnBanner");
  bb&&bb.addEventListener("click",()=>sendBanner(lead));
  const bp=bd.querySelector("#btnProposta");
  bp&&bp.addEventListener("click",()=>sendProposta(lead));
  const bct=bd.querySelector("#btnContrato");
  bct&&bct.addEventListener("click",()=>{
    lead.contratoGerado = true;
    lead.history.push({label:"Contrato gerado 📄", ts:Date.now()});
    scheduleSave(); renderBoard();
    closeSheets(); window.ctPrefillFromLead(lead.id); showModule("ct");
  });
  (function(){
    var vc=bd.querySelector("#btnVerContrato");
    if(vc) vc.addEventListener("click",function(){
      lead.contratoGerado = true; scheduleSave(); renderBoard();
      closeSheets(); window.ctPrefillFromLead(lead.id); showModule("ct");
    });
  })();
  (function(){
    var ab=bd.querySelector("#btnArchiveLead");
    if(ab) ab.addEventListener("click",async function(){
      var ok=await askConfirm({icon:"📦",title:"Arquivar lead?",
        message:'Arquivar "'+lead.negocio+'"? O lead ficará oculto do quadro.',
        confirmLabel:"Arquivar"});
      if(!ok) return;
      lead.archived=true; scheduleSave(); closeSheets(); renderBoard(); toast("Lead arquivado 📦");
    });
  })();
  var _db_=bd.querySelector("#btnDeleteLead"); _db_&&_db_.addEventListener("click",async ()=>{
    const ok=await askConfirm({
      icon:"🗑️",
      title:"Excluir lead?",
      message:`Excluir "${lead.negocio}"? Essa ação não tem volta.`,
      confirmLabel:"Excluir", danger:true
    });
    if(!ok) return;
    leads=leads.filter(l=>l.id!==lead.id);
    scheduleSave(); closeSheets(); renderBoard(); toast("Lead excluído ✓");
  });
  // IA: gerar variações spintax para os 3 blocos de uma vez
  bd.querySelectorAll("[data-ai-generate]").forEach(btn=>{
    btn.addEventListener("click",async e=>{
      e.stopPropagation();
      const mid=btn.dataset.aiGenerate;
      const wrap=btn.closest(".custom-edit-wrap");
      if(!wrap) return;
      const getTA=sec=>wrap.querySelector(`.custom-section-ta[data-section="${sec}"][data-mid="${mid}"]`);
      const saudacao=getTA("saudacao")?.value.trim()||"";
      const intro=getTA("intro")?.value.trim()||"";
      const corpo=getTA("corpo")?.value.trim()||"";
      const finalizacao=getTA("finalizacao")?.value.trim()||"";
      if(!saudacao&&!intro&&!corpo&&!finalizacao){toast("Preencha ao menos um bloco antes de gerar variações");return;}
      btn.disabled=true;
      btn.textContent="⏳ Gerando variações...";
      try{
        const r=await fetch("/api/ai/spintax-variations",{
          method:"POST",
          headers:{"Content-Type":"application/json"},
          credentials:"same-origin",
          body:JSON.stringify({saudacao,intro,corpo,finalizacao}),
        });
        if(r.status===429){toast("⏳ Muitas solicitações. Aguarde um minuto.");return;}
        if(!r.ok){const err=await r.json().catch(()=>({}));toast("Erro: "+(err.error||r.status));return;}
        const data=await r.json();
        ["saudacao","intro","corpo","finalizacao"].forEach(sec=>{
          const block=wrap.querySelector(`.ai-variation-block[data-ai-block="${sec}"][data-mid="${mid}"]`);
          if(!block) return;
          const vars=data[sec]||[];
          if(!vars.length){block.style.display="none";block.innerHTML="";return;}
          block.innerHTML=vars.map((v,i)=>
            `<div class="ai-variation-card">
               <div class="ai-variation-label">Variação ${i+2}</div>
               <textarea class="ai-variation-ta" rows="3"
                 data-ai-section="${sec}" data-mid="${mid}" data-ai-var="${i+2}"
               >${esc(v)}</textarea>
             </div>`
          ).join("");
          block.style.display="block";
        });
        toast("✨ Variações geradas! Edite e salve.");
      }catch(err){
        toast("Falha de conexão ao gerar variações");
        console.error("AI generate error:",err);
      }finally{
        btn.disabled=false;
        btn.textContent="✨ Gerar variações com IA";
      }
    });
  });
}
function refreshPreviews(lead){
  document.querySelectorAll("#lsBody .msg-item").forEach(item=>{
    const id=item.id.replace("mi-","");
    const m=findMsg(id,lead); if(!m) return;
    const pv=item.querySelector(".preview");
    if(pv) pv.innerHTML=renderBodyHtml(spunBodies[id]||m.body,lead,m);
  });
}
function findMsg(id,lead){
  const pm = profileMessages[cfg.profile] || profileMessages.webdev;
  return pm.first.find(m=>m.id===id)
    || pm.follow.find(m=>m.id===id)
    || pm.reply.find(m=>m.id===id)
    || Object.values(profileMessages).flatMap(p=>[...p.first,...p.follow,...p.reply]).find(m=>m.id===id)
    || allCustomMsgs().find(m=>m.id===id);
}
function moveLead(lead, stageId, log){
  if(lead.stage===stageId) return;
  const st=STAGES.find(s=>s.id===stageId);
  lead.stage=stageId;
  if(['aguardando','followup','interesse','vencidos'].includes(stageId)){
    if(!lead.stageEnteredAt) lead.stageEnteredAt={};
    lead.stageEnteredAt[stageId]=Date.now();
  }
  if(log) lead.history.push({label:`Movido para "${st.name}"`,ts:Date.now()});
  scheduleSave(); renderBoard(); renderLeadSheet();
}

function stageDays(lead){
  // Timestamp gravado pela nova lógica (desde a atualização)
  const ts=lead.stageEnteredAt&&lead.stageEnteredAt[lead.stage];
  if(ts) return Math.floor((Date.now()-ts)/86400000);
  // Fallback: procura no histórico a última entrada "Movido para X" com o nome do estágio atual
  const st=STAGES.find(s=>s.id===lead.stage);
  if(st&&lead.history&&lead.history.length){
    const match=[...lead.history].reverse().find(h=>h.label&&h.label.includes(st.name));
    if(match) return Math.floor((Date.now()-match.ts)/86400000);
  }
  // Fallback final: createdAt (card antigo sem histórico de movimentação)
  if(lead.createdAt) return Math.floor((Date.now()-lead.createdAt)/86400000);
  return null;
}
function stageTimerColor(stage,days){
  const dl=cfg.deadlines||{aguardando:6,followup:6,interesse:60,vencidos:15};
  const max=dl[stage]||0;
  if(!max) return null;
  const p=days/max;
  if(p>=0.667) return {text:'#DC2626',bg:'#FEE2E2'};
  if(p>=0.333) return {text:'#D97706',bg:'#FEF3C7'};
  return {text:'#6B7280',bg:'#F3F4F6'};
}
function checkDeadlines(){
  const dl=cfg.deadlines||{aguardando:6,followup:6,interesse:60,vencidos:15};
  let changed=false;
  leads.forEach(lead=>{
    if(lead.archived) return;
    const days=stageDays(lead);
    if(days===null) return;
    if(lead.stage==='aguardando'&&days>dl.aguardando){
      lead.stage='followup';
      if(!lead.stageEnteredAt) lead.stageEnteredAt={};
      lead.stageEnteredAt.followup=Date.now();
      lead.history.push({label:'Auto-avançado para "Follow-up" (prazo esgotado)',ts:Date.now()});
      changed=true;
    } else if(lead.stage==='followup'&&days>dl.followup){
      lead.stage='vencidos';
      if(!lead.stageEnteredAt) lead.stageEnteredAt={};
      lead.stageEnteredAt.vencidos=Date.now();
      lead.history.push({label:'Auto-avançado para "Vencidos" (prazo esgotado)',ts:Date.now()});
      changed=true;
    } else if(lead.stage==='interesse'&&days>dl.interesse){
      lead.stage='vencidos';
      lead.tags.vencido=true;
      if(!lead.stageEnteredAt) lead.stageEnteredAt={};
      lead.stageEnteredAt.vencidos=Date.now();
      lead.history.push({label:'Auto-avançado para "Vencidos" (prazo de interesse esgotado)',ts:Date.now()});
      changed=true;
    } else if(lead.stage==='vencidos'&&days>dl.vencidos){
      lead.archived=true;
      lead.archivedAt=Date.now();
      lead.history.push({label:'Arquivado automaticamente (prazo vencido)',ts:Date.now()});
      changed=true;
    }
  });
  if(changed){ scheduleSave(); renderBoard(); }
}

/* ================= ENVIO ================= */
function sentKeyForMsg(m){
  if(!m.id) return null;
  if(/-p\d/.test(m.id)) return "p1";
  if(/-f\d/.test(m.id)) return "f1";
  return null;
}
function markSent(lead, m, how){
  const key=sentKeyForMsg(m);
  const label = key
    ? `${key.toUpperCase()} ${how} · "${m.title}"`
    : `Mensagem ${how} · "${m.title}"`;
  lead.history.push({label, ts:Date.now(), msgId:m.id});
  if(how==="enviada" && key){
    lead.sent[key]=Date.now();
    if(key==="p1" && !lead.tags.contato){
      lead.tags.contato=true;
      lead.history.push({label:"Tag aplicada: Contato Feito 📨",ts:Date.now()});
    }
    // movimentação automática
    if(key==="p1" && lead.stage==="prospec"){
      lead.stage="aguardando";
      lead.history.push({label:'Movido automaticamente para "Aguardando Retorno"',ts:Date.now()});
    } else if(key.startsWith("f") && (lead.stage==="aguardando")){
      lead.stage="followup";
      lead.history.push({label:'Movido automaticamente para "Follow-up"',ts:Date.now()});
    }
  }
  scheduleSave(); renderBoard(); renderLeadSheet();
}
function sendWhatsApp(lead, m){
  if(!lead.phone){ toast("Lead sem número de WhatsApp"); return; }
  const text=renderBodyText(spunBodies[m.id]||m.body,lead,m);
  const url=`https://wa.me/${lead.phone}?text=${encodeURIComponent(text)}`;
  window.open(url,"_blank");
  markSent(lead,m,"enviada");
  toast("WhatsApp aberto · marcado como enviada ✓");
}
function sendEmail(lead, m){
  if(!lead.email){ toast("Lead sem e-mail cadastrado"); return; }
  const text=renderBodyText(spunBodies[m.id]||m.body,lead,m);
  const subject=encodeURIComponent("Presença Digital — "+lead.negocio);
  const body=encodeURIComponent(text);
  window.open(`mailto:${lead.email}?subject=${subject}&body=${body}`,"_self");
  markSent(lead,m,"enviada");
  toast("E-mail aberto ✓");
}

/* ===== PROPOSTA EM PDF ===== */
let propostaPDF = null; // { name, size, dataUrl }
async function loadProposta(){
  try{ const v=await stGet("prospect_proposta"); if(v) propostaPDF=JSON.parse(v); }catch(e){}
}
async function saveProposta(){
  try{
    if(propostaPDF) await stSet("prospect_proposta", JSON.stringify(propostaPDF));
    else { if(window.storage&&window.storage.delete){try{await window.storage.delete("prospect_proposta");}catch(e){}} try{localStorage.removeItem("prospect_proposta");}catch(e){} }
  }catch(e){ toast("PDF grande — salvo só nesta sessão"); }
}

/* ===== BANNER (imagem) ===== */
let bannerImg = null; // { name, size, dataUrl }
async function loadBanner(){
  try{ const v=await stGet("prospect_banner"); if(v) bannerImg=JSON.parse(v); }catch(e){}
}
async function saveBanner(){
  try{
    if(bannerImg) await stSet("prospect_banner", JSON.stringify(bannerImg));
    else { if(window.storage&&window.storage.delete){try{await window.storage.delete("prospect_banner");}catch(e){}} try{localStorage.removeItem("prospect_banner");}catch(e){} }
  }catch(e){ toast("Imagem grande — salva só nesta sessão"); }
}
function markBanner(lead){
  lead.history.push({label:"Banner enviado 🖼",ts:Date.now(),msgId:"_banner"});
  lead.sent.p1 = lead.sent.p1 || Date.now();
  if(!lead.tags.contato){
    lead.tags.contato=true;
    lead.history.push({label:"Tag aplicada: Contato Feito 📨",ts:Date.now()});
  }
  if(lead.stage==="prospec"){
    lead.stage="aguardando";
    lead.history.push({label:'Movido automaticamente para "Aguardando Retorno"',ts:Date.now()});
  }
  scheduleSave(); renderBoard(); renderLeadSheet();
}
function defaultBannerMsg(){ return "Olá! Segue o banner 🖼"; }
function defaultPropMsg(){ return "Olá! Segue a nossa proposta comercial 📄\n\nQualquer dúvida estou à disposição."; }
// Envia arquivo + mensagem. Tenta o compartilhamento nativo (Web Share, arquivo real);
// se não suportado, baixa o arquivo e abre o WhatsApp no número com a mensagem pronta.
async function shareFileOrFallback(file, text, lead, fileObj, onSent){
  try{
    if(navigator.canShare && navigator.canShare({files:[file]})){
      await navigator.share({files:[file], text});
      onSent();
      toast("Compartilhado — escolha o contato no WhatsApp 📤✓");
      return;
    }
  }catch(err){
    if(err && err.name==="AbortError") return; // usuário cancelou — não marca
    // qualquer outro erro cai no fallback abaixo
  }
  copyText(text);
  downloadDataUrl(fileObj.dataUrl, fileObj.name);
  if(lead.phone) window.open(`https://wa.me/${lead.phone}?text=${encodeURIComponent(text)}`,"_blank");
  onSent();
  toast(lead.phone?"Arquivo baixado — anexe no WhatsApp que abriu 📎✓":"Arquivo baixado e mensagem copiada — abra o WhatsApp e envie 📎");
}
function sendBanner(lead){
  if(!bannerImg){ toast("Suba seu banner nas Configurações ⚙️"); openSheet("cfgSheet"); fillCfgInputs(); return; }
  const text=(cfg.bannerMsg&&cfg.bannerMsg.trim())?cfg.bannerMsg:defaultBannerMsg();
  const file=dataUrlToFile(bannerImg.dataUrl, bannerImg.name);
  shareFileOrFallback(file, text, lead, bannerImg, ()=>markBanner(lead));
}
function dataUrlToFile(dataUrl, filename){
  const [head,b64]=dataUrl.split(",");
  const mime=(head.match(/:(.*?);/)||[])[1]||"application/pdf";
  const bin=atob(b64); let n=bin.length; const u8=new Uint8Array(n);
  while(n--) u8[n]=bin.charCodeAt(n);
  return new File([u8], filename, {type:mime});
}
function downloadDataUrl(dataUrl, filename){
  const a=document.createElement("a"); a.href=dataUrl; a.download=filename;
  document.body.appendChild(a); a.click(); a.remove();
}
function markProposta(lead){
  lead.sent.prop=Date.now();
  lead.history.push({label:"Proposta comercial (PDF) enviada 📄",ts:Date.now(),msgId:"_prop"});
  if(lead.stage==="aguardando"||lead.stage==="followup"){
    lead.stage="interesse";
    if(!lead.tags.interesse) lead.tags.interesse=true;
    lead.history.push({label:'Movido para "Interesse no Produto" após proposta',ts:Date.now()});
  }
  scheduleSave(); renderBoard(); renderLeadSheet();
}
function sendProposta(lead){
  if(!propostaPDF){ toast("Suba sua proposta em PDF nas Configurações ⚙️"); openSheet("cfgSheet"); fillCfgInputs(); return; }
  const text=(cfg.propMsg&&cfg.propMsg.trim())?cfg.propMsg:defaultPropMsg();
  const file=dataUrlToFile(propostaPDF.dataUrl, propostaPDF.name);
  shareFileOrFallback(file, text, lead, propostaPDF, ()=>markProposta(lead));
}
function copyText(text){
  const done=()=>toast("Mensagem copiada ✓");
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(done).catch(()=>fallbackCopy(text,done));
  } else fallbackCopy(text,done);
}
function fallbackCopy(text,cb){
  const ta=document.createElement("textarea"); ta.value=text;
  ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta);
  ta.select(); try{document.execCommand("copy");cb();}catch(e){}
  document.body.removeChild(ta);
}

/* ================= CONFIRM MODAL ================= */
let confirmResolver=null;
function askConfirm({title,message,confirmLabel="Confirmar",cancelLabel="Cancelar",icon="⚠️",danger=true,requireText=null}){
  return new Promise(resolve=>{
    confirmResolver=resolve;
    document.getElementById("cfIco").textContent=icon;
    document.getElementById("cfTitle").textContent=title;
    document.getElementById("cfMsg").textContent=message;
    const ok=document.getElementById("cfOk");
    ok.textContent=confirmLabel;
    ok.className="btn "+(danger?"danger":"dark");
    document.getElementById("cfCancel").textContent=cancelLabel;
    const wrap=document.getElementById("cfTypeWrap");
    const inp=document.getElementById("cfTypeInput");
    if(requireText){
      wrap.style.display="block";
      inp.value=""; inp.placeholder=requireText; ok.disabled=true;
      inp.oninput=()=>{ ok.disabled = inp.value.trim().toUpperCase()!==requireText.toUpperCase(); };
    } else { wrap.style.display="none"; ok.disabled=false; }
    document.getElementById("confirmWrap").classList.add("open");
    if(requireText) setTimeout(()=>inp.focus(),120);
  });
}
function closeConfirm(val){
  document.getElementById("confirmWrap").classList.remove("open");
  if(confirmResolver){ const r=confirmResolver; confirmResolver=null; r(val); }
}
document.getElementById("cfOk").addEventListener("click",()=>{ if(!document.getElementById("cfOk").disabled) closeConfirm(true); });
document.getElementById("cfCancel").addEventListener("click",()=>closeConfirm(false));
document.getElementById("confirmWrap").addEventListener("click",e=>{ if(e.target.id==="confirmWrap") closeConfirm(false); });

/* ================= SHEETS ================= */
function openSheet(id){
  document.getElementById("overlay").classList.add("open");
  document.getElementById(id).classList.add("open");
}
function closeSheets(){
  document.getElementById("overlay").classList.remove("open");
  document.querySelectorAll(".sheet").forEach(s=>s.classList.remove("open"));
}
document.getElementById("overlay").addEventListener("click",closeSheets);
document.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",closeSheets));
document.addEventListener("keydown",e=>{ if(e.key==="Escape") closeSheets(); });

/* ================= IMPORT UI ================= */
document.getElementById("btnImport").addEventListener("click",()=>{
  document.getElementById("pasteArea").value="";
  openSheet("importSheet");
});
document.getElementById("btnDoImport").addEventListener("click",()=>{
  const n=importData(document.getElementById("pasteArea").value);
  if(n>0) closeSheets();
});
document.getElementById("fileInput").addEventListener("change",e=>{
  const f=e.target.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=()=>{ const n=importData(String(r.result)); if(n>0) closeSheets(); };
  r.readAsText(f,"utf-8");
  e.target.value="";
});

/* ================= CONFIG UI ================= */
function fillCfgInputs(){
  const sel=document.getElementById("cfgProfile");
  if(sel) sel.value=cfg.profile||"webdev";
  const dl=cfg.deadlines||{aguardando:6,followup:6,interesse:60,vencidos:15};
  document.getElementById("cfgDlAguardando").value=dl.aguardando;
  document.getElementById("cfgDlFollowup").value=dl.followup;
  document.getElementById("cfgDlInteresse").value=dl.interesse;
  document.getElementById("cfgDlVencidos").value=dl.vencidos;
  renderPropStatus();
  renderBannerStatus();
}
function renderPropStatus(){
  const el=document.getElementById("propStatus"); if(!el) return;
  if(propostaPDF){
    const kb=(propostaPDF.size/1024).toFixed(0);
    el.innerHTML=`<div style="display:flex;align-items:center;gap:9px;background:var(--ok-bg);border:1.5px solid #BFE6CC;border-radius:11px;padding:10px 12px;margin-bottom:9px;font-size:12.5px;color:#14532D">
      <span>📄</span><span style="flex:1;font-weight:600;word-break:break-all">${esc(propostaPDF.name)}</span>
      <span style="color:#15803D">${kb} KB</span>
      <button id="btnRemoveProp" style="color:var(--red);font-weight:700;font-size:12px">remover</button>
    </div>`;
    const rm=document.getElementById("btnRemoveProp");
    rm&&rm.addEventListener("click",()=>{ propostaPDF=null; saveProposta(); renderPropStatus(); toast("Proposta removida"); });
  } else el.innerHTML="";
}
function renderBannerStatus(){
  const el=document.getElementById("bannerStatus"); if(!el) return;
  if(bannerImg){
    const kb=(bannerImg.size/1024).toFixed(0);
    el.innerHTML=`<div style="display:flex;align-items:center;gap:9px;background:var(--ok-bg);border:1.5px solid #BFE6CC;border-radius:11px;padding:10px 12px;margin-bottom:9px;font-size:12.5px;color:#14532D">
      <span>🖼</span><span style="flex:1;font-weight:600;word-break:break-all">${esc(bannerImg.name)}</span>
      <span style="color:#15803D">${kb} KB</span>
      <button id="btnRemoveBanner" style="color:var(--red);font-weight:700;font-size:12px">remover</button>
    </div>`;
    const rm=document.getElementById("btnRemoveBanner");
    rm&&rm.addEventListener("click",()=>{ bannerImg=null; saveBanner(); renderBannerStatus(); toast("Banner removido"); });
  } else el.innerHTML="";
}
document.getElementById("propFile").addEventListener("change",e=>{
  const f=e.target.files[0]; if(!f) return;
  if(f.type!=="application/pdf" && !/\.pdf$/i.test(f.name)){ toast("Escolha um arquivo PDF"); return; }
  if(f.size>5*1024*1024){ toast("PDF acima de 5 MB — reduza o tamanho"); e.target.value=""; return; }
  const r=new FileReader();
  r.onload=()=>{
    propostaPDF={ name:f.name, size:f.size, dataUrl:String(r.result) };
    saveProposta(); renderPropStatus();
    if(currentLeadId) renderLeadSheet();
    toast("Proposta carregada 📄✓");
  };
  r.readAsDataURL(f);
  e.target.value="";
});
document.getElementById("bannerFile").addEventListener("change",e=>{
  const f=e.target.files[0]; if(!f) return;
  if(!/^image\//.test(f.type) && !/\.(png|jpe?g|webp|gif)$/i.test(f.name)){ toast("Escolha uma imagem (PNG, JPG ou WEBP)"); return; }
  if(f.size>5*1024*1024){ toast("Imagem acima de 5 MB — reduza o tamanho"); e.target.value=""; return; }
  const r=new FileReader();
  r.onload=()=>{
    bannerImg={ name:f.name, size:f.size, dataUrl:String(r.result) };
    saveBanner(); renderBannerStatus();
    if(currentLeadId) renderLeadSheet();
    toast("Banner carregado 🖼✓");
  };
  r.readAsDataURL(f);
  e.target.value="";
});
document.getElementById("btnCfg").addEventListener("click",()=>{ fillCfgInputs(); openSheet("cfgSheet"); });
document.getElementById("cfgProfile").addEventListener("change",e=>{
  cfg.profile=e.target.value;
  saveCfg();
  // Reflete as mensagens do novo perfil se houver um card aberto.
  if(currentLeadId && document.querySelector("#leadSheet.open")){ spunBodies={}; spunSections={}; renderLeadSheet(); }
  const pname=(PROFILES.find(p=>p.id===cfg.profile)||{}).name||cfg.profile;
  toast(`Perfil: ${pname} ✅`);
});
document.getElementById("btnSaveDeadlines").addEventListener("click",()=>{
  if(!cfg.deadlines) cfg.deadlines={};
  cfg.deadlines.aguardando=Math.max(1,+document.getElementById("cfgDlAguardando").value||6);
  cfg.deadlines.followup=Math.max(1,+document.getElementById("cfgDlFollowup").value||6);
  cfg.deadlines.interesse=Math.max(1,+document.getElementById("cfgDlInteresse").value||60);
  cfg.deadlines.vencidos=Math.max(1,+document.getElementById("cfgDlVencidos").value||15);
  saveCfg(); fillCfgInputs(); renderBoard(); toast("Prazos salvos ✓");
});
document.getElementById("btnClearAll").addEventListener("click",async ()=>{
  if(!leads.length){ toast("Não há leads para apagar"); return; }
  const ok=await askConfirm({
    icon:"🗑️",
    title:"Apagar todos os leads?",
    message:`Isto remove os ${leads.length} leads do board e não tem volta. Exporte um backup antes, se precisar. Digite APAGAR para confirmar.`,
    confirmLabel:"Apagar tudo",
    requireText:"APAGAR",
    danger:true
  });
  if(!ok) return;
  leads=[]; scheduleSave(); renderBoard(); closeSheets(); toast("Board limpo ✓");
});
async function archiveVencidos(){
  // respeita o filtro de nicho/busca ativo: arquiva só o que está visível na coluna
  const isVencido = l => l.stage==="vencidos" && !l.archived && leadMatches(l);
  const alvo = leads.filter(isVencido);
  const n = alvo.length;
  if(!n){ toast("Não há leads vencidos"); return; }
  const filtroNote = nicheFilter ? ` do nicho ${nicheNames[nicheFilter]}` : "";
  const ok=await askConfirm({
    icon:"📦",
    title:"Arquivar leads vencidos?",
    message:`Isto arquiva os ${n} lead${n===1?"":"s"} vencido${n===1?"":"s"}${filtroNote}: eles saem do board, mas os números ficam guardados para não serem importados de novo. Os demais leads continuam no board.`,
    confirmLabel:"Arquivar vencidos"
  });
  if(!ok) return;
  alvo.forEach(l=>{ l.archived=true; l.archivedAt=Date.now(); });
  scheduleSave(); renderBoard(); closeSheets(); toast(`${n} vencido${n===1?"":"s"} arquivado${n===1?"":"s"} 📦`);
}
document.getElementById("btnClearVencidos").addEventListener("click",archiveVencidos);

/* ===== ARQUIVADOS (mantidos só para deduplicação na importação) ===== */
function renderArchivedInfo(){
  const box=document.getElementById("archivedInfo");
  if(!box) return;
  const arq=leads.filter(l=>l.archived);
  if(!arq.length){ box.innerHTML=""; return; }
  box.innerHTML=`
    <div class="note" style="margin:10px 0 8px">📦 <b>${arq.length}</b> lead${arq.length===1?"":"s"} arquivado${arq.length===1?"":"s"} fora do board. Os números continuam guardados para <b>não serem importados de novo</b>.</div>
    <div class="act-grid">
      <button class="btn ghost full" id="btnRestoreArchived">Restaurar arquivados ♻️</button>
      <button class="btn danger full" id="btnDeleteArchived">Apagar arquivados definitivamente</button>
    </div>`;
  document.getElementById("btnRestoreArchived").addEventListener("click",restoreArchived);
  document.getElementById("btnDeleteArchived").addEventListener("click",deleteArchived);
}
async function restoreArchived(){
  const arq=leads.filter(l=>l.archived); const n=arq.length;
  if(!n){ toast("Não há leads arquivados"); return; }
  const ok=await askConfirm({
    icon:"♻️",
    title:"Restaurar arquivados?",
    message:`Isto traz ${n} lead${n===1?"":"s"} de volta para a coluna Vencidos do board.`,
    confirmLabel:"Restaurar"
  });
  if(!ok) return;
  arq.forEach(l=>{ delete l.archived; delete l.archivedAt; });
  scheduleSave(); renderBoard(); toast(`${n} lead${n===1?"":"s"} restaurado${n===1?"":"s"} ♻️`);
}
async function deleteArchived(){
  const n=leads.filter(l=>l.archived).length;
  if(!n){ toast("Não há leads arquivados"); return; }
  const ok=await askConfirm({
    icon:"🗑️",
    title:"Apagar arquivados?",
    message:`Isto remove definitivamente os ${n} lead${n===1?"":"s"} arquivado${n===1?"":"s"}. Os números deixarão de ser verificados e poderão ser importados de novo. Não tem volta.`,
    confirmLabel:"Apagar",
    danger:true
  });
  if(!ok) return;
  leads=leads.filter(l=>!l.archived);
  scheduleSave(); renderBoard(); toast(`${n} arquivado${n===1?"":"s"} apagado${n===1?"":"s"} ✓`);
}

/* ================= DASHBOARD ================= */
function msgTitle(id){
  if(id==="_prop") return "Proposta comercial (PDF) 📄";
  if(id==="_banner") return "Banner 🖼";
  const allPM = Object.values(profileMessages).flatMap(p=>[...p.first,...p.follow,...p.reply]);
  const m = allPM.find(m=>m.id===id) || allCustomMsgs().find(m=>m.id===id);
  return m ? m.title : id;
}
// Categoria ('first'|'follow'|'reply'|'info') de uma mensagem personalizada, em qualquer perfil.
function customCategoryOf(id){
  for(const p of Object.values(customMsgs)){
    if(!p) continue;
    for(const c of CM_CATEGORIES){ if(p[c] && p[c].some(m=>m.id===id)) return c; }
  }
  return null;
}
function msgGroup(id){
  if(id==="_prop") return "PROP";
  if(id==="_banner") return "BANNER";
  const pm = profileMessages[cfg.profile] || profileMessages.webdev;
  if(pm.first.some(m=>m.id===id)) return "P1";
  if(pm.follow.some(m=>m.id===id)) return id.toUpperCase();
  const cat=customCategoryOf(id);
  if(cat==="info") return "INFO";
  if(cat==="first") return "P1";
  if(cat==="follow") return "FOLLOW";
  if(cat==="reply") return "RESPOSTA";
  return "RESPOSTA";
}
function dashStats(){
  const now = new Date();
  const dayStart   = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const weekStart  = dayStart - ((now.getDay()+6)%7)*86400000;
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  const sends=[];
  const firstReturn={};
  const returnedNoTs=new Set();
  leads.filter(l=>!l.archived).forEach(l=>{
    let ret=null;
    (l.history||[]).forEach(h=>{
      if(h.msgId) sends.push({leadId:l.id, msgId:h.msgId, ts:h.ts||0});
      else if(/interesse/i.test(h.label||"")){ if(ret==null||h.ts<ret) ret=h.ts; }
    });
    if(ret!=null) firstReturn[l.id]=ret;
    else if(l.tags && l.tags.interesse) returnedNoTs.add(l.id);
  });

  const inWin = (ts,from)=> ts>=from;
  const count = (arr,from)=> arr.filter(e=>inWin(e.ts,from)).length;
  const retTs = Object.values(firstReturn);
  const periods = {
    dia:    {acoes:count(sends,dayStart),   ret:retTs.filter(t=>inWin(t,dayStart)).length},
    semana: {acoes:count(sends,weekStart),  ret:retTs.filter(t=>inWin(t,weekStart)).length},
    mes:    {acoes:count(sends,monthStart), ret:retTs.filter(t=>inWin(t,monthStart)).length},
  };

  const all = leads.filter(l=>!l.archived);
  const contratos  = all.filter(l=>!!l.contratoGerado).length;
  const propostas  = all.filter(l=>!!(l.sent&&l.sent.prop)).length;

  const bannerSends = sends.filter(s=>s.msgId==="_banner");
  const pdfSends    = sends.filter(s=>s.msgId==="_prop");
  const banners = { dia:count(bannerSends,dayStart), semana:count(bannerSends,weekStart) };
  const pdfs    = { dia:count(pdfSends,dayStart),    semana:count(pdfSends,weekStart) };

  const contacted = new Set(sends.map(s=>s.leadId)).size;
  const returned  = Object.keys(firstReturn).length + returnedNoTs.size;

  return {periods, contacted, returned, totalSends:sends.length, contratos, propostas, banners, pdfs};
}
function renderDashboard(){
  const s = dashStats();
  const bd = document.getElementById("dashBody");
  const taxa = s.contacted ? Math.round(100*s.returned/s.contacted) : 0;
  const ic = window.enIcon || (()=>'');
  const replyIc = ic('reply','width="12" height="12"');
  const card = (lbl,p)=>`
    <div class="dash-card">
      <div class="num">${p.acoes}</div>
      <div class="lbl">${lbl}</div>
      <div class="sub">${replyIc} ${p.ret} retorno${p.ret===1?"":"s"}</div>
    </div>`;
  const statCard = (iconName,num,lbl,bg,color)=>`
    <div class="dash-stat-card">
      <div class="stat-icon" style="background:${bg}">${ic(iconName,'width="18" height="18" style="color:'+color+'"')}</div>
      <div class="num" style="background:none;-webkit-text-fill-color:${color};color:${color}">${num}</div>
      <div class="lbl">${lbl}</div>
    </div>`;
  const sendCard = (iconName,color,bg,lbl,p)=>`
    <div class="dash-stat-card">
      <div class="stat-icon" style="background:${bg}">${ic(iconName,'width="18" height="18" style="color:'+color+'"')}</div>
      <div class="dash-send-nums">
        <div class="dsn"><b>${p.dia}</b><span>hoje</span></div>
        <div class="dsn"><b>${p.semana}</b><span>na semana</span></div>
      </div>
      <div class="lbl">${lbl}</div>
    </div>`;
  bd.innerHTML=`
    <div class="blk">
      <div class="dash-hero">
        <div class="big">${taxa}%</div>
        <div class="tx"><b>Taxa de retorno geral</b><br>${s.returned} de ${s.contacted} leads contatados demonstraram interesse</div>
        <div class="dash-progress-bar"><div class="dash-progress-bar-fill" style="width:${Math.min(taxa,100)}%"></div></div>
      </div>
      <div class="dash-section-chip">${ic('zap')} Ações enviadas</div>
      <div class="dash-grid">
        ${card("Hoje", s.periods.dia)}
        ${card("Esta semana", s.periods.semana)}
        ${card("Este mês", s.periods.mes)}
      </div>
    </div>
    <div class="blk">
      <div class="dash-section-chip">${ic('send')} Enviados no período</div>
      <div class="dash-grid" style="grid-template-columns:1fr 1fr">
        ${sendCard("image", "#21A8E4", "rgba(33,168,228,.12)", "Banners enviados", s.banners)}
        ${sendCard("file-text", "#F59E0B", "rgba(245,158,11,.12)", "PDFs enviados", s.pdfs)}
      </div>
    </div>
    <div class="blk">
      <div class="dash-section-chip">${ic('bar-chart-3')} Índices de conversão</div>
      <div class="dash-grid" style="grid-template-columns:1fr 1fr">
        ${statCard("file-text", s.contratos, "Contratos enviados", "rgba(124,58,237,.1)", "#7C3AED")}
        ${statCard("clipboard-list", s.propostas, "Propostas enviadas", "rgba(5,150,105,.1)", "#059669")}
      </div>
    </div>
    <div class="blk">
      <div class="dash-chart-head">
        <div class="dash-section-chip" style="margin:0">${ic('bar-chart-3')} Evolução da prospecção</div>
        <div class="dash-range" id="dashRange">
          <button data-range="1m" class="${dashRange==="1m"?"on":""}">1 mês</button>
          <button data-range="3m" class="${dashRange==="3m"?"on":""}">3 meses</button>
          <button data-range="6m" class="${dashRange==="6m"?"on":""}">6 meses</button>
        </div>
      </div>
      <div class="dash-legend">
        <span class="dl"><i style="background:#6117C4"></i>Mensagens</span>
        <span class="dl"><i style="background:#21A8E4"></i>Banner</span>
        <span class="dl"><i style="background:#F59E0B"></i>PDF</span>
      </div>
      <div id="dashChart" class="dash-chart"></div>
    </div>`;
  renderDashChart(dashRange);
  const rangeBox = document.getElementById("dashRange");
  rangeBox && rangeBox.addEventListener("click", e=>{
    const b = e.target.closest("button[data-range]"); if(!b) return;
    dashRange = b.dataset.range;
    rangeBox.querySelectorAll("button").forEach(x=>x.classList.toggle("on", x===b));
    renderDashChart(dashRange);
  });
}
let dashRange = "1m";
const DASH_MONTHS = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
// Agrupa o histórico em buckets de tempo, separando mensagens / banner / pdf.
function dashSeries(range){
  const now = new Date();
  const DAY = 86400000;
  const todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  let buckets = [];
  if(range==="6m"){
    for(let i=5;i>=0;i--){
      const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
      buckets.push({label:DASH_MONTHS[d.getMonth()], start:d.getTime(), end:new Date(d.getFullYear(), d.getMonth()+1, 1).getTime()});
    }
  } else if(range==="3m"){
    const anchor = todayMid - 12*7*DAY;
    for(let i=0;i<13;i++){
      const start = anchor + i*7*DAY, sd = new Date(start);
      buckets.push({label:sd.getDate()+"/"+(sd.getMonth()+1), start, end:start+7*DAY});
    }
  } else {
    for(let i=29;i>=0;i--){
      const start = todayMid - i*DAY, sd = new Date(start);
      buckets.push({label:sd.getDate()+"/"+(sd.getMonth()+1), start, end:start+DAY});
    }
  }
  const n = buckets.length;
  const msg=new Array(n).fill(0), ban=new Array(n).fill(0), pdf=new Array(n).fill(0);
  const minStart = buckets[0].start, maxEnd = buckets[n-1].end;
  leads.filter(l=>!l.archived).forEach(l=>{
    (l.history||[]).forEach(h=>{
      if(!h.msgId || !h.ts || h.ts<minStart || h.ts>=maxEnd) return;
      let bi=-1;
      for(let i=0;i<n;i++){ if(h.ts>=buckets[i].start && h.ts<buckets[i].end){ bi=i; break; } }
      if(bi<0) return;
      if(h.msgId==="_banner") ban[bi]++;
      else if(h.msgId==="_prop") pdf[bi]++;
      else msg[bi]++;
    });
  });
  return {buckets, msg, ban, pdf};
}
// Desenha o gráfico de linhas em SVG puro (CSP-safe, sem dependências).
function renderDashChart(range){
  const el = document.getElementById("dashChart"); if(!el) return;
  const d = dashSeries(range);
  const n = d.buckets.length;
  const total = d.msg.concat(d.ban, d.pdf).reduce((a,b)=>a+b,0);
  if(!total){
    el.innerHTML = '<div class="dash-chart-empty">Ainda não há envios registrados neste período.<br>Comece a prospectar para ver sua evolução aqui 📈</div>';
    return;
  }
  const W=320, H=170, padL=22, padR=10, padT=12, padB=26;
  const innerW=W-padL-padR, innerH=H-padT-padB;
  const maxV = Math.max(1, ...d.msg, ...d.ban, ...d.pdf);
  const x = i => padL + (n<=1 ? innerW/2 : innerW*i/(n-1));
  const y = v => padT + innerH*(1 - v/maxV);
  const poly = (arr,color)=>{
    const pts = arr.map((v,i)=>x(i).toFixed(1)+","+y(v).toFixed(1)).join(" ");
    return `<polyline fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" points="${pts}"/>`;
  };
  const dots = (arr,color)=> n<=14 ? arr.map((v,i)=>`<circle cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="2.4" fill="${color}"/>`).join("") : "";
  // gridlines + rótulos do eixo Y
  let grid="", yLabels="";
  const steps=4;
  for(let g=0;g<=steps;g++){
    const gv = Math.round(maxV*g/steps);
    const gy = y(gv).toFixed(1);
    grid += `<line x1="${padL}" y1="${gy}" x2="${W-padR}" y2="${gy}" stroke="#ECE9F5" stroke-width="1"/>`;
    yLabels += `<text x="${padL-4}" y="${(+gy+3).toFixed(1)}" text-anchor="end" font-size="7" fill="#9AA1AE">${gv}</text>`;
  }
  // rótulos do eixo X (subconjunto p/ não poluir)
  const everyX = n<=7?1 : n<=14?2 : Math.ceil(n/6);
  let xLabels="";
  d.buckets.forEach((b,i)=>{
    if(i%everyX===0 || i===n-1){
      xLabels += `<text x="${x(i).toFixed(1)}" y="${H-8}" text-anchor="middle" font-size="7" fill="#9AA1AE">${b.label}</text>`;
    }
  });
  el.innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução da prospecção">`
    + grid + yLabels
    + poly(d.msg,"#6117C4") + poly(d.ban,"#21A8E4") + poly(d.pdf,"#F59E0B")
    + dots(d.msg,"#6117C4") + dots(d.ban,"#21A8E4") + dots(d.pdf,"#F59E0B")
    + xLabels
    + `</svg>`;
}
// btnDash agora é data-mod="dash" — tratado pelo showModule em app.js

/* ================= BACKUP ================= */
function doExport(){
  const data=JSON.stringify({version:1, exportedAt:new Date().toISOString(), cfg, leads},null,2);
  const blob=new Blob([data],{type:"application/json"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download=`prospect-crm-backup-${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  toast("Backup exportado ✓");
}
document.getElementById("btnExport").addEventListener("click",doExport);
document.getElementById("btnImportBackup").addEventListener("click",()=>document.getElementById("backupFile").click());
document.getElementById("backupFile").addEventListener("change",e=>{
  const f=e.target.files[0]; if(!f) return;
  const r=new FileReader();
  r.onload=()=>{
    try{
      const j=JSON.parse(String(r.result));
      if(Array.isArray(j.leads)){ leads=j.leads; if(j.cfg) cfg=Object.assign(cfg,j.cfg); }
      else if(Array.isArray(j)){ leads=j; }
      else throw 0;
      scheduleSave(); saveCfg(); renderBoard(); closeSheets(); toast("Backup restaurado ✓");
    }catch(err){ toast("Arquivo de backup inválido"); }
  };
  r.readAsText(f,"utf-8"); e.target.value="";
});

/* ================= BUSCA ================= */
document.getElementById("btnFoneClean").addEventListener("click",()=>{
  const inp=document.getElementById("searchInput");
  inp.value=inp.value.replace(/[^\d]/g,"");
  searchTerm=inp.value.trim(); renderBoard(); inp.focus();
});
document.getElementById("searchInput").addEventListener("input",e=>{
  searchTerm=e.target.value.trim(); renderBoard();
});

/* ================= FILTRO POR NICHO ================= */
document.getElementById("nicheFilter").addEventListener("click",e=>{
  const b=e.target.closest(".fpill"); if(!b) return;
  nicheFilter = b.dataset.niche || "";
  document.querySelectorAll("#nicheFilter .fpill").forEach(p=>p.classList.toggle("on", p===b));
  renderBoard();
});

/* ================= INIT ================= */
(async function init(){
  if(window.cloudReady){ try{ await window.cloudReady; }catch(e){} }
  // Aguarda o carregamento das mensagens personalizadas antes do primeiro render,
  // eliminando a corrida que descartava mensagens recém-criadas.
  if(window.customMsgsReady){ try{ await window.customMsgsReady; }catch(e){} }
  try{
    const savedCfg=await stGet("prospect_cfg");
    if(savedCfg) cfg=Object.assign(cfg, JSON.parse(savedCfg));
  }catch(e){}
  try{
    const r = await fetch("/api/leads");
    if(r.ok){ const arr=await r.json(); if(Array.isArray(arr)){ leads=arr; lastSyncedLeads=JSON.stringify(arr); } }
  }catch(e){}
  await loadProposta();
  await loadBanner();
  checkDeadlines();
  renderBoard();
  // Auto-refresh: re-lê o banco a cada 12s p/ refletir mudanças feitas pelo n8n
  setInterval(syncLeadsFromCloud, 12000);
  // Verifica prazos automáticos a cada minuto
  setInterval(checkDeadlines, 60000);
})();
