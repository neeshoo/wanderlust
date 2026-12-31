# WanderLust — Full-Stack Vacation Rental Marketplace

An Airbnb-inspired full-stack web application built with **Node.js, Express, MongoDB, Mongoose, EJS, Passport, Cloudinary, and Leaflet**.

## Project context

This is a learning project inspired by vacation rental platforms. It demonstrates full-stack practice; it is not a commercial marketplace. The repository does not currently establish automated functional test coverage.

## Live Demo

**Deployment URL:** [https://neeshoo-wanderlust.onrender.com](https://neeshoo-wanderlust.onrender.com)

The application is deployed on Render's free tier. The first request after inactivity may take longer while the service wakes up.

## Screenshots

### Explore Stays
![Explore Stays](docs/screenshots/explore.jpg)

### Login Page
![Login Page](docs/screenshots/login.jpg)

## Features

- **Explore & Search:** Browse stays with live keyword search, 12 category filters, price range & minimum guest filters modal, sorting (`Newest`, `Price: Low to High`, `Price: High to Low`, `Top Rated`), and a **total after 18% GST** toggle.
- **Interactive Maps (No API Key Required):**
  - Explore page **Show map / Show list** toggle with clickable price markers and popup cards using **Leaflet + OpenStreetMap**.
  - Listing detail page map with custom pin, radius circle, Google Maps fallback embed, and **Open in Google Maps** link.
  - Automatic geocoding via Mapbox (when `MAP_TOKEN` is valid) with a free **OpenStreetMap Nominatim** fallback.
- **Authentication & Authorization:** Secure signup, login, logout via Passport Local Mongoose, safe return-to-page login redirects (`?next=`), owner-only edit/delete, and author-only review deletion.
- **Listings CRUD & Image Uploads:** Create, edit, and delete listings with Cloudinary image upload (plus optional external image URL fallback and live image preview), categories, capacity, bedrooms, bathrooms, and amenities.
- **Bookings & Hosting:** Sticky reservation card with live price calculator (nights, cleaning fee, service fee, 18% GST), overlap conflict prevention, **Guest Trips** and **Hosting Reservations** tabs, and cancellation.
- **Wishlists:** Save/unsave favorite stays with async heart toggles and a dedicated `/wishlist` page.
- **Reviews & Ratings:** Star ratings (Starability), average rating badges, and timestamps.

## Project Structure (MVC)

```
majorproject/
├── app.js                  # Express entry point & middleware setup
├── cloudConfig.js          # Cloudinary storage config
├── middleware.js           # Auth, ownership, ObjectId & Joi validation
├── schema.js               # Joi request validation schemas
├── controllers/            # Listings, reviews, bookings, users logic
├── models/                 # Mongoose schemas (Listing, Review, User, Booking)
├── routes/                 # Modular Express routers
├── utils/                  # Constants, ExpressError, wrapAsync
├── init/                   # Sample seed data & init script
├── public/                 # Stylesheets (style.css, rating.css) & client JS
└── views/                  # EJS templates, layouts, and partials
```

## Setup & Run

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure `.env` (optional for local dev):
   ```env
   ATLASDB_URL=mongodb://127.0.0.1:27017/wanderlust
   SECRET=your-session-secret
   CLOUD_NAME=...
   CLOUD_API_KEY=...
   CLOUD_API_SECRET=...
   MAP_TOKEN=...   # Optional; falls back to OpenStreetMap Nominatim
   ```
3. Ensure MongoDB is running, then seed sample data (creates demo host `wanderlust_host` / `wanderlust123`):
   ```bash
   npm run seed
   ```
4. Start the app:
   ```bash
   npm run dev   # or npm start
   ```
5. Open [http://localhost:8080](http://localhost:8080).

## Key Routes

| Method | Route | Description |
| ------ | ----- | ----------- |
| GET | `/` | Redirects to `/listings` |
| GET | `/listings` | Explore, search, filter, sort, and map view |
| GET/POST | `/listings/new`, `/listings` | Create listing (auth required) |
| GET/PUT/DELETE | `/listings/:id` | Show, update, or delete listing |
| POST | `/listings/:id/bookings` | Reserve stay (auth required) |
| POST | `/listings/:id/wishlist` | Toggle saved stay (auth required) |
| POST/DELETE | `/listings/:id/reviews` | Add or delete review |
| GET/DELETE | `/bookings` | Guest trips & hosting reservations |
| GET | `/wishlist`, `/my-listings` | Saved stays & hosted properties |
| GET/POST | `/signup`, `/login`, `/logout` | User authentication |

## Automated unit tests

Run `npm test` using Node.js 18+ to execute the five tests in `tests/pricing.test.js`. These cover pricing, same-day fees, category normalization, rating aggregation and regex escaping. This is unit coverage, not browser or end-to-end coverage.
