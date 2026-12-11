/* ======= SPINTAX =======
 * Resolve {opção1|opção2|opção3} escolhendo uma opção aleatória.
 * Marcadores de variável como {nome}, {negocio}, {bairro} não têm "|" e são preservados.
 */
function spin(text){
  // Mensagens recem-criadas (ainda sem texto) podem chegar com body null/undefined —
  // trata como vazio em vez de quebrar toda a renderização do card.
  if(text==null) return "";
  // Parser que respeita chaves balanceadas: um grupo {...} é Spintax se tiver
  // "|" no nível superior (sorteia uma opção); senão é variável ({nome}) e é
  // preservado. Resolve recursivamente e mantém variáveis aninhadas intactas
  // para o renderBodyText substituir depois.
  function splitTop(s){
    var parts=[],depth=0,cur="";
    for(var k=0;k<s.length;k++){
      var c=s[k];
      if(c==="{")depth++; else if(c==="}")depth--;
      if(c==="|"&&depth===0){ parts.push(cur); cur=""; } else cur+=c;
    }
    parts.push(cur); return parts;
  }
  function render(str){
    var out="",i=0;
    while(i<str.length){
      if(str[i]==="{"){
        var depth=1,j=i+1;
        while(j<str.length&&depth>0){
          if(str[j]==="{")depth++; else if(str[j]==="}"){depth--; if(depth===0)break;}
          j++;
        }
        if(depth!==0){ out+=str.slice(i); break; }      // chave sem par: mantém
        var inner=str.slice(i+1,j), opts=splitTop(inner);
        if(opts.length>1){ out+=render(opts[Math.floor(Math.random()*opts.length)]); } // spintax
        else { out+="{"+inner+"}"; }                     // variável: preserva
        i=j+1;
      } else { out+=str[i++]; }
    }
    return out;
  }
  return render(text);
}


/* ======= MENSAGENS PERSONALIZADAS (por perfil, via API relacional) =======
 * Estrutura: customMsgs[profile] = { first:[], follow:[], reply:[], info:[] }
 * Cada item: { id, title, body, saudacao, intro, corpo, finalizacao, position }
 * (saudacao/intro/corpo/finalizacao só usados na categoria 'first').
 *
 * Persistência: tabela custom_messages no backend (endpoints /api/custom-messages).
 * Salva/exclui SÓ a mensagem tocada — sem clobber de blob e sem corrida de carregamento.
 */
var customMsgs = {};
var CM_CATEGORIES = ['first', 'follow', 'reply', 'info'];

function emptyProfileMsgs(){ return { first:[], follow:[], reply:[], info:[] }; }
function cmBucket(profile, category){
  if(!customMsgs[profile]) customMsgs[profile] = emptyProfileMsgs();
  return customMsgs[profile][category];
}

// Carrega todas as mensagens do tenant e monta a estrutura aninhada por perfil.
function loadCustomMsgs(){
  if(!window.storage) return Promise.resolve();
  return fetch('/api/custom-messages', { credentials:'same-origin' })
    .then(function(r){ return r.ok ? r.json() : []; })
    .then(function(rows){
      customMsgs = {};
      (Array.isArray(rows) ? rows : []).forEach(function(m){
        if(CM_CATEGORIES.indexOf(m.category) < 0) return;
        cmBucket(m.profile, m.category).push(m);
      });
      // já vêm ordenadas por position do servidor
    })
    .catch(function(){});
}

// Upsert de UMA mensagem (persiste no backend e atualiza a memória).
function saveCustomMsg(profile, category, entry){
  var bucket = cmBucket(profile, category);
  var idx = bucket.findIndex(function(m){ return m.id === entry.id; });
  if(idx >= 0) entry.position = bucket[idx].position;
  else entry.position = bucket.length;
  var payload = Object.assign({ profile:profile, category:category }, entry);
  if(idx >= 0) bucket[idx] = payload; else bucket.push(payload);
  return fetch('/api/custom-messages/' + encodeURIComponent(entry.id), {
    method:'PUT',
    headers:{ 'Content-Type':'application/json' },
    credentials:'same-origin',
    body: JSON.stringify(payload),
  }).catch(function(){});
}

function deleteCustomMsg(profile, category, id){
  var bucket = cmBucket(profile, category);
  var i = bucket.findIndex(function(m){ return m.id === id; });
  if(i >= 0) bucket.splice(i, 1);
  return fetch('/api/custom-messages/' + encodeURIComponent(id), {
    method:'DELETE', credentials:'same-origin',
  }).catch(function(){});
}

// Promise aguardada pelo init() de leads.js antes do primeiro render (evita corrida).
window.customMsgsReady = (window.cloudReady || Promise.resolve()).then(loadCustomMsgs);
