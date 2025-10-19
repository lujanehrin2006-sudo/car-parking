document.getElementById('loginBtn').addEventListener('click', async ()=>{
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const msg = document.getElementById('loginMsg');
  msg.textContent = 'Logging in...';
  try {
    const res = await fetch('/api/auth/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ email, password }) });
    const data = await res.json();
    if (!res.ok) { msg.textContent = 'Error: ' + (data.error||JSON.stringify(data)); return; }
    localStorage.setItem('token', data.token);
    msg.textContent = 'Logged in. Token stored.';
    setTimeout(()=>location.href='/',500);
  } catch (err) { msg.textContent = 'Network error: ' + err.message }
});

document.getElementById('regBtn').addEventListener('click', async ()=>{
  const email = document.getElementById('regEmail').value.trim();
  const password = document.getElementById('regPassword').value;
  const full_name = document.getElementById('regName').value.trim();
  const msg = document.getElementById('regMsg');
  msg.textContent = 'Registering...';
  try {
    const res = await fetch('/api/auth/register', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ email, password, full_name }) });
    const data = await res.json();
    if (!res.ok) { msg.textContent = 'Error: ' + (data.error||JSON.stringify(data)); console.error('Register failed', data); return; }
    localStorage.setItem('token', data.token);
    msg.textContent = 'Registered and logged in.';
    setTimeout(()=>location.href='/',500);
  } catch (err) { msg.textContent = 'Network error: ' + err.message }
});
