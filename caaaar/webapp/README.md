Car Parking Webapp (minimal)

Requirements
- Node.js (16+ recommended)

Install and run (PowerShell):

```powershell
cd webapp
npm install
npm start
```

This starts an Express server on port 3000 and serves a simple frontend at http://localhost:3000 . It uses `better-sqlite3` and initializes `webapp/data.db` with schema and sample data on first run.

API endpoints
- GET /api/lots
- GET /api/lots/:lotId/spots
- GET /api/spots/:spotId/availability?start=...&end=...
- POST /api/reservations  { vehicle_id, parking_spot_id, start_time, end_time }
- GET /api/vehicles/:vehicleId/reservations
- POST /api/reservations/:id/cancel

Next steps (optional)
- Add authentication and user registration.
- Add payment integration.
- Improve frontend UI and add calendars/time pickers.

