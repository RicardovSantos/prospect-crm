(function(){
  function byId(id){ return document.getElementById(id); }
  function setBusy(form, busy){
    var button = form.querySelector('button[type="submit"]');
    button.disabled = busy;
    button.textContent = busy ? 'Aguarde…' : button.dataset.label;
  }
  function post(path, body){
    return fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify(body)
    }).then(function(response){
      return response.json().catch(function(){ return {}; }).then(function(data){
        return {ok: response.ok, data: data};
      });
    });
  }
  function enterApp(){ window.location.replace('/app'); }
  function errorText(result, fallback){ return result.data && result.data.error ? result.data.error : fallback; }

  document.querySelectorAll('[data-view]').forEach(function(button){
    button.addEventListener('click', function(){
      var register = button.dataset.view === 'register';
      byId('loginView').hidden = register;
      byId('registerView').hidden = !register;
      (register ? byId('registerEmail') : byId('loginEmail')).focus();
    });
  });

  document.querySelectorAll('[data-google]').forEach(function(button){
    button.addEventListener('click', function(){
      if (button.hasAttribute('data-register-google') && !byId('terms').checked) {
        byId('registerError').textContent = 'Aceite os Termos de Uso e a Política de Privacidade para continuar.';
        return;
      }
      window.location.href = '/api/auth/google/start';
    });
  });

  var loginForm = byId('loginForm');
  loginForm.querySelector('button').dataset.label = 'Entrar';
  loginForm.addEventListener('submit', function(event){
    event.preventDefault();
    byId('loginError').textContent = '';
    setBusy(loginForm, true);
    post('/api/login', {email: byId('loginEmail').value.trim(), password: byId('loginPassword').value})
      .then(function(result){ if(result.ok && result.data.ok) return enterApp(); throw new Error(errorText(result, 'E-mail ou senha incorretos.')); })
      .catch(function(error){ byId('loginError').textContent = error.message === 'Failed to fetch' ? 'Erro de conexão.' : error.message; setBusy(loginForm, false); });
  });

  var registerForm = byId('registerForm');
  registerForm.querySelector('button[type="submit"]').dataset.label = 'Criar conta';
  registerForm.addEventListener('submit', function(event){
    event.preventDefault();
    byId('registerError').textContent = '';
    setBusy(registerForm, true);
    post('/api/auth/register', {
      email: byId('registerEmail').value.trim(),
      password: byId('registerPassword').value,
      terms_accepted: byId('terms').checked
    }).then(function(result){ if(result.ok && result.data.ok) return enterApp(); throw new Error(errorText(result, 'Não foi possível criar a conta.')); })
      .catch(function(error){ byId('registerError').textContent = error.message === 'Failed to fetch' ? 'Erro de conexão.' : error.message; setBusy(registerForm, false); });
  });

  var adminForm = byId('adminForm');
  adminForm.querySelector('button').dataset.label = 'Entrar como administrador';
  adminForm.addEventListener('submit', function(event){
    event.preventDefault();
    byId('adminError').textContent = '';
    setBusy(adminForm, true);
    post('/api/login', {password: byId('adminPassword').value})
      .then(function(result){ if(result.ok && result.data.ok) return enterApp(); throw new Error('Senha incorreta.'); })
      .catch(function(error){ byId('adminError').textContent = error.message === 'Failed to fetch' ? 'Erro de conexão.' : error.message; setBusy(adminForm, false); });
  });
})();
