const LOGO = "/images/logo.png";
document.getElementById('brandLogo').src = LOGO;
function showModule(id){
  document.querySelectorAll('.module').forEach(function(m){ m.classList.toggle('active', m.id==='mod-'+id); });
  document.querySelectorAll('.tabbar button').forEach(function(b){ b.classList.toggle('on', b.dataset.mod===id); });
  if(id==='kanban') renderBoard(); if(id==='dash') renderDashboard();
}
document.querySelectorAll('.tabbar button[data-mod]').forEach(function(b){ b.addEventListener('click', function(){ showModule(b.dataset.mod); }); });



(function(){
  var overlay, resolveReady, currentEmail = '';
  window.cloudReady = new Promise(function(r){ resolveReady = r; });

  function api(path, opts){
    opts = opts || {};
    opts.headers = Object.assign({'Content-Type':'application/json'}, opts.headers || {});
    opts.credentials = 'same-origin';
    return fetch(path, opts);
  }

  // adaptador de storage usado por stGet/stSet (chave -> /api/kv/:key)
  var cloud = {
    get: function(key){
      return api('/api/kv/' + encodeURIComponent(key)).then(function(r){
        if(r.status === 404) return null;
        if(!r.ok) throw new Error('kv get ' + r.status);
        return r.json(); // { value }
      });
    },
    set: function(key, val){
      return api('/api/kv/' + encodeURIComponent(key), {
        method:'PUT', body: JSON.stringify({ value: val })
      }).then(function(r){ if(!r.ok) throw new Error('kv set ' + r.status); return true; });
    },
    delete: function(key){
      // servidor nao tem DELETE de kv: grava value=null (stGet ignora null)
      return api('/api/kv/' + encodeURIComponent(key), {
        method:'PUT', body: JSON.stringify({ value: null })
      }).then(function(){ return true; });
    }
  };

  function showOverlay(show){ if(overlay) overlay.style.display = show ? 'flex' : 'none'; }

  function buildOverlay(){
    overlay = document.createElement('div');
    overlay.id = 'loginOverlay';
    overlay.innerHTML =
      '<div class="login-card">' +
        '<img class="login-logo" src="' + LOGO + '" alt="Prospect CRM">' +

        // Seção: login com email/senha
        '<div id="loginSection">' +
          '<button id="loginGoogleBtn" class="login-google-btn">' +
            '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0">' +
              '<path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.717v2.258h2.908C16.658 14.013 17.64 11.81 17.64 9.2z" fill="#4285F4"/>' +
              '<path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>' +
              '<path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>' +
              '<path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>' +
            '</svg>' +
            'Entrar com Google' +
          '</button>' +
          '<div class="login-divider"><span>ou</span></div>' +
          '<input type="email" id="loginEmail" placeholder="E-mail" autocomplete="email">' +
          '<input type="password" id="loginPass" placeholder="Senha" autocomplete="current-password">' +
          '<button id="loginBtn">Entrar</button>' +
          '<div class="login-err" id="loginErr"></div>' +
          '<p class="login-switch">Não tem conta? <a href="#" id="switchToRegister">Criar conta grátis</a></p>' +
        '</div>' +

        // Seção: criar conta
        '<div id="registerSection" style="display:none">' +
          '<h2 class="login-section-title">Criar conta</h2>' +
          '<button id="registerGoogleBtn" class="login-google-btn">' +
            '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0">' +
              '<path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.717v2.258h2.908C16.658 14.013 17.64 11.81 17.64 9.2z" fill="#4285F4"/>' +
              '<path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>' +
              '<path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>' +
              '<path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>' +
            '</svg>' +
            'Continuar com Google' +
          '</button>' +
          '<div class="login-divider"><span>ou</span></div>' +
          '<input type="email" id="registerEmail" placeholder="E-mail" autocomplete="email">' +
          '<input type="password" id="registerPass" placeholder="Senha (mín. 8 caracteres)" autocomplete="new-password">' +
          '<div style="display:flex;align-items:flex-start;gap:8px;margin:4px 0 2px;font-size:13px;color:var(--muted);line-height:1.5">' +
            '<input type="checkbox" id="termsCheck" style="margin-top:3px;flex-shrink:0;accent-color:#6117C4">' +
            '<label for="termsCheck">Li e aceito os <a href="/termos.html" target="_blank" style="color:#6117C4;font-weight:600">Termos de Uso</a> e a <a href="/privacidade.html" target="_blank" style="color:#6117C4;font-weight:600">Politica de Privacidade</a></label>' +
          '</div>' +
          '<button id="registerBtn">Criar conta</button>' +
          '<div class="login-err" id="registerErr"></div>' +
          '<p class="login-switch">Já tem conta? <a href="#" id="switchToLogin">Entrar</a></p>' +
        '</div>' +

        // Seção: acesso admin (legado)
        '<div id="adminSection" style="display:none">' +
          '<h2 class="login-section-title">Acesso administrativo</h2>' +
          '<input type="password" id="adminPass" placeholder="Senha de administrador" autocomplete="current-password">' +
          '<button id="adminBtn">Entrar</button>' +
          '<div class="login-err" id="adminErr"></div>' +
          '<p class="login-switch"><a href="#" id="switchToMain">← Voltar</a></p>' +
        '</div>' +

        '<p class="login-admin-link" id="adminLinkWrap"><a href="#" id="showAdmin">Acesso administrativo</a></p>' +
      '</div>';

    document.body.appendChild(overlay);

    // Google OAuth
    function goGoogle(){ window.location.href = '/api/auth/google/start'; }
    overlay.querySelector('#loginGoogleBtn').addEventListener('click', goGoogle);
    overlay.querySelector('#registerGoogleBtn').addEventListener('click', function(){
      var tc = overlay.querySelector('#termsCheck');
      var err = overlay.querySelector('#registerErr');
      if(!tc.checked){ err.textContent = 'Aceite os Termos de Uso e a Politica de Privacidade para continuar.'; return; }
      err.textContent = '';
      goGoogle();
    });

    // Alternar seções
    function showSection(name){
      overlay.querySelector('#loginSection').style.display    = name === 'login'    ? '' : 'none';
      overlay.querySelector('#registerSection').style.display = name === 'register' ? '' : 'none';
      overlay.querySelector('#adminSection').style.display    = name === 'admin'    ? '' : 'none';
      overlay.querySelector('#adminLinkWrap').style.display   = name === 'admin'    ? 'none' : '';
    }
    overlay.querySelector('#switchToRegister').addEventListener('click', function(e){ e.preventDefault(); showSection('register'); overlay.querySelector('#registerEmail').focus(); });
    overlay.querySelector('#switchToLogin').addEventListener('click',    function(e){ e.preventDefault(); showSection('login');    overlay.querySelector('#loginEmail').focus(); });
    overlay.querySelector('#showAdmin').addEventListener('click',        function(e){ e.preventDefault(); showSection('admin');    overlay.querySelector('#adminPass').focus(); });
    overlay.querySelector('#switchToMain').addEventListener('click',     function(e){ e.preventDefault(); showSection('login');    overlay.querySelector('#loginEmail').focus(); });

    // Login email+senha
    var loginBtn   = overlay.querySelector('#loginBtn');
    var loginEmail = overlay.querySelector('#loginEmail');
    var loginPass  = overlay.querySelector('#loginPass');
    var loginErr   = overlay.querySelector('#loginErr');
    function submitLogin(){
      loginErr.textContent = '';
      var email = loginEmail.value.trim();
      var pass  = loginPass.value;
      if(!email || !pass){ loginErr.textContent = 'Preencha e-mail e senha.'; return; }
      loginBtn.disabled = true; loginBtn.textContent = 'Entrando...';
      api('/api/login', { method:'POST', body: JSON.stringify({ email: email, password: pass }) })
        .then(function(r){ return r.json().then(function(j){ return { ok:r.ok, j:j }; }); })
        .then(function(res){
          if(res.ok && res.j && res.j.ok){ onAuthed(); }
          else { loginErr.textContent = res.j && res.j.error ? res.j.error : 'E-mail ou senha incorretos.'; loginBtn.disabled = false; loginBtn.textContent = 'Entrar'; }
        })
        .catch(function(){ loginErr.textContent = 'Erro de conexão.'; loginBtn.disabled = false; loginBtn.textContent = 'Entrar'; });
    }
    loginBtn.addEventListener('click', submitLogin);
    loginPass.addEventListener('keydown', function(e){ if(e.key === 'Enter') submitLogin(); });

    // Criar conta
    var registerBtn   = overlay.querySelector('#registerBtn');
    var registerEmail = overlay.querySelector('#registerEmail');
    var registerPass  = overlay.querySelector('#registerPass');
    var registerErr   = overlay.querySelector('#registerErr');
    var termsCheck    = overlay.querySelector('#termsCheck');
    function submitRegister(){
      registerErr.textContent = '';
      var email = registerEmail.value.trim();
      var pass  = registerPass.value;
      if(!email || !pass){ registerErr.textContent = 'Preencha e-mail e senha.'; return; }
      if(!termsCheck.checked){ registerErr.textContent = 'Aceite os Termos de Uso e a Politica de Privacidade para continuar.'; return; }
      registerBtn.disabled = true; registerBtn.textContent = 'Criando conta...';
      api('/api/auth/register', { method:'POST', body: JSON.stringify({ email: email, password: pass, terms_accepted: true }) })
        .then(function(r){ return r.json().then(function(j){ return { ok:r.ok, j:j }; }); })
        .then(function(res){
          if(res.ok && res.j && res.j.ok){ onAuthed(); }
          else { registerErr.textContent = res.j && res.j.error ? res.j.error : 'Erro ao criar conta.'; registerBtn.disabled = false; registerBtn.textContent = 'Criar conta'; }
        })
        .catch(function(){ registerErr.textContent = 'Erro de conexão.'; registerBtn.disabled = false; registerBtn.textContent = 'Criar conta'; });
    }
    registerBtn.addEventListener('click', submitRegister);
    registerPass.addEventListener('keydown', function(e){ if(e.key === 'Enter') submitRegister(); });

    // Admin (legado — senha única)
    var adminBtn  = overlay.querySelector('#adminBtn');
    var adminPass = overlay.querySelector('#adminPass');
    var adminErr  = overlay.querySelector('#adminErr');
    function submitAdmin(){
      adminErr.textContent = '';
      var pass = adminPass.value;
      adminBtn.disabled = true; adminBtn.textContent = 'Entrando...';
      api('/api/login', { method:'POST', body: JSON.stringify({ password: pass }) })
        .then(function(r){ return r.json().then(function(j){ return { ok:r.ok, j:j }; }); })
        .then(function(res){
          if(res.ok && res.j && res.j.ok){ onAuthed(); }
          else { adminErr.textContent = 'Senha incorreta.'; adminBtn.disabled = false; adminBtn.textContent = 'Entrar'; adminPass.focus(); adminPass.select(); }
        })
        .catch(function(){ adminErr.textContent = 'Erro de conexão.'; adminBtn.disabled = false; adminBtn.textContent = 'Entrar'; });
    }
    adminBtn.addEventListener('click', submitAdmin);
    adminPass.addEventListener('keydown', function(e){ if(e.key === 'Enter') submitAdmin(); });
  }

  function onAuthed(){
    showOverlay(false);
    window.storage = cloud;
    var lo = document.getElementById('btnLogout'); if(lo) lo.style.display = '';

    // 'active' cobre assinante pago E conta no teste grátis (o servidor decide, não o front).
    api('/api/subscriptions/status').then(function(r){ return r.json(); }).then(function(sub){
      if(!sub || !sub.active){ showPlans(sub); return; }
      showTrialBar(sub);
      cloud.get('onboarding_done').then(function(kv){
        if(!kv || kv.value !== 'true'){ showOnboarding(); return; }
        resolveReady();
      }).catch(function(){ resolveReady(); });
    }).catch(function(){ resolveReady(); });
  }

  // Aviso do teste grátis no topo do app: mostra quanto falta e leva para os planos.
  // Só aparece para quem está em teste — assinante pago não vê nada.
  function showTrialBar(sub){
    var bar = document.getElementById('trialBar');
    if(!bar || !sub || sub.status !== 'trial') return;
    var txt = document.getElementById('trialBarText');
    if(txt){
      txt.textContent = sub.trialDaysLeft === 1
        ? '⏳ Último dia do seu teste grátis.'
        : '⏳ Teste grátis: faltam ' + sub.trialDaysLeft + ' dias.';
    }
    var btn = document.getElementById('trialBarBtn');
    if(btn) btn.addEventListener('click', function(){ showPlans(sub); });
    bar.style.display = 'flex';
  }

  // Chamada em duas situações: sem acesso (bloqueio) ou a pedido de quem está no teste e
  // quer assinar antes do fim. plansBound evita ligar os handlers duas vezes na segunda.
  var plansBound = false;
  function showPlans(sub){
    // Quem ainda tem acesso pode fechar e voltar ao app; para quem está bloqueado, não há
    // botão de fechar (a tela de planos é o fim da linha até assinar).
    var btnClose = document.getElementById('plansClose');
    if(btnClose && sub && sub.active) btnClose.style.display = 'block';

    // Teste vencido: troca o discurso de boas-vindas pela cobrança.
    if(sub && sub.status === 'trial' && !sub.active){
      var elTitle = document.getElementById('plansTitle');
      var elSub   = document.getElementById('plansSub');
      if(elTitle) elTitle.textContent = 'Seu teste grátis terminou.';
      if(elSub) elSub.innerHTML = 'Seus leads, contratos e mensagens continuam salvos. Escolha um plano para voltar a usar o Prospect CRM — a partir de <strong>menos de R$&nbsp;1 por dia</strong>.';
    }

    var el = document.getElementById('plansOverlay');
    if(el){
      /* força reflow antes de exibir para garantir scrollTop=0 */
      el.style.display = 'flex';
      el.style.overflow = 'hidden';
      el.scrollTop = 0;
      el.style.overflow = '';
    }

    if(plansBound) return;   // handlers abaixo só podem ser ligados uma vez
    plansBound = true;

    if(btnClose) btnClose.addEventListener('click', function(){
      if(el){ el.scrollTop = 0; el.style.display = 'none'; }
    });

    var bm = document.getElementById('btnCheckoutMensal');
    var ba = document.getElementById('btnCheckoutAnual');
    if(bm) bm.addEventListener('click', function(){ startCheckout('mensal'); });
    if(ba) ba.addEventListener('click', function(){ startCheckout('anual'); });

    var pm = document.getElementById('btnPixMensal');
    var pa = document.getElementById('btnPixAnual');
    if(pm) pm.addEventListener('click', function(){ startCheckoutAvulso('mensal'); });
    if(pa) pa.addEventListener('click', function(){ startCheckoutAvulso('anual'); });

    if(currentEmail){
      var bar = document.getElementById('plansAccountBar');
      var emailEl = document.getElementById('plansEmail');
      if(bar) bar.style.display = 'flex';
      if(emailEl) emailEl.textContent = currentEmail;
    }

    var btnLo = document.getElementById('btnLogoutPlans');
    if(btnLo) btnLo.addEventListener('click', function(){
      api('/api/logout', { method:'POST' }).then(function(){ location.reload(); })
        .catch(function(){ location.reload(); });
    });

    var btnVerify = document.getElementById('btnVerifyPayment');
    if(btnVerify) btnVerify.addEventListener('click', function(){
      var loading = document.getElementById('plansLoading');
      if(loading){ loading.style.display = 'block'; loading.textContent = 'Verificando…'; }
      api('/api/subscriptions/status').then(function(r){ return r.json(); }).then(function(sub){
        if(sub && sub.status === 'authorized'){
          if(el){ el.scrollTop = 0; el.style.display = 'none'; }
          cloud.get('onboarding_done').then(function(kv){
            if(!kv || kv.value !== 'true'){ showOnboarding(); return; }
            resolveReady();
          }).catch(function(){ resolveReady(); });
        } else {
          if(loading){ loading.textContent = 'Pagamento ainda não confirmado. Aguarde alguns instantes e tente novamente.'; }
        }
      }).catch(function(){
        if(loading){ loading.textContent = 'Erro de conexão. Tente novamente.'; }
      });
    });
  }

  function startCheckout(plano){
    var loading = document.getElementById('plansLoading');
    if(loading){ loading.style.display = 'block'; loading.textContent = 'Redirecionando para o pagamento…'; }
    api('/api/subscriptions/checkout', { method:'POST', body: JSON.stringify({ plano: plano }) })
      .then(function(r){ return r.json(); }).then(function(data){
        if(data.init_point){ window.location.href = data.init_point; }
        else if(loading){ loading.textContent = 'Erro ao iniciar pagamento. Tente novamente.'; }
      }).catch(function(){
        if(loading){ loading.textContent = 'Erro de conexão. Tente novamente.'; }
      });
  }

  // Pagamento avulso (Pix/boleto): mesmo redirect, rota diferente. É pagamento único —
  // após confirmar, o usuário usa "Já paguei, verificar" (o polling de status vale p/ os dois).
  function startCheckoutAvulso(plano){
    var loading = document.getElementById('plansLoading');
    if(loading){ loading.style.display = 'block'; loading.textContent = 'Redirecionando para o Pix/Boleto…'; }
    api('/api/subscriptions/checkout-avulso', { method:'POST', body: JSON.stringify({ plano: plano }) })
      .then(function(r){ return r.json(); }).then(function(data){
        if(data.init_point){ window.location.href = data.init_point; }
        else if(loading){ loading.textContent = 'Erro ao iniciar pagamento. Tente novamente.'; }
      }).catch(function(){
        if(loading){ loading.textContent = 'Erro de conexão. Tente novamente.'; }
      });
  }

  var selectedProfile = null;

  function showOnboarding(){
    var el = document.getElementById('onbOverlay');
    if(el) el.style.display = 'flex';
    var next1 = document.getElementById('onbNext1');
    var profNext = document.getElementById('onbProfileNext');
    var profSkip = document.getElementById('onbProfileSkip');
    var keySkip = document.getElementById('onbKeySkip');
    var btnTest = document.getElementById('onbBtnTestKey');
    var btnFin = document.getElementById('onbBtnFinish');
    renderOnbProfiles();
    if(next1) next1.addEventListener('click', function(){ onbGoTo(2); });
    if(profNext) profNext.addEventListener('click', function(){
      if(selectedProfile && window.enSetProfile){ window.enSetProfile(selectedProfile); }
      onbGoTo(3);
    });
    if(profSkip) profSkip.addEventListener('click', function(){ onbGoTo(3); });
    if(keySkip) keySkip.addEventListener('click', function(){ onbGoTo(4); });
    if(btnTest) btnTest.addEventListener('click', function(){ onbTestKey(); });
    if(btnFin) btnFin.addEventListener('click', function(){ onbFinish(); });
  }

  function renderOnbProfiles(){
    var grid = document.getElementById('onbProfiles');
    if(!grid || typeof PROFILES === 'undefined') return;
    grid.innerHTML = PROFILES.map(function(p){
      return '<div class="onb-prof-card" data-id="' + p.id + '">'
        + '<div class="onb-prof-ic">' + p.icon + '</div>'
        + '<div class="onb-prof-name">' + p.name + '</div>'
        + '<div class="onb-prof-desc">' + p.desc + '</div>'
        + '</div>';
    }).join('');
    grid.querySelectorAll('.onb-prof-card').forEach(function(card){
      card.addEventListener('click', function(){
        grid.querySelectorAll('.onb-prof-card').forEach(function(c){ c.classList.remove('sel'); });
        card.classList.add('sel');
        selectedProfile = card.getAttribute('data-id');
      });
    });
  }

  function onbGoTo(step){
    [1,2,3,4].forEach(function(n){
      var el = document.getElementById('onbStep' + n);
      if(el) el.style.display = (n === step ? 'block' : 'none');
    });
    if(step === 4 && selectedProfile && typeof PROFILES !== 'undefined'){
      var p = PROFILES.filter(function(x){ return x.id === selectedProfile; })[0];
      var t = document.getElementById('onbDoneTitle');
      if(p && t) t.textContent = 'Tudo pronto, ' + p.name + '!';
    }
  }

  function onbTestKey(){
    var input = document.getElementById('onbKeyInput');
    var msg   = document.getElementById('onbKeyMsg');
    var btn   = document.getElementById('onbBtnTestKey');
    if(!input || !msg || !btn) return;
    var key = input.value.trim();
    if(!key){ msg.textContent = 'Cole sua chave acima.'; msg.className = 'onb-msg onb-msg--err'; return; }
    btn.disabled = true; btn.textContent = 'Testando…';
    msg.textContent = ''; msg.className = 'onb-msg';
    api('/api/places-key', { method:'PUT', body: JSON.stringify({ key: key }) })
      .then(function(r){ return r.json().then(function(j){ return { ok:r.ok, j:j }; }); })
      .then(function(res){
        btn.disabled = false; btn.textContent = 'Testar e Salvar';
        if(res.ok && res.j.ok){
          msg.textContent = '✅ Chave funcionando! Encontramos ' + res.j.count + ' resultado(s).';
          msg.className = 'onb-msg onb-msg--ok';
          setTimeout(function(){ onbGoTo(4); }, 1400);
        } else {
          msg.textContent = '🚫 ' + (res.j.error || 'Chave inválida') + '. Verifique se ativou a Places API (New).';
          msg.className = 'onb-msg onb-msg--err';
        }
      })
      .catch(function(){ btn.disabled = false; btn.textContent = 'Testar e Salvar';
        msg.textContent = 'Erro de conexão.'; msg.className = 'onb-msg onb-msg--err'; });
  }

  function onbFinish(){
    cloud.set('onboarding_done', 'true').catch(function(){});
    var el = document.getElementById('onbOverlay');
    if(el) el.style.display = 'none';
    resolveReady();
  }

  function bindLogout(){
    var lo = document.getElementById('btnLogout');
    if(!lo) return;
    lo.addEventListener('click', function(){
      api('/api/logout', { method:'POST' }).then(function(){ location.reload(); })
        .catch(function(){ location.reload(); });
    });
  }

  document.addEventListener('DOMContentLoaded', function(){
    buildOverlay();
    bindLogout();
    showOverlay(true);
    api('/api/me').then(function(r){ return r.json(); }).then(function(j){
      if(j && j.auth){ if(j.email) currentEmail = j.email; onAuthed(); }
      else { showOverlay(true); var p = document.getElementById('loginPass'); if(p) p.focus(); }
    }).catch(function(){ showOverlay(true); });
  });
})();

window.appIcons = function(){ if(window.lucide) lucide.createIcons(); };

document.getElementById('btnHelp').addEventListener('click', function(e){
  e.preventDefault();
  window.open('/help.html', '_blank');
});

