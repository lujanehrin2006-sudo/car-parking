-- SQLite initialization SQL for car parking reservation (simplified)
-- Use TEXT for uuids; generate them in app with uuid library.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    full_name TEXT,
    phone TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS vehicles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    license_plate TEXT NOT NULL,
    make TEXT,
    model TEXT,
    color TEXT,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, license_plate),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS parking_lots (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    address TEXT,
    capacity INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS parking_spots (
    id TEXT PRIMARY KEY,
    parking_lot_id TEXT NOT NULL,
    spot_number TEXT NOT NULL,
    level TEXT,
    type TEXT NOT NULL DEFAULT 'regular',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(parking_lot_id, spot_number),
    FOREIGN KEY(parking_lot_id) REFERENCES parking_lots(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reservations (
    id TEXT PRIMARY KEY,
    vehicle_id TEXT NOT NULL,
    parking_spot_id TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'booked',
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    CHECK (start_time < end_time),
    FOREIGN KEY(vehicle_id) REFERENCES vehicles(id) ON DELETE CASCADE,
    FOREIGN KEY(parking_spot_id) REFERENCES parking_spots(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS payment_transactions (
    id TEXT PRIMARY KEY,
    reservation_id TEXT NOT NULL,
    amount_cents INTEGER NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    provider TEXT,
    provider_transaction_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY(reservation_id) REFERENCES reservations(id) ON DELETE CASCADE
);

-- Simple index to speed up availability checks
CREATE INDEX IF NOT EXISTS ix_reservations_spot ON reservations (parking_spot_id, start_time, end_time);

