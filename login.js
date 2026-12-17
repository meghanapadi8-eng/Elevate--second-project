(() => {
  let mode = 'login';
  const $=id=>document.getElementById(id), form=$('authForm'), alert=$('authAlert');
  const googleButton=document.createElement('button');
  googleButton.className='btn btn-outline-secondary w-100 google-auth'; googleButton.type='button'; googleButton.disabled=true;
  googleButton.innerHTML='<i class="bi bi-google me-2" aria-hidden="true"></i><span>Checking Google sign-in…</span>';
  form.before(googleButton);
  const divider=document.createElement('div'); divider.className='auth-divider'; divider.setAttribute('aria-hidden','true'); divider.innerHTML='<span>or use email</span>'; form.before(divider);
  const setAlert=(msg,type='danger')=>{alert.className=`alert alert-${type}`;alert.textContent=msg;alert.classList.remove('d-none');};
  const clearAlert=()=>alert.classList.add('d-none');
  async function exchangeGoogleResult(){
    const params=new URLSearchParams(location.hash.slice(1));
    const error=params.get('oauth_error'), code=params.get('oauth_exchange');
    if(!error&&!code)return;
    history.replaceState(null,'',location.pathname+location.search);
    if(error){setAlert(error);return;}
    try{const response=await ElevateAuth.request('/auth/google/exchange',{method:'POST',body:JSON.stringify({code})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Google sign-in could not be completed.');ElevateAuth.setSession(data);location.href='dashboard.html';}
    catch(err){setAlert(err.message||'Google sign-in could not be completed.');}
  }
  async function configureGoogle(){
    try{const response=await ElevateAuth.request('/auth/google/status');const data=await response.json();googleButton.disabled=!data.enabled;googleButton.querySelector('span').textContent=data.enabled?'Continue with Google':'Google sign-in is not configured';}
    catch{googleButton.disabled=true;googleButton.querySelector('span').textContent='Google sign-in is unavailable';}
  }
  googleButton.addEventListener('click',async()=>{googleButton.disabled=true;try{const response=await ElevateAuth.request('/auth/google/start',{method:'POST',body:JSON.stringify({mode:'login'})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Could not start Google sign-in.');location.assign(data.authorization_url);}catch(err){setAlert(err.message||'Could not start Google sign-in.');googleButton.disabled=false;}});
  const setMode=(nextMode)=>{
    mode = nextMode;
    const isSignup = nextMode === 'signup';
    const isForgot = nextMode === 'forgot';
    $('nameField').classList.toggle('d-none', !isSignup);
    $('passwordField').classList.toggle('d-none', isForgot);
    $('forgotPasswordBtn').classList.toggle('d-none', isForgot);
    $('formTitle').textContent = isForgot ? 'Reset your password' : (isSignup ? 'Create your Elevate account' : 'Welcome back');
    $('formSubtitle').textContent = isForgot ? 'Enter your email to receive a reset link.' : (isSignup ? 'Save your career workspace across sessions.' : 'Sign in to keep your career workspace synced.');
    $('submitBtn').innerHTML = isForgot ? '<i class="bi bi-envelope-arrow-up me-1"></i> Send reset link' : (isSignup ? '<i class="bi bi-person-plus me-1"></i> Create account' : '<i class="bi bi-box-arrow-in-right me-1"></i> Sign in');
    $('switchText').textContent = isForgot ? 'Remembered your password?' : (isSignup ? 'Already have an account?' : 'New to Elevate?');
    $('switchMode').textContent = isForgot ? 'Back to sign in' : (isSignup ? 'Sign in' : 'Create an account');
    if (isForgot) {
      $('password').removeAttribute('required');
      $('password').value = '';
    } else {
      $('password').setAttribute('required', 'required');
      if (!isSignup) $('name').value = '';
    }
    clearAlert();
  };

  $('switchMode').addEventListener('click',()=>{
    const nextMode = mode === 'signup' ? 'login' : (mode === 'forgot' ? 'login' : 'signup');
    setMode(nextMode);
  });

  $('forgotPasswordBtn').addEventListener('click',()=>setMode('forgot'));

  $('togglePassword').addEventListener('click',()=>{
    const password = $('password');
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    $('togglePassword').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    $('togglePassword').setAttribute('aria-pressed', String(show));
    $('togglePassword').innerHTML = `<i class="bi ${show ? 'bi-eye-slash' : 'bi-eye'}" aria-hidden="true"></i>`;
  });

  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const emailValue = $('email').value.trim();
    const passwordValue = $('password').value;

    if (mode === 'forgot') {
      if (!emailValue || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) {
        setAlert('Please enter a valid email address.', 'danger');
        return;
      }
    } else {
      if (!form.checkValidity()) {
        form.classList.add('was-validated');
        return;
      }
    }

    const btn=$('submitBtn');
    btn.disabled=true;
    btn.innerHTML='<span class="spinner-border spinner-border-sm me-2"></span> Please wait';

    try {
      const endpoint = mode === 'signup' ? '/auth/register' : (mode === 'forgot' ? '/auth/forgot-password' : '/auth/login');
      const payload = { email: emailValue };
      if (mode !== 'forgot') {
        payload.password = passwordValue;
        if (mode === 'signup') payload.name = $('name').value.trim();
      }

      const r = await ElevateAuth.request(endpoint, { method: 'POST', body: JSON.stringify(payload) });
      const raw = await r.text();
      let data = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { throw new Error('The Python API returned an invalid response. Make sure the Elevate backend is running.'); }

      if (!r.ok) {
        const msg = data.error || `Server error (${r.status})`;
        if (msg.toLowerCase().includes('too many requests')) {
          throw new Error('Too many requests. Please wait a moment and try again.');
        }
        throw new Error(msg);
      }

      if (mode === 'forgot') {
        setMode('login');
        setAlert(data.message || 'If that email belongs to an account, reset instructions will arrive shortly.', 'success');
        $('email').value = emailValue;
        return;
      }

      if (!data.token || !data.user) throw new Error('The account service returned an incomplete response. Check that the Python API is running.');
      ElevateAuth.setSession(data);
      location.href='dashboard.html';
    } catch (err) {
      let msg = err.message || 'Unable to connect to the account service.';
      if (err instanceof TypeError && /fetch/i.test(err.message)) {
        if (location.protocol === 'file:') {
          msg = 'This page was opened directly from a file. Serve the website through XAMPP/Apache or another local web server.';
        } else if (location.port && location.port !== '80' && location.port !== '443') {
          msg = `Could not connect to the Python API at ${ElevateAuth.url('/health')}. Start the backend with the documented Uvicorn command.`;
        } else {
          msg = 'Cannot reach the Elevate Python backend. Start it with the documented Uvicorn command and retry.';
        }
      }
      setAlert(msg, 'danger');
    } finally {
      btn.disabled=false;
      btn.innerHTML = mode === 'forgot' ? '<i class="bi bi-envelope-arrow-up me-1"></i> Send reset link' : (mode === 'signup' ? '<i class="bi bi-person-plus me-1"></i> Create account' : '<i class="bi bi-box-arrow-in-right me-1"></i> Sign in');
    }
  });

  setMode('login');
  exchangeGoogleResult();
  configureGoogle();
})();
