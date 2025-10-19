-- Car Parking Reservation Database Schema
-- PostgreSQL-compatible SQL with notes for SQLite where different

-- Tables:
-- users: people who make reservations
-- vehicles: vehicles owned by users
-- parking_lots: different parking facilities
-- parking_spots: spots within a lot (type, level, number)
-- reservations: bookings for a spot by a vehicle
-- payment_transactions: optional payments linked to reservations

-- We'll use UUIDs for primary keys (Postgres). For SQLite, use TEXT and generate UUIDs in app layer.

-- Enable uuid extension for PostgreSQL
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users
CREATE TABLE IF NOT EXISTS users (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    email varchar(255) NOT NULL UNIQUE,
    full_name varchar(255),
    phone varchar(50),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Vehicles owned by users
CREATE TABLE IF NOT EXISTS vehicles (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    license_plate varchar(32) NOT NULL,
    make varchar(100),
    model varchar(100),
    color varchar(50),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(user_id, license_plate)
);

-- Parking lots
CREATE TABLE IF NOT EXISTS parking_lots (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    name varchar(255) NOT NULL,
    address text,
    capacity integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Spot types enum
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'spot_type') THEN
        CREATE TYPE spot_type AS ENUM ('regular','compact','large','handicapped','ev');
    END IF;
END$$;

-- Parking spots
CREATE TABLE IF NOT EXISTS parking_spots (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    parking_lot_id uuid NOT NULL REFERENCES parking_lots(id) ON DELETE CASCADE,
    spot_number varchar(50) NOT NULL,
    level varchar(50),
    type spot_type NOT NULL DEFAULT 'regular',
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(parking_lot_id, spot_number)
);

-- Reservations
CREATE TABLE IF NOT EXISTS reservations (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    parking_spot_id uuid NOT NULL REFERENCES parking_spots(id) ON DELETE CASCADE,
    start_time timestamptz NOT NULL,
    end_time timestamptz NOT NULL,
    status varchar(50) NOT NULL DEFAULT 'booked', -- booked, checked_in, completed, cancelled
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_time CHECK (start_time < end_time)
);

-- Prevent overlapping reservations on same spot
CREATE UNIQUE INDEX IF NOT EXISTS ux_reservation_spot_time ON reservations (parking_spot_id, start_time, end_time)
    WHERE status IN ('booked','checked_in');

-- More robust approach: exclusion constraints (Postgres only)
-- Ensure no overlapping reservations for the same spot (Postgres)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'reservations_excl') THEN
        BEGIN
            ALTER TABLE reservations
            ADD CONSTRAINT reservations_no_overlap EXCLUDE USING gist (
                parking_spot_id WITH =,
                tsrange(start_time, end_time) WITH &&
            ) WHERE (status IN ('booked','checked_in'));
        EXCEPTION WHEN undefined_function THEN
            -- postgis/pg_trgm not installed or btree_gist missing; skip
            NULL;
        END;
END$$;

-- Payment transactions (optional)
CREATE TABLE IF NOT EXISTS payment_transactions (
    id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
    reservation_id uuid NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
    amount_cents integer NOT NULL,
    currency varchar(10) NOT NULL DEFAULT 'USD',
    provider varchar(100),
    provider_transaction_id varchar(255),
    status varchar(50) NOT NULL DEFAULT 'pending', -- pending, paid, failed, refunded
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes to speed common queries
CREATE INDEX IF NOT EXISTS ix_reservations_vehicle ON reservations (vehicle_id);
CREATE INDEX IF NOT EXISTS ix_reservations_spot ON reservations (parking_spot_id);
CREATE INDEX IF NOT EXISTS ix_spots_lot_type ON parking_spots (parking_lot_id, type);

-- Triggers to update updated_at
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_updated_at_users ON users;
CREATE TRIGGER set_updated_at_users BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at_reservations ON reservations;
CREATE TRIGGER set_updated_at_reservations BEFORE UPDATE ON reservations
FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- Notes for SQLite:
-- - Remove extension/enum/exclusion code. Use TEXT columns instead of enum and uuid_generate_v4.
-- - Use CHECK constraints or application logic to prevent overlaps, or implement a custom SQL query to detect conflicts before insert.

-- End of schema
