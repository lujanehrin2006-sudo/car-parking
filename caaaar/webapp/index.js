const express = require('express');
const path = require('path');
const Database = require('better-sqlite3');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const DB_FILE = path.join(__dirname, 'data.db');
const INIT_SQL = fs.readFileSync(path.join(__dirname, 'db', 'init_sqlite.sql'), 'utf8');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Simple request logger
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
  next();
});

// Initialize DB
const db = new Database(DB_FILE);
// Run init SQL
db.exec(INIT_SQL);

// Load sample data if empty
const count = db.prepare('SELECT COUNT(*) as c FROM parking_lots').get().c;
if (count === 0) {
  const sample = fs.readFileSync(path.join(__dirname, 'db', 'sample_data.sql'), 'utf8');
  db.exec(sample);
  console.log('Sample data loaded');
}

// Ensure sample users have a password_hash (set to "password" for demo only)
const setPwdStmt = db.prepare('UPDATE users SET password_hash = ? WHERE email = ? AND (password_hash IS NULL OR password_hash = "")');
const demoHash = bcrypt.hashSync('password', 10);
setPwdStmt.run(demoHash, 'alice@example.com');
setPwdStmt.run(demoHash, 'bob@example.com');

// Helper: check availability for a spot between times (ISO strings)
function isSpotAvailable(spotId, start, end) {
  const sql = `SELECT COUNT(*) as c FROM reservations r WHERE r.parking_spot_id = ? AND r.status IN ('booked','checked_in') AND NOT (r.end_time <= ? OR r.start_time >= ?)`;
  const row = db.prepare(sql).get(spotId, start, end);
  return row.c === 0;
}

// Auth helpers
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-this';
function generateToken(user) {
  const payload = { id: user.id, email: user.email };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '6h' });
}

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'missing auth' });
  const token = auth.slice('Bearer '.length);
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (err) {
    res.status(401).json({ error: 'invalid token' });
  }
}

// API: list lots
app.get('/api/lots', (req, res) => {
  const rows = db.prepare('SELECT * FROM parking_lots').all();
  res.json(rows);
});

// API: list spots for a lot
app.get('/api/lots/:lotId/spots', (req, res) => {
  const { lotId } = req.params;
  const rows = db.prepare('SELECT * FROM parking_spots WHERE parking_lot_id = ? AND is_active = 1').all(lotId);
  res.json(rows);
});

// API: check availability for a spot
app.get('/api/spots/:spotId/availability', (req, res) => {
  const { spotId } = req.params;
  const { start, end } = req.query;
  if (!start || !end) return res.status(400).json({ error: 'start and end query params required (ISO format)' });
  const ok = isSpotAvailable(spotId, start, end);
  res.json({ available: ok });
});

// API: create reservation (body: vehicle_id, spot_id, start_time, end_time)
app.post('/api/reservations', (req, res) => {
  try {
    const { vehicle_id, parking_spot_id, start_time, end_time } = req.body;
    if (!vehicle_id || !parking_spot_id || !start_time || !end_time) return res.status(400).json({ error: 'vehicle_id, parking_spot_id, start_time, end_time required' });
    if (!(new Date(start_time) < new Date(end_time))) return res.status(400).json({ error: 'start_time must be before end_time' });

    if (!isSpotAvailable(parking_spot_id, start_time, end_time)) return res.status(409).json({ error: 'spot not available' });

    // Ensure vehicle exists
    const vehicle = db.prepare('SELECT id, user_id FROM vehicles WHERE id = ?').get(vehicle_id);
    if (!vehicle) return res.status(400).json({ error: 'vehicle not found' });
    // Ensure spot exists and is active
    const spot = db.prepare('SELECT id, parking_lot_id, is_active FROM parking_spots WHERE id = ?').get(parking_spot_id);
    if (!spot) return res.status(400).json({ error: 'parking spot not found' });
    if (!spot.is_active) return res.status(400).json({ error: 'parking spot not active' });

  const id = uuidv4();
  console.log('Inserting reservation', { id, vehicle_id, parking_spot_id, start_time, end_time });
  const stmt = db.prepare(`INSERT INTO reservations (id, vehicle_id, parking_spot_id, start_time, end_time, status) VALUES (?,?,?,?,?,?)`);
  stmt.run(id, vehicle_id, parking_spot_id, start_time, end_time, 'booked');
    const row = db.prepare('SELECT * FROM reservations WHERE id = ?').get(id);
    res.status(201).json(row);
  } catch (err) {
    console.error('Error creating reservation:', err && err.message ? err.message : err);
    // surface common constraint errors
    if (err && err.message && err.message.toLowerCase().includes('constraint')) {
      return res.status(400).json({ error: 'constraint_error', message: err.message });
    }
    res.status(500).json({ error: 'internal_server_error' });
  }
});

// API: list reservations for a vehicle
app.get('/api/vehicles/:vehicleId/reservations', (req, res) => {
  const { vehicleId } = req.params;
  const rows = db.prepare('SELECT * FROM reservations WHERE vehicle_id = ? ORDER BY start_time DESC').all(vehicleId);
  res.json(rows);
});

// API: register
app.post('/api/auth/register', (req, res) => {
  try {
    const { email, password, full_name } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'email and password required' });
    const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (existing) return res.status(409).json({ error: 'email already exists' });
    const id = uuidv4();
    const hash = bcrypt.hashSync(password, 10);
    db.prepare('INSERT INTO users (id,email,password_hash,full_name,created_at) VALUES (?,?,?,?,datetime("now"))').run(id, email, hash, full_name || null);
    const user = db.prepare('SELECT id,email,full_name FROM users WHERE id = ?').get(id);
    const token = generateToken(user);
    res.status(201).json({ user, token });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'internal_server_error' });
  }
});

// API: login
app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'email and password required' });
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !user.password_hash) return res.status(401).json({ error: 'invalid credentials' });
    if (!bcrypt.compareSync(password, user.password_hash)) return res.status(401).json({ error: 'invalid credentials' });
    const u = { id: user.id, email: user.email, full_name: user.full_name };
    const token = generateToken(u);
    res.json({ user: u, token });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'internal_server_error' });
  }
});

// API: current user
app.get('/api/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id,email,full_name,phone,created_at FROM users WHERE id = ?').get(req.user.id);
  res.json(user);
});

// API: cancel reservation
app.post('/api/reservations/:id/cancel', (req, res) => {
  const { id } = req.params;
  // Only allow cancel if the reservation belongs to the authenticated user's vehicle or the user created reservation
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'auth required' });
  try {
    const payload = jwt.verify(authHeader.slice('Bearer '.length), JWT_SECRET);
    const info = db.prepare('SELECT r.*, v.user_id FROM reservations r JOIN vehicles v ON v.id = r.vehicle_id WHERE r.id = ?').get(id);
    if (!info) return res.status(404).json({ error: 'reservation not found' });
    if (info.user_id !== payload.id) return res.status(403).json({ error: 'not allowed' });
    if (info.status === 'cancelled') return res.status(400).json({ error: 'already cancelled' });
    db.prepare('UPDATE reservations SET status = ?, updated_at = datetime("now") WHERE id = ?').run('cancelled', id);
    res.json({ ok: true });
  } catch (err) {
    return res.status(401).json({ error: 'invalid token' });
  }
});

// API: list current user's reservations (auth required)
app.get('/api/my/reservations', authMiddleware, (req, res) => {
  const sql = `SELECT r.*, v.license_plate, p.spot_number, p.level, p.type, pl.name as lot_name
               FROM reservations r
               JOIN vehicles v ON v.id = r.vehicle_id
               JOIN parking_spots p ON p.id = r.parking_spot_id
               JOIN parking_lots pl ON pl.id = p.parking_lot_id
               WHERE v.user_id = ?
               ORDER BY r.start_time DESC`;
  const rows = db.prepare(sql).all(req.user.id);
  res.json(rows);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server started on http://localhost:${PORT}`));
