# Happy Accident Bakery

Online ordering for a made-up bakery in Accident, Maryland. Customers order ahead and pay online, then pick up at the bakery. Staff manage orders, the menu, photos, closed days, settings, and sales reports.

Built for CISY 8403 (Web Lab 2) at Alfred State College.

## What it does

**Customers**

- Browse the menu, filter out allergens, pick options (size, flavor, amount)
- Cart saved in the browser
- Checkout with a pickup day and time inside open hours
- Custom cakes need 3 days' notice, with a daily cake limit
- Pay with Stripe (test mode)
- Confirmation email with a cancel link (emails go to a log file)
- Optional account with order history

**Staff**

- Orders by pickup day: mark ready (emails the customer), picked up, or not picked up, and cancel with or without a refund
- Menu: add, edit, hide, and mark items sold out
- Gallery photos, closed days, settings (hours, tax, cake rules), and sales reports

## Tech

| Part     | Tools                                                                          |
| -------- | ------------------------------------------------------------------------------ |
| Client   | Angular 22 (standalone components, signals), Tailwind CSS 4                    |
| Server   | Node 24+ running TypeScript directly, Express 5, helmet                        |
| Database | PostgreSQL 16                                                                  |
| Payments | Stripe Checkout (test mode)                                                    |
| Hosting  | Azure App Service (Free F1) and Azure Database for PostgreSQL (Burstable B1ms) |

## Folders

```
client/                Angular site
  src/app/pages/       customer pages (menu, item, cart, checkout, account...)
  src/app/staff/       staff pages (orders, menu, photos, closed days, settings, reports)
  src/app/services/    talks to the API (one service per area) and login guards
  src/app/models.ts    shared data types
server/                Express API
  src/routes/          one file per area (menu, checkout, orders, auth, gallery, staff)
  src/                 helpers: database, logins, Stripe, refunds, emails, uploads, rate limits
  db/schema.sql        creates every table (wipes them first)
  db/seed.sql          sample menu, settings, and a closed day
  db/migrations/       changes for a database made before the newer tables
  scripts/             one-off tools (make a staff login)
.github/workflows/     builds and deploys to Azure on every push to main
```

## Run it on your computer

You need Node 24 or newer and PostgreSQL 16.

1. Make the database and user (once):

   ```
   sudo -u postgres createuser --pwprompt bakery_user
   sudo -u postgres createdb --owner bakery_user happy_accident
   ```

2. Set up the server:

   ```
   cd server
   cp .env.example .env
   ```

   Then fill in `.env` with your database password and Stripe test key.

3. Build the tables and sample data:

   ```
   npm install
   psql "$(grep DATABASE_URL .env | cut -d '=' -f2-)" -f db/schema.sql
   psql "$(grep DATABASE_URL .env | cut -d '=' -f2-)" -f db/seed.sql
   ```

4. Make a staff login:

   ```
   node --env-file=.env scripts/create-staff.ts "Your Name" you@example.com "a long password"
   ```

5. Start both halves, each in its own terminal:

   ```
   cd server && npm run dev
   cd client && npm install && npx ng serve
   ```

   Open http://localhost:4200. Staff log in at `/login`.

**Test card:** 4242 4242 4242 4242, any future date, any CVC, any ZIP.

## Settings (server/.env)

| Name                | What it's for                                                    |
| ------------------- | ---------------------------------------------------------------- |
| `DATABASE_URL`      | PostgreSQL connection                                            |
| `PORT`              | Server port (3000 locally; Azure sets its own)                   |
| `STRIPE_SECRET_KEY` | Stripe **test** secret key                                       |
| `CLIENT_URL`        | Where Stripe sends customers back to after paying                |
| `NODE_ENV`          | `production` on Azure (secure cookies, real visitor IPs)         |
| `UPLOAD_DIR`        | Where photos are saved (Azure: storage that survives redeploys)  |
| `LOG_DIR`           | Where the email log is saved (same idea)                         |

## Deploying

Every push to `main` runs `.github/workflows/azure-deploy.yml`. It builds the Angular site, puts it inside the server folder, and sends the server to Azure App Service. In production, Express serves the API and the Angular site from the same address.

The settings above are set in the Azure app's Environment variables, not in a file.

## Security

- Passwords hashed with scrypt; sessions stored as hashes; httpOnly, SameSite cookies
- Every SQL query uses placeholders (no SQL injection)
- Prices and totals are always worked out on the server
- Rate limits on logins, checkout, and cancel links
- helmet security headers; uploads checked by their real file type
- Secrets live in `.env` (never committed) or Azure settings

## Photo credits

Gallery and banner photos are from Wikimedia Commons (CC0 / public domain).
