Car Parking Reservation - Database schema

What you'll find
- `database/schema.sql`: PostgreSQL-focused schema with notes for SQLite.
- `database/sample_data.sql`: sample inserts to validate the schema.

Quick start (PostgreSQL)
1. Create database:

   createdb car_parking_db

2. Apply schema:

   psql -d car_parking_db -f database/schema.sql

3. Load sample data (optional):

   psql -d car_parking_db -f database/sample_data.sql

SQLite notes
- SQLite doesn't support UUID generation or ENUM/exclusion constraints. Use TEXT columns for ids or generate UUIDs in your application. Remove the extension/enum/exclusion sections before applying to SQLite.

Common queries
- Check availability for a spot between times:

  SELECT COUNT(*) FROM reservations r
  WHERE r.parking_spot_id = '<spot_id>'
    AND r.status IN ('booked','checked_in')
    AND NOT (r.end_time <= '<start>' OR r.start_time >= '<end>');

- Create a reservation (simplified):
  1) Run availability check above; 2) If 0, INSERT into reservations.

Next steps
- Add API (Node/Python) for reservation operations.
- Add background job to expire old bookings and cleanup.

If you'd like, I can convert the schema fully to SQLite, or scaffold a minimal Node.js Express API to manage reservations. Which would you prefer?