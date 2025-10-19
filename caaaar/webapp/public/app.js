async function fetchLots() {
  const res = await fetch('/api/lots');
  const lots = await res.json();
  const container = document.getElementById('lotsList');
  container.innerHTML = '';
  for (const lot of lots) {
    const div = document.createElement('div');
    div.className = 'lot';
    div.innerHTML = `<strong>${lot.name}</strong><div>${lot.address || ''}</div><div>Capacity: ${lot.capacity}</div><div><button data-lot='${lot.id}' class='loadSpots'>Load spots</button><div class='spots'></div></div>`;
    container.appendChild(div);
  }
  document.querySelectorAll('.loadSpots').forEach(btn => btn.addEventListener('click', async (e)=>{
    const lotId = btn.getAttribute('data-lot');
    const spotsRes = await fetch(`/api/lots/${lotId}/spots`);
    const spotsJson = await spotsRes.json();
    const spotsDiv = btn.parentElement.querySelector('.spots');
    spotsDiv.innerHTML = '<ul>' + spotsJson.map(s=>`<li>${s.spot_number} (${s.type}) — id: ${s.id}</li>`).join('') + '</ul>';
  }));
}

document.getElementById('createBtn').addEventListener('click', async ()=>{
  const vehicle_id = document.getElementById('vehicleId').value.trim();
  const parking_spot_id = document.getElementById('spotId').value.trim();
  const startVal = document.getElementById('startTime').value;
  const endVal = document.getElementById('endTime').value;
  const start_time = startVal ? new Date(startVal) : null;
  const end_time = endVal ? new Date(endVal) : null;
  const resDiv = document.getElementById('reserveResult');
  // client-side validation
  if (!vehicle_id || !parking_spot_id) { resDiv.textContent = 'Vehicle ID and Spot ID are required'; return; }
  if (!start_time || !end_time || !(start_time < end_time)) { resDiv.textContent = 'Please provide valid start and end times (start before end)'; return; }
  resDiv.textContent = 'Creating...';
  try {
    const headers = {'Content-Type':'application/json'};
    const token = localStorage.getItem('token');
    if (token) headers['Authorization'] = 'Bearer ' + token;
    // convert to ISO strings in UTC
    const payload = { vehicle_id, parking_spot_id, start_time: start_time.toISOString(), end_time: end_time.toISOString() };
    const res = await fetch('/api/reservations', { method: 'POST', headers, body: JSON.stringify(payload) });
  const data = await res.json();
  if (res.ok) resDiv.textContent = 'Created reservation: ' + JSON.stringify(data);
  else resDiv.textContent = 'Error: ' + (data && data.error ? (data.error + (data.message ? (': '+data.message) : '')) : JSON.stringify(data));
    if (res.ok) {
      // refresh bookings
      loadBookings();
    }
  } catch (err) {
    console.error('Reservation create error', err);
    resDiv.textContent = 'Network error: ' + err.message;
  }
});

// Bootstrap
fetchLots();

// User & bookings
async function getMe() {
  const token = localStorage.getItem('token');
  if (!token) return null;
  const res = await fetch('/api/me', { headers: { Authorization: 'Bearer ' + token } });
  if (!res.ok) { localStorage.removeItem('token'); return null; }
  return await res.json();
}

async function loadUserPanel() {
  const user = await getMe();
  const panel = document.getElementById('userPanel');
  if (!user) { panel.innerHTML = '<a href="/login.html">Sign in / Register</a>'; return; }
  panel.innerHTML = `<div>Hi, ${user.full_name || user.email} <button id="logoutBtn">Logout</button></div>`;
  document.getElementById('logoutBtn').addEventListener('click', ()=>{ localStorage.removeItem('token'); location.reload(); });
}

async function loadBookings() {
  const token = localStorage.getItem('token');
  const list = document.getElementById('bookingsList');
  if (!token) { list.textContent = '(Sign in to see your bookings)'; return; }
  const res = await fetch('/api/my/reservations', { headers: { Authorization: 'Bearer ' + token } });
  if (!res.ok) { list.textContent = 'Unable to load bookings'; return; }
  const rows = await res.json();
  if (!rows.length) { list.innerHTML = '<div>No bookings yet</div>'; return; }
  list.innerHTML = '<ul>' + rows.map(r=>{
    return `<li style="margin-bottom:.6rem"><strong>${r.lot_name} / ${r.spot_number}</strong> (${r.type})<br/>${new Date(r.start_time).toLocaleString()} -> ${new Date(r.end_time).toLocaleString()}<br/>Vehicle: ${r.license_plate} — Status: ${r.status} ${r.status !== 'cancelled' ? `<button data-id='${r.id}' class='cancelBtn'>Cancel</button>` : ''}</li>`;
  }).join('') + '</ul>';
  document.querySelectorAll('.cancelBtn').forEach(btn=>btn.addEventListener('click', async ()=>{
    const id = btn.getAttribute('data-id');
    const res = await fetch(`/api/reservations/${id}/cancel`, { method: 'POST', headers: { Authorization: 'Bearer ' + token } });
    if (res.ok) { loadBookings(); } else { const d = await res.json().catch(()=>null); console.error('Cancel failed', d); alert('Failed to cancel: ' + (d && d.error)); }
  }));
}

// initialize user panel and bookings
// set sensible defaults for datetime inputs (next hour to +2h)
function setDefaultDateTimes() {
  const start = document.getElementById('startTime');
  const end = document.getElementById('endTime');
  if (!start || !end) return;
  const now = new Date();
  now.setMinutes(0,0,0);
  const nextHour = new Date(now.getTime() + 60*60*1000);
  const twoHours = new Date(now.getTime() + 2*60*60*1000);
  function toLocalInput(dt) {
    // returns yyyy-MM-ddTHH:mm
    const pad = n=>String(n).padStart(2,'0');
    return `${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
  }
  start.value = toLocalInput(nextHour);
  end.value = toLocalInput(twoHours);
}

setDefaultDateTimes();
loadUserPanel();
loadBookings();
