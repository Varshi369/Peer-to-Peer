# VoltShare - P2P EV Charging Platform

VoltShare is a full-stack peer-to-peer EV charging web app. It lets EV users find nearby private chargers, register their own charger, book charging slots, manage bookings, and use a wallet with emergency reserve support.

The frontend and backend run from the same Express server at `http://localhost:4000`.

## Features

- Multi-page frontend with working Home, Back, Profile, and Settings buttons
- Main dashboard with buttons for every major app feature
- Register EV chargers with owner name, location, voltage, current, and price
- Store charger, booking, and wallet data in MongoDB
- View available chargers with filtering and sorting
- Search nearby chargers by latitude, longitude, and radius
- Book charging slots directly from charger cards
- Dynamic booking pricing with peak-hour multiplier
- View upcoming, past, or all bookings
- Cancel bookings that have not started
- Create and load wallets by user name
- Top up wallet balance
- Move wallet balance to emergency reserve
- Release emergency reserve back to wallet balance
- Save profile and app settings in the browser
- JWT-protected backend routes for protected operations
- Seed charger data on server startup

## Tech Stack

### Frontend

- HTML5
- CSS3
- Vanilla JavaScript
- Browser `localStorage` for profile and UI settings

### Backend

- Node.js
- Express.js
- REST API architecture
- JWT authentication
- Joi request validation
- Morgan request logging
- CORS
- Dotenv

### Database

- MongoDB
- Mongoose ODM
- GeoJSON charger locations for nearby search

## Project Structure

```text
.
|-- README.md
|-- server.js
|-- package-lock.json
`-- ev-project/
    |-- .env
    |-- package.json
    |-- package-lock.json
    |-- server.js
    |-- config/
    |   `-- db.js
    |-- controllers/
    |   |-- authController.js
    |   |-- bookingController.js
    |   |-- chargerController.js
    |   `-- walletController.js
    |-- middlewares/
    |   |-- authMiddleware.js
    |   `-- errorMiddleware.js
    |-- models/
    |   |-- Booking.js
    |   |-- Charger.js
    |   `-- Wallet.js
    |-- public/
    |   |-- index.html
    |   |-- style.css
    |   `-- app.js
    |-- routes/
    |   |-- authRoutes.js
    |   |-- bookingRoutes.js
    |   |-- chargerRoutes.js
    |   `-- walletRoutes.js
    `-- utils/
        `-- seeder.js
```

## Prerequisites

- Node.js 18 or later
- npm
- MongoDB running locally, or a remote MongoDB connection string

## Environment Variables

Create or update `ev-project/.env`:

```env
PORT=4000
MONGO_URI=mongodb://127.0.0.1:27017/ev_project
JWT_SECRET=your_jwt_secret_here
```

## Installation

Open a terminal in the project root and run:

```bash
cd ev-project
npm install
```

## Running The App

Make sure MongoDB is running first.

Then start the full-stack app:

```bash
npm start
```

Open:

```text
http://localhost:4000
```

## How To Use

1. Open `http://localhost:4000`.
2. Use the main dashboard buttons to open separate feature pages.
3. Go to Profile and save your user name.
4. Register a charger or view seeded chargers.
5. Use Available Chargers or Nearby Search to find chargers.
6. Click Book on a charger card to create a booking.
7. Use My Bookings to view or cancel upcoming bookings.
8. Use Wallet to top up funds or manage emergency reserve.
9. Use Settings to save default search radius and wallet booking preferences.

## API Endpoints

Base URL:

```text
http://localhost:4000
```

### Auth

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/auth/token` | Get a demo JWT token for protected frontend actions |

### Chargers

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/chargers` | List chargers with pagination, filtering, and sorting |
| GET | `/api/chargers/search?lat=<lat>&lng=<lng>&radius=<meters>` | Search chargers near a location |
| POST | `/api/chargers` | Register a new charger, protected |

### Bookings

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/bookings?status=upcoming` | List upcoming bookings, protected |
| GET | `/api/bookings?status=past` | List past bookings, protected |
| GET | `/api/bookings?status=all` | List all bookings, protected |
| POST | `/api/bookings` | Create a charging booking, protected |
| DELETE | `/api/bookings/:id` | Cancel a booking, protected |

### Wallet

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/wallets/:user_name` | Get or create wallet, protected |
| POST | `/api/wallets/topup` | Add money to wallet balance, protected |
| POST | `/api/wallets/reserve` | Move wallet balance to emergency reserve, protected |
| POST | `/api/wallets/release` | Release emergency reserve back to wallet balance, protected |

## Example API Payloads

### Register Charger

```json
{
  "owner_name": "Varshith",
  "latitude": 12.9716,
  "longitude": 77.5946,
  "voltage": 230,
  "current": 16,
  "price_per_unit": 8
}
```

### Create Booking

```json
{
  "charger_id": "charger_mongodb_id",
  "user_name": "Varshith",
  "start_time": "2026-05-05T15:00:00.000Z",
  "end_time": "2026-05-05T16:00:00.000Z",
  "use_wallet": true,
  "use_emergency_fund": false
}
```

### Wallet Top-Up

```json
{
  "user_name": "Varshith",
  "amount": 500
}
```

## Scripts

Run inside `ev-project/`.

```bash
npm start
```

Starts the Express server and serves both backend APIs and frontend files.

## Notes

- The main app server is `ev-project/server.js`.
- Frontend files are served from `ev-project/public/`.
- MongoDB data is managed through Mongoose models in `ev-project/models/`.
- Protected frontend actions automatically fetch a demo token from `/api/auth/token`.
- If `localhost:4000` does not open, check that MongoDB is running and port `4000` is free.
