/* Gerenciar Usuários: lista, busca/filtra, edita, ativa/desativa e exclui. */
(function () {
  var CSRF = document.body.getAttribute('data-csrf') || '';
  var state = { q: '', status: '', list: [], editing: null, deleting: null };
  var toastT;

  function toast(msg, err) {
    var t = document.getElementById('toast');
    t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
    clearTimeout(toastT); toastT = setTimeout(function () { t.className = 'toast'; }, 2600);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function daysUntil(iso) { return iso ? Math.ceil((new Date(iso) - new Date()) / 86400000) : null; }
  function dueClass(s) {
    if (!s.expires_at) return 'none';
    var d = daysUntil(s.expires_at);
    if (d < 0) return 'past';
    if (d <= 7) return 'soon';
    return '';
  }

  function api(url, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF }, opts.headers || {});
    opts.credentials = 'same-origin';
    return fetch(url, opts).then(function (r) {
      if (r.status === 401) { location.href = '/login'; return Promise.reject(); }
      return r.json().then(function (j) { return { ok: r.ok, j: j }; });
    });
  }

  function load() {
    var qs = '?status=' + encodeURIComponent(state.status) + '&q=' + encodeURIComponent(state.q);
    fetch('/api/subscribers' + qs, { credentials: 'same-origin' })
      .then(function (r) { if (r.status === 401) { location.href = '/login'; return []; } return r.json(); })
      .then(function (list) { state.list = list || []; render(); })
      .catch(function () { toast('Erro ao carregar', true); });
  }

  function render() {
    document.getElementById('count').textContent = state.list.length;
    var body = document.getElementById('body');
    if (!state.list.length) {
      body.innerHTML = '<tr><td colspan="6"><div class="empty"><div class="em">🔍</div>Nenhum inscrito encontrado.</div></td></tr>';
      return;
    }
    body.innerHTML = state.list.map(function (s) {
      // 'trial' tambem conta como ativo, mas ainda nao pagou — badge propria para nao
      // confundir quem esta testando com quem e assinante.
      var badge = s.ativo && s.status_raw === 'trial'
        ? '<span class="badge teste"><span class="dot"></span>Teste</span>'
        : s.ativo
          ? '<span class="badge ativo"><span class="dot"></span>Ativo</span>'
          : '<span class="badge inativo"><span class="dot"></span>Inativo</span>';
      var due = '<span class="due ' + dueClass(s) + '">' + fmtDate(s.expires_at) + '</span>';
      return '<tr>' +
        '<td data-label="Nome"><span class="u-nome">' + (esc(s.nome) || '—') + '</span></td>' +
        '<td data-label="E-mail"><span class="u-email">' + esc(s.email) + '</span></td>' +
        '<td data-label="Plano"><span class="u-plano">' + (esc(s.plano) || '—') + '</span></td>' +
        '<td data-label="Status">' + badge + '</td>' +
        '<td data-label="Vencimento">' + due + '</td>' +
        '<td><div class="row-actions">' +
          '<button class="btn ghost sm" data-edit="' + esc(s.tenant_id) + '">✏️ Editar</button>' +
          (s.ativo
            ? '<button class="btn ghost sm" data-toggle="' + esc(s.tenant_id) + '" data-to="inactive">⏸ Desativar</button>'
            : '<button class="btn dark sm" data-toggle="' + esc(s.tenant_id) + '" data-to="authorized">▶ Ativar</button>') +
          '<button class="btn danger sm" data-del="' + esc(s.tenant_id) + '">🗑</button>' +
        '</div></td>' +
        '</tr>';
    }).join('');
  }

  function find(id) { return state.list.filter(function (s) { return s.tenant_id === id; })[0]; }

  // ---- editar ----
  function openEdit(id) {
    var s = find(id); if (!s) return;
    state.editing = id;
    document.getElementById('editErr').textContent = '';
    document.getElementById('fNome').value = s.nome || '';
    document.getElementById('fEmail').value = s.email || '';
    document.getElementById('fStatus').value = s.status_raw || 'inactive';
    document.getElementById('fExpira').value = s.expires_at ? s.expires_at.slice(0, 10) : '';
    document.getElementById('editOverlay').classList.add('open');
  }
  function closeEdit() { document.getElementById('editOverlay').classList.remove('open'); state.editing = null; }

  function salvar() {
    var id = state.editing; if (!id) return;
    var btn = document.getElementById('btnSalvar');
    var exp = document.getElementById('fExpira').value; // yyyy-mm-dd ou ''
    var payload = {
      nome: document.getElementById('fNome').value.trim(),
      email: document.getElementById('fEmail').value.trim(),
      status: document.getElementById('fStatus').value,
      expires_at: exp ? new Date(exp + 'T12:00:00Z').toISOString() : null,
    };
    btn.disabled = true; btn.textContent = 'Salvando…';
    api('/api/subscribers/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(payload) })
      .then(function (res) {
        btn.disabled = false; btn.textContent = 'Salvar';
        if (res.ok && res.j.ok) { toast('✅ Alterações salvas'); closeEdit(); load(); }
        else { document.getElementById('editErr').textContent = (res.j && res.j.error) || 'Falha ao salvar.'; }
      }).catch(function () { btn.disabled = false; btn.textContent = 'Salvar'; toast('Erro de conexão', true); });
  }

  // ---- ativar/desativar ----
  function toggle(id, to) {
    api('/api/subscribers/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ status: to }) })
      .then(function (res) {
        if (res.ok && res.j.ok) { toast(to === 'authorized' ? '▶ Assinatura ativada' : '⏸ Assinatura desativada'); load(); }
        else { toast((res.j && res.j.error) || 'Falha', true); }
      }).catch(function () { toast('Erro de conexão', true); });
  }

  // ---- excluir ----
  function openDel(id) {
    var s = find(id); if (!s) return;
    state.deleting = id;
    document.getElementById('delNome').textContent = s.nome || s.email;
    document.getElementById('delOverlay').classList.add('open');
  }
  function closeDel() { document.getElementById('delOverlay').classList.remove('open'); state.deleting = null; }
  function excluir() {
    var id = state.deleting; if (!id) return;
    var btn = document.getElementById('btnExcluir');
    btn.disabled = true; btn.textContent = 'Excluindo…';
    api('/api/subscribers/' + encodeURIComponent(id), { method: 'DELETE' })
      .then(function (res) {
        btn.disabled = false; btn.textContent = 'Excluir definitivamente';
        if (res.ok && res.j.ok) { toast('🗑 Inscrito excluído'); closeDel(); load(); }
        else { toast((res.j && res.j.error) || 'Falha ao excluir', true); }
      }).catch(function () { btn.disabled = false; btn.textContent = 'Excluir definitivamente'; toast('Erro de conexão', true); });
  }

  // ---- eventos ----
  document.getElementById('q').addEventListener('input', function (e) {
    state.q = e.target.value.trim();
    clearTimeout(state._t); state._t = setTimeout(load, 220);
  });
  document.getElementById('filtro').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-f]'); if (!b) return;
    state.status = b.getAttribute('data-f');
    this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); });
    load();
  });
  document.getElementById('body').addEventListener('click', function (e) {
    var ed = e.target.closest('[data-edit]'); if (ed) return openEdit(ed.getAttribute('data-edit'));
    var tg = e.target.closest('[data-toggle]'); if (tg) return toggle(tg.getAttribute('data-toggle'), tg.getAttribute('data-to'));
    var dl = e.target.closest('[data-del]'); if (dl) return openDel(dl.getAttribute('data-del'));
  });
  document.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', closeEdit); });
  document.querySelectorAll('[data-close-del]').forEach(function (b) { b.addEventListener('click', closeDel); });
  document.getElementById('editOverlay').addEventListener('click', function (e) { if (e.target === this) closeEdit(); });
  document.getElementById('delOverlay').addEventListener('click', function (e) { if (e.target === this) closeDel(); });
  document.getElementById('btnSalvar').addEventListener('click', salvar);
  document.getElementById('btnExcluir').addEventListener('click', excluir);

  load();
})();
