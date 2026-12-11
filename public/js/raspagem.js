(function(){

    "use strict";

    // ====== Endpoint atualizado: Places API (New) ======
    const ENDPOINT = "https://places.googleapis.com/v1/places:searchText";

    // Campos solicitados ao Google (Field Mask obrigatório na API nova).
    // addressComponents traz o endereço estruturado (bairro, cidade) separado.
    const FIELD_MASK = [
      "places.displayName",
      "places.nationalPhoneNumber",
      "places.internationalPhoneNumber",
      "places.websiteUri",
      "places.primaryTypeDisplayName",
      "places.primaryType",
      "places.addressComponents",
      "places.formattedAddress",
      "nextPageToken"
    ].join(",");

    const REGIONS = {
      br: { regionCode: "BR", languageCode: "pt-BR" },
      pt: { regionCode: "PT", languageCode: "pt-PT" },
      us: { regionCode: "US", languageCode: "en-US" }
    };

    // ====== Elementos ======
    const $ = (id) => document.getElementById(id);
    const apiKeyEl = $("apiKey");
    const queryEl = $("query");
    const statusEl = $("status");
    const resultsCard = $("resultsCard");
    const tbody = $("tbody");
    const countEl = $("count");

    tbody.addEventListener('input', e => {
      const inp = e.target.closest('.rasp-email-input');
      if(!inp) return;
      const idx = Number(inp.dataset.idx);
      if(lastResults[idx] !== undefined) lastResults[idx].email = inp.value.trim().toLowerCase();
    });

    let lastResults = [];
    let lastQuery = "";

    // ====== Persistência da chave ======
    // localStorage pode lançar (modo privado/anônimo, Safari ITP, storage
    // bloqueado, origem opaca). Sem try/catch, a exceção abortava TODA a IIFE
    // e os botões do raspador ficavam sem listener ("sem ação").
    const safeStore = {
      get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
      set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
    };
    // A chave do Places é dado sensível (dá acesso à cota paga do cliente): fica só no
    // backend por tenant, nunca espelhada no localStorage do navegador. Ao ficar pronto,
    // puxamos a chave salva no banco.
    (window.cloudReady || Promise.resolve()).then(function(){
      if(!window.storage) return;
      window.storage.get('gplaces_key').then(function(kv){
        if(kv && kv.value) apiKeyEl.value = kv.value;
      }).catch(function(){});
    });
    apiKeyEl.addEventListener("input", () => {
      var k = apiKeyEl.value.trim();
      if(window.storage) window.storage.set('gplaces_key', k).catch(function(){});
    });
    $("toggleKey").addEventListener("click", () => {
      apiKeyEl.type = apiKeyEl.type === "password" ? "text" : "password";
    });

    // ====== Filtros (persistidos) ======
    ["fltSite","fltInstagram","fltFacebook","fltFixo","fltDup"].forEach(id=>{
      const el=$(id); if(!el) return;
      el.checked = safeStore.get("rasp_"+id)==="1";
      el.addEventListener("change",()=>safeStore.set("rasp_"+id, el.checked?"1":"0"));
    });
    // Aplica os filtros marcados sobre os resultados (exclusão antes de salvar/exportar).
    // hasOwnSite/isWhatsApp/normPhone são globais (definidas em leads.js).
    function applyFilters(rows){
      let out = rows.slice();
      if($("fltSite")      && $("fltSite").checked)      out = out.filter(r => !hasOwnSite(r.website));
      if($("fltInstagram") && $("fltInstagram").checked) out = out.filter(r => !/instagram\.com/i.test(r.website||""));
      if($("fltFacebook")  && $("fltFacebook").checked)  out = out.filter(r => !/facebook\.com|fb\.com/i.test(r.website||""));
      if($("fltFixo")      && $("fltFixo").checked)      out = out.filter(r => isWhatsApp(normPhone(r.phone)));
      if($("fltDup")       && $("fltDup").checked){
        const seen = new Set();
        out = out.filter(r => {
          const key = normPhone(r.phone) || String(r.name||"").trim().toLowerCase();
          if(!key) return true;            // sem telefone nem nome → mantém
          if(seen.has(key)) return false;  // repetido → remove
          seen.add(key); return true;
        });
      }
      return out;
    }

    // ====== Helpers de UI ======
    function setStatus(html) { statusEl.innerHTML = html; }
    function clearStatus() { statusEl.innerHTML = ""; }
    function showError(msg) {
      const ic = window.enIcon ? window.enIcon('alert-triangle','width="16" height="16"') : '⚠️';
      setStatus(`<div class="alert alert-error">${ic} ${msg}</div>`);
    }

    // ====== Busca com paginação ======
    async function searchPlaces(query, apiKey, maxPages, regionKey) {
      const region = REGIONS[regionKey] || REGIONS.br;
      const collected = [];
      let pageToken = null;

      for (let page = 0; page < maxPages; page++) {
        const body = {
          textQuery: query,
          pageSize: 20,
          languageCode: region.languageCode,
          regionCode: region.regionCode
        };
        if (pageToken) body.pageToken = pageToken;

        const resp = await fetch(ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": FIELD_MASK
          },
          body: JSON.stringify(body)
        });

        const data = await resp.json().catch(() => ({}));

        if (!resp.ok) {
          const apiMsg = (data && data.error && data.error.message) || `HTTP ${resp.status}`;
          throw new Error(apiMsg);
        }

        if (Array.isArray(data.places)) collected.push(...data.places);

        pageToken = data.nextPageToken || null;
        if (!pageToken) break;

        // A API nova exige um pequeno intervalo para o token ficar válido.
        if (page < maxPages - 1) await new Promise(r => setTimeout(r, 1800));
      }
      return collected;
    }

    // Extrai um componente do endereço por ordem de prioridade de tipos.
    function pickComponent(components, types) {
      if (!Array.isArray(components)) return "";
      for (const t of types) {
        const c = components.find(comp => Array.isArray(comp.types) && comp.types.includes(t));
        if (c) return c.longText || c.shortText || "";
      }
      return "";
    }

    // ====== Normaliza um "place" para o formato de exportação ======
    function normalize(place) {
      const comps = place.addressComponents;
      // county = só o bairro (não o endereço completo)
      const county = pickComponent(comps, ["sublocality_level_1", "sublocality", "neighborhood", "administrative_area_level_4"]);
      const city = pickComponent(comps, ["locality", "administrative_area_level_2", "postal_town"]);
      return {
        name: place.displayName?.text || "",
        phone: place.nationalPhoneNumber || place.internationalPhoneNumber || "",
        email: "",
        category: place.primaryTypeDisplayName?.text || place.primaryType || "",
        city: city,
        county: county,
        website: place.websiteUri || ""
      };
    }

    // ====== Render ======
    function render(rows) {
      tbody.innerHTML = "";
      if (rows.length === 0) {
        resultsCard.style.display = "block";
        countEl.textContent = "0";
        tbody.innerHTML = `<tr><td colspan="7"><div class="empty"><div class="em">🤷</div>Nenhum resultado. Tente outra busca.</div></td></tr>`;
        return;
      }

      const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;" }[c]));

      rows.forEach((r, i) => {
        const tel = r.phone
          ? `<a class="link" href="tel:${esc(r.phone.replace(/\s/g,''))}">${esc(r.phone)}</a>`
          : '<span class="muted">—</span>';
        const site = r.website
          ? `<a class="link" href="${esc(r.website)}" target="_blank" rel="noopener">${esc(r.website.replace(/^https?:\/\//,''))}</a>`
          : '<span class="muted">—</span>';

        const emailCell = `<input class="rasp-email-input" type="email" data-idx="${i}" value="${esc(r.email)}" placeholder="e-mail (opcional)">`;
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td data-label="Nome"><span class="biz-name">${esc(r.name) || "—"}</span></td>
          <td data-label="Telefone">${tel}</td>
          <td data-label="E-mail">${emailCell}</td>
          <td data-label="Categoria"><span class="chip">${esc(r.category) || "—"}</span></td>
          <td data-label="Cidade">${esc(r.city) || '<span class="muted">—</span>'}</td>
          <td data-label="Bairro">${esc(r.county) || '<span class="muted">—</span>'}</td>
          <td data-label="Website">${site}</td>
        `;
        tbody.appendChild(tr);
      });
      countEl.textContent = String(rows.length);
      resultsCard.style.display = "block";
    }

    // ====== Exportações ======
    function download(filename, content, mime) {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    function slugify(s) {
      return (s || "google-places").toLowerCase()
        .normalize("NFD").replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "resultados";
    }

    function toCSV(rows) {
      const headers = ["name","phone","email","category","city","county","website"];
      const escapeCell = (v) => {
        const s = v == null ? "" : String(v);
        return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      const lines = [headers.join(",")];
      for (const r of rows) lines.push(headers.map(h => escapeCell(r[h])).join(","));
      // BOM para acentos abrirem certos no Excel.
      return "﻿" + lines.join("\r\n");
    }

    $("exportCsv").addEventListener("click", () => {
      if (!lastResults.length) { showError("Faça uma busca antes de exportar."); return; }
      const rows = applyFilters(lastResults);
      if (!rows.length) { showError("Nenhum contato passou nos filtros selecionados."); return; }
      download(`${slugify(lastQuery)}.csv`, toCSV(rows), "text/csv;charset=utf-8;");
      const rm = lastResults.length - rows.length;
      const dlIc = window.enIcon ? window.enIcon('download','width="14" height="14"') : '⬇️';
      setStatus(`<div class="alert alert-info">${dlIc} CSV: ${rows.length} contato(s)${rm?` · ${rm} removido(s) pelos filtros`:""}.</div>`);
    });
    $("exportJson").addEventListener("click", () => {
      if (!lastResults.length) { showError("Faça uma busca antes de exportar."); return; }
      const rows = applyFilters(lastResults);
      if (!rows.length) { showError("Nenhum contato passou nos filtros selecionados."); return; }
      download(`${slugify(lastQuery)}.json`, JSON.stringify(rows, null, 2), "application/json;charset=utf-8;");
      const rm = lastResults.length - rows.length;
      const dlIc = window.enIcon ? window.enIcon('download','width="14" height="14"') : '⬇️';
      setStatus(`<div class="alert alert-info">${dlIc} JSON: ${rows.length} contato(s)${rm?` · ${rm} removido(s) pelos filtros`:""}.</div>`);
    });

    // ====== Ação principal ======
    async function runSearch() {
      const apiKey = apiKeyEl.value.trim();
      const query = queryEl.value.trim();

      if (!apiKey) { showError("Cole sua chave da API do Google Places primeiro."); return; }
      if (!query) { showError("Digite o que deseja pesquisar."); return; }

      const maxPages = parseInt($("pages").value, 10) || 1;
      const regionKey = 'br';

      $("searchBtn").disabled = true;
      resultsCard.style.display = "none";
      setStatus('<div class="spinner"></div><div class="muted">Buscando no Google Maps…</div>');

      try {
        const places = await searchPlaces(query, apiKey, maxPages, regionKey);
        lastResults = places.map(normalize);
        lastQuery = query;
        render(lastResults);
        clearStatus();
        if (lastResults.length) {
          const okIc = window.enIcon ? window.enIcon('check-circle','width="14" height="14"') : '✅';
          setStatus(`<div class="alert alert-info">${okIc} ${lastResults.length} negócio(s) encontrado(s). Use os botões acima para exportar.</div>`);
        }
      } catch (err) {
        let msg = err.message || "Falha desconhecida.";
        if (/API key|API_KEY|invalid|denied|PERMISSION/i.test(msg)) {
          msg += " — Verifique se a chave é válida e se a <strong>Places API (New)</strong> está ativada no Google Cloud.";
        }
        if (/Failed to fetch|NetworkError/i.test(msg)) {
          msg = "Não consegui conectar ao Google. Verifique sua internet e as restrições da chave (referenciadores HTTP).";
        }
        showError(msg);
      } finally {
        $("searchBtn").disabled = false;
      }
    }

    $("searchBtn").addEventListener("click", runSearch);
    queryEl.addEventListener("keydown", (e) => { if (e.key === "Enter") runSearch(); });
  

/* ===== integracao Raspador -> Kanban ===== */
(function(){
  var head = document.querySelector('#mod-rasp .export-row') || document.querySelector('#mod-rasp .results-head');
  if(!head) return;

  /* notificação local (o #toast do Kanban fica num módulo oculto) */
  var nt = document.createElement('div');
  nt.id = 'raspNotif';
  nt.style.cssText = 'position:fixed;bottom:90px;left:50%;transform:translateX(-50%) translateY(20px);background:#1B1F2A;color:#fff;padding:10px 20px;border-radius:10px;font-size:14px;font-weight:600;opacity:0;transition:opacity .25s,transform .25s;pointer-events:none;z-index:9999;white-space:nowrap';
  document.body.appendChild(nt);
  var _nt; function raspNotif(msg){ clearTimeout(_nt); nt.textContent=msg; nt.style.opacity='1'; nt.style.transform='translateX(-50%) translateY(0)'; _nt=setTimeout(function(){ nt.style.opacity='0'; nt.style.transform='translateX(-50%) translateY(20px)'; },2800); }

  var b = document.createElement('button');
  b.type='button'; b.className='btn btn-primary btn-kanban'; b.id='addToKanban';
  b.style.cssText='background:#3B5BFF;color:#fff;font-weight:700;border:none;padding:9px 18px;border-radius:8px;cursor:pointer;font-size:14px';
  b.textContent='➕ Salvar no Kanban';
  head.appendChild(b);
  b.addEventListener('click', function(){
    if(!lastResults || !lastResults.length){ raspNotif('Faça uma busca antes de salvar.'); return; }
    var rows = applyFilters(lastResults);
    if(!rows.length){ raspNotif('Nenhum contato passou nos filtros selecionados.'); return; }
    var n = importData(JSON.stringify(rows));
    var rm = lastResults.length - rows.length;
    if(n > 0) raspNotif('✅ ' + n + ' lead' + (n===1?'':'s') + ' no Kanban' + (rm?' · '+rm+' filtrado'+(rm===1?'':'s'):'') + '!');
    else raspNotif('Leads já existem no Kanban (duplicados ignorados).');
  });
})();

})();
