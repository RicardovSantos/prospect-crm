/* Dashboard: carrega métricas e a lista de quem vence em breve. */
(function () {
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
    var d = new Date(iso);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function daysUntil(iso) {
    if (!iso) return null;
    return Math.ceil((new Date(iso) - new Date()) / 86400000);
  }

  function loadMetrics() {
    return fetch('/api/metrics').then(function (r) {
      if (r.status === 401) { location.href = '/login'; return null; }
      return r.json();
    }).then(function (m) {
      if (!m) return;
      document.getElementById('kTotal').textContent = m.total;
      document.getElementById('kAtivos').textContent = m.ativos;
      document.getElementById('kInativos').textContent = m.inativos;
      document.getElementById('kVencendo').textContent = m.vencendo_7d;
      var pct = m.total ? Math.round((m.ativos / m.total) * 100) : 0;
      document.getElementById('heroPct').textContent = pct + '%';
    }).catch(function () { toast('Erro ao carregar métricas', true); });
  }

  function loadSoon() {
    return fetch('/api/subscribers?status=ativo').then(function (r) { return r.json(); })
      .then(function (list) {
        var soon = list.filter(function (s) {
          var d = daysUntil(s.expires_at);
          return d !== null && d >= 0 && d <= 7;
        }).sort(function (a, b) { return new Date(a.expires_at) - new Date(b.expires_at); });
        document.getElementById('soonCount').textContent = soon.length;
        var body = document.getElementById('soonBody');
        if (!soon.length) {
          body.innerHTML = '<tr><td colspan="4"><div class="empty"><div class="em">🎉</div>Ninguém vencendo nos próximos 7 dias.</div></td></tr>';
          return;
        }
        body.innerHTML = soon.map(function (s) {
          var d = daysUntil(s.expires_at);
          return '<tr>' +
            '<td data-label="Nome"><span class="u-nome">' + (esc(s.nome) || '—') + '</span></td>' +
            '<td data-label="E-mail"><span class="u-email">' + esc(s.email) + '</span></td>' +
            '<td data-label="Plano"><span class="u-plano">' + (esc(s.plano) || '—') + '</span></td>' +
            '<td data-label="Vencimento"><span class="due soon">' + fmtDate(s.expires_at) +
            ' · ' + d + 'd</span></td>' +
            '</tr>';
        }).join('');
      }).catch(function () { toast('Erro ao carregar lista', true); });
  }

  loadMetrics();
  loadSoon();
})();
