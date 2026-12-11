// Diagnostico temporario: mostra qualquer erro JS nao tratado direto na tela (funciona no
// celular, sem precisar de F12) e manda para o servidor logar. Autocontido (sem depender
// de CSS externo) para funcionar mesmo se algum outro script falhar ao carregar.
// Precisa ser um arquivo externo (nao inline) por causa do CSP (script-src 'self').
(function(){
  var shown = false;
  function showBanner(msg){
    if (shown) return; shown = true;
    var el = document.createElement('div');
    el.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:999999;background:#b91c1c;'
      + 'color:#fff;font:12px/1.4 monospace;padding:10px 12px;white-space:pre-wrap;'
      + 'word-break:break-word;max-height:60vh;overflow:auto;box-shadow:0 2px 8px rgba(0,0,0,.3)';
    el.textContent = '⚠️ Erro JS (mande print disso): ' + msg;
    var close = document.createElement('button');
    close.textContent = '✕ fechar';
    close.style.cssText = 'display:block;margin-top:8px;background:#fff;color:#b91c1c;border:0;'
      + 'border-radius:4px;padding:4px 10px;font-weight:bold';
    close.onclick = function(){ el.remove(); };
    el.appendChild(close);
    if (document.body) document.body.appendChild(el);
    else document.addEventListener('DOMContentLoaded', function(){ document.body.appendChild(el); });
  }
  function report(msg){
    showBanner(msg);
    try {
      fetch('/api/_clienterror', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msg: msg, url: location.href, ua: navigator.userAgent })
      }).catch(function(){});
    } catch (e) {}
  }
  window.addEventListener('error', function(e){
    report((e.message || 'erro desconhecido') + ' @ ' + (e.filename || '?') + ':' + (e.lineno || '?'));
  });
  window.addEventListener('unhandledrejection', function(e){
    report('Promise rejeitada: ' + (e.reason && e.reason.message || e.reason));
  });
})();
