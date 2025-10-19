-- Sample data for SQLite webapp

INSERT INTO users (id, email, full_name, phone) VALUES
('u-alice','alice@example.com','Alice Anderson','+1-555-0001'),
('u-bob','bob@example.com','Bob Brown','+1-555-0002');

-- Note: password_hash will be set by the app on first run using bcryptjs for sample users if empty.

INSERT INTO vehicles (id, user_id, license_plate, make, model, color) VALUES
('v-alice-1','u-alice','ABC-123','Toyota','Corolla','Blue'),
('v-bob-1','u-bob','XYZ-789','Tesla','Model 3','White');

INSERT INTO parking_lots (id, name, address, capacity) VALUES
('lot-1','Downtown Garage','123 Main St',100);

INSERT INTO parking_spots (id, parking_lot_id, spot_number, level, type) VALUES
('spot-p1','lot-1','P1','L1','regular'),
('spot-p2','lot-1','P2','L1','ev');

INSERT INTO reservations (id, vehicle_id, parking_spot_id, start_time, end_time, status) VALUES
('r-1','v-alice-1','spot-p1', datetime('now', '+1 hour'), datetime('now', '+3 hour'), 'booked');

INSERT INTO payment_transactions (id, reservation_id, amount_cents, currency, provider, status) VALUES
('pay-1','r-1',5000,'USD','stripe','paid');
