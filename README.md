# BarberBook — Barber Appointment Booking App

A mobile-first, multilingual (**Arabic RTL**, **French**, **English**) barber appointment booking web application with a public account-free client booking flow and an authenticated barber dashboard.

## Features

- **Public Client Booking (no login required):**
  - Browse registered barbershops (`/`) and pick a barber inside a shop (`/shop/:shopSlug` or `/book/:slug`).
  - View shop address & Google Maps link (**Open in Maps**).
  - Live 14-day calendar strip (`Africa/Algiers`, UTC+1) showing open slot counts (`X free`, `Full`, `Closed`) and empty time slots.
  - Multi-slot consecutive availability for longer services (e.g., 60 min on a 30-min grid).
  - Algerian mobile phone validation (`05/06/07` + 8 digits or `+213...`), double-booking protection (`409 Conflict`), and rate-limited booking creation.
  - Live confirmation status page (`/booking/:id`) + browser-local **Your Appointments** history so returning clients keep access to only their own bookings.
- **Barber Dashboard (JWT `httpOnly` cookie auth):**
  - Register a new barbershop (with address & Maps link) or join an existing barbershop (`/register`, `/login`).
  - Manage **Today / Upcoming / Pending** appointments (`/dashboard`) with **Approve / Decline / Cancel**, **Call** (`tel:`), and **WhatsApp** (`wa.me`) buttons.
  - Add manual walk-in bookings and view a day timeline (`/calendar`).
  - Manage shop location, working hours, services, blocked slots, and copy personal/shop booking links (`/settings`).
  - Background cron job (`*/10 * * * *`) automatically expires `PENDING` appointments older than 12 hours.

## Tech Stack

- **Monorepo:** npm workspaces (`client`, `server`)
- **Client:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, `i18next` (`ar`/`fr`/`en`), `date-fns` + `@date-fns/tz`
- **Server:** Node.js, Express, TypeScript, Prisma, Zod, `bcryptjs`, `jsonwebtoken`, `express-rate-limit`, `node-cron`
- **Database:** SQLite for local dev (`file:./dev.db`), portable Prisma schema for PostgreSQL in production
- **Testing:** Vitest + Supertest

## Fresh-Clone Setup & Run

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `server/.env`:

   - macOS / Linux:
     ```bash
     cp .env.example server/.env
     ```
   - Windows PowerShell:
     ```powershell
     Copy-Item .env.example server/.env
     ```

   The example secret is for local development. For production, set `JWT_SECRET` to a unique random value of at least 32 characters; the server refuses to start without it.

3. **Run database migrations & seed demo data**

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   Seeded demo shop & barbers (`Salon Atlas`, `/shop/salon-atlas`):
   - **Karim Benali:** `karim@barber.dz` / `barber1234` (`/book/karim-benali`)
   - **Yacine Merad:** `yacine@barber.dz` / `barber1234` (`/book/yacine-merad`)

4. **Start development servers**

   Starts both Express (`http://localhost:4000`) and Vite (`http://localhost:5173`):

   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start server and client concurrently in watch mode
- `npm run build` — Build both `server` and `client`
- `npm start` — Run built production server (`server/dist/index.js`)
- `npm test` — Run all Vitest unit & integration tests
- `npm --workspace=server run test:postgres` — Run API tests against a disposable PostgreSQL database (`TEST_DATABASE_URL` required)
- `npm run typecheck` — TypeScript check across both workspaces
- `npm run lint` — ESLint check across the monorepo
- `npm run format:check` — Prettier formatting check
- `npm run db:migrate` — Run Prisma migrations in `server`
- `npm run db:seed` — Seed demo shop, barbers, working hours, and services

## Deployment Guide (Render or Railway + PostgreSQL)

This project supports **single-service deployment** (Express serves both `/api/*` and `client/dist` when `NODE_ENV=production`) backed by a managed PostgreSQL database.

### Cloudflare Pages frontend + Render API

The client can also be deployed separately as a Cloudflare Pages site, with the API on Render. The Pages build uses the repository root as its root directory, `npm install && npm --workspace=client run build` as its build command, and `client/dist` as its output directory. The `functions/api/[[path]].js` Pages Function forwards `/api/*` requests to Render, so leave `VITE_API_BASE_URL` unset. Add `API_ORIGIN` to the Pages project's production environment variables with the Render API origin (for example, `https://barberbook-api.onrender.com`, with no trailing slash).

On Render, create a Web Service from the same repository. Use:

- **Build Command:** `npm install --include=dev && npm --workspace=server run db:generate:postgres && npm --workspace=server run build && npm --workspace=server run db:migrate:postgres`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`

Set these Render environment variables:

- `NODE_ENV=production`
- `DATABASE_URL=<Neon pooled connection URL>`
- `DATABASE_URL_UNPOOLED=<Neon direct connection URL>` (used by Prisma migrations)
- `JWT_SECRET=<unique random secret of at least 32 characters>`
- `CLIENT_ORIGIN=https://<your-pages-project>.pages.dev` (exact Cloudflare Pages origin; update this if you later add a custom frontend domain)
- `TRUST_PROXY_HOPS=1`

Deploy the API, add its public origin in Cloudflare Pages as `API_ORIGIN`, and deploy the Pages site. Apply database migrations before sending production traffic by running `npm --workspace=server run db:migrate:postgres` from a trusted local environment with both Neon URLs configured, or with Render's Pre-Deploy Command on a plan that supports it. Do not run the demo seed in production.

**Authentication:** the Pages Function proxies API calls through the frontend origin, allowing the app's secure `SameSite=Lax` login cookies to work on the default `pages.dev` domain. Set `CLIENT_ORIGIN` to that exact Pages origin, including `https://` and no path.

The Cloudflare Pages `_redirects` file sends client-side routes back to `index.html`, so direct links such as `/shop/...` continue to work after refresh. The frontend is static and stays responsive while a free Render API is asleep; API requests still wait for Render to wake the backend.

### 1. PostgreSQL schema and migrations

The default `server/prisma/schema.prisma` remains SQLite for local development. Production uses the matching PostgreSQL schema and initial migration in `server/prisma/postgresql/`.

Generate the PostgreSQL Prisma Client and apply the checked-in migrations with:

```bash
npm --workspace=server run db:generate:postgres
npm --workspace=server run db:migrate:postgres
```

To test against PostgreSQL, set `TEST_DATABASE_URL` to a **disposable test database** and run:

```bash
npm --workspace=server run test:postgres
```

In Windows PowerShell, for example:

```powershell
$env:TEST_DATABASE_URL = "postgresql://user:password@localhost:5432/barberbook_test?schema=public"
npm.cmd --workspace=server run test:postgres
```

The test setup resets its target database. Never point `TEST_DATABASE_URL` at production or a database containing data you need.

### 2. Deploy on Render (Web Service + Render PostgreSQL)

1. Create a **PostgreSQL** database in Render and copy its **Internal Database URL**.
2. Create a **Web Service** connected to your repository:
   - **Build Command:**
     ```bash
     npm install --include=dev && npm --workspace=server run db:generate:postgres && npm run build && npm --workspace=server run db:migrate:postgres
     ```
   - **Pre-Deploy Command** (paid plans): `npm --workspace=server run db:migrate:postgres`
   - If your plan does not support a pre-deploy command, append `&& npm --workspace=server run db:migrate:postgres` to the Build Command.
   - **Start Command:**
     ```bash
     npm start
     ```
3. Set **Environment Variables**:
   - `NODE_ENV=production`
   - `TRUST_PROXY_HOPS=1` (for one trusted platform proxy; set this to match the actual proxy chain)
   - `DATABASE_URL=<Render PostgreSQL URL>`
   - `JWT_SECRET=<strong random 32+ char secret>`
   - `CLIENT_ORIGIN=https://<your-service>.onrender.com`
4. Create the production shop owner through the owner registration page. Do not run the demo seed in production: it creates accounts with public, documented demo passwords.

### 3. Deploy on Railway (Node Service + PostgreSQL Plugin)

1. Create a Railway project and add a **PostgreSQL** service.
2. Add your GitHub repo as a service and reference `${{Postgres.DATABASE_URL}}` as `DATABASE_URL`.
3. Set `NODE_ENV=production`, `TRUST_PROXY_HOPS=1` (adjust to match Railway's proxy chain), `JWT_SECRET`, and `CLIENT_ORIGIN=https://<your-app>.up.railway.app`.
4. Configure Build & Start commands:
   - **Build:** `npm install --include=dev && npm --workspace=server run db:generate:postgres && npm run build && npm --workspace=server run db:migrate:postgres`
   - **Pre-deploy:** `npm --workspace=server run db:migrate:postgres`
   - **Start:** `npm start`

> **Cookie note:** Because `server` sets an `httpOnly` cookie with `SameSite=Lax` and `Secure=true` in `production`, ensure your production site uses HTTPS and that `CLIENT_ORIGIN` matches the exact public origin.

> **Scaling note:** Public booking rate limits currently use in-memory storage. They work per server instance; configure a shared rate-limit store before running multiple instances if limits must apply across the whole service.
