-- Sample data for car parking reservation schema

-- Insert users
INSERT INTO users (email, full_name, phone) VALUES
('alice@example.com','Alice Anderson','+1-555-0001'),
('bob@example.com','Bob Brown','+1-555-0002');

-- Vehicles
INSERT INTO vehicles (user_id, license_plate, make, model, color)
SELECT u.id, 'ABC-123', 'Toyota', 'Corolla', 'Blue' FROM users u WHERE u.email='alice@example.com';

INSERT INTO vehicles (user_id, license_plate, make, model, color)
SELECT u.id, 'XYZ-789', 'Tesla', 'Model 3', 'White' FROM users u WHERE u.email='bob@example.com';

-- Parking lot and spots
INSERT INTO parking_lots (name, address, capacity) VALUES ('Downtown Garage','123 Main St', 100);

INSERT INTO parking_spots (parking_lot_id, spot_number, level, type)
SELECT pl.id, 'P1', 'L1', 'regular' FROM parking_lots pl WHERE pl.name='Downtown Garage';

INSERT INTO parking_spots (parking_lot_id, spot_number, level, type)
SELECT pl.id, 'P2', 'L1', 'ev' FROM parking_lots pl WHERE pl.name='Downtown Garage';

-- Create a reservation for Alice for spot P1
INSERT INTO reservations (vehicle_id, parking_spot_id, start_time, end_time, status)
SELECT v.id, ps.id, now() + interval '1 hour', now() + interval '3 hour', 'booked'
FROM vehicles v, parking_spots ps, users u
WHERE v.license_plate='ABC-123' AND ps.spot_number='P1' AND u.email='alice@example.com' AND v.user_id = u.id;

-- Sample payment
INSERT INTO payment_transactions (reservation_id, amount_cents, currency, provider, status)
SELECT r.id, 5000, 'USD', 'stripe', 'paid' FROM reservations r WHERE r.id IS NOT NULL LIMIT 1;
