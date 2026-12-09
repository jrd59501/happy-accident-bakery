# Happy Accident Bakery

Online ordering for a made-up bakery in Accident, Maryland. Built for CISY 8403 (Web Lab 2) at Alfred State College.

Live site: https://happy-accident-bakery.azurewebsites.net

## 1. Overview

- What the bakery needs and who uses the site (customers, staff)
- Pickup only, pay online, staff run everything themselves

## 2. Needs assessment vs. what we built

- Menu with options that change price, allergen tags and filter
- Cart, checkout with pickup day and time inside open hours
- Custom cakes: 3 days' notice, daily cake limit (staff can change)
- Stripe payment (test mode), 6% Maryland sales tax on its own line
- Emails (confirmation, ready for pickup, canceled) written to a log file
- Guest cancel link and optional customer accounts with order history
- Cancel rules: everyday items until the day before, cakes until 3 days before
- Staff: orders by day, menu, gallery photos, closed days, settings, sales reports
- One staff level (and why)
- Partly done or changed:
  - Unpicked orders are marked by staff, not automatically
  - Staff can't edit item options (size, flavor) from the site yet
  - Gallery tabs: check Food links and Custom Cakes order button

## 3. Tech choices

- Angular 22 and Tailwind CSS 4 (client)
- Node 24 with Express 5, running TypeScript directly (server)
- PostgreSQL 16 (picked over MySQL to try something new)
- Azure App Service Free F1 and Azure Database for PostgreSQL (B1ms), deployed by GitHub Actions
- Thoughts on Angular compared to Laravel and React

## 4. What worked and what didn't

- Worked well
- Problems and how we fixed them (Azure CLI flag changes, Postgres region capacity, lost terminal variables, Stripe redirect in the preview pane)
- What we'd do differently

## 5. Security

- Passwords hashed with scrypt, sessions stored as hashes, httpOnly SameSite cookies
- SQL placeholders everywhere (no SQL injection)
- Prices and totals worked out on the server, never trusted from the browser
- Rate limits on the whole API, plus logins, checkout, and cancel links
- Same-site check on requests that change data
- Bad ids and bad input get a plain message, never a crash
- helmet security headers, HTTPS only on Azure
- Uploads checked by real file type and saved with random names
- Secrets in `.env` or Azure settings, never committed

## 6. Errors

- Server errors saved to `errors.log`, shown on Staff > Errors
- 404 page, "item not found," and a message bar when the server can't be reached
- What we'd add: email the maintainer when an error happens (free service like Resend, at most one email every 15 minutes)

## 7. Accessibility and design

- WCAG AA contrast, skip link, page titles, focus moves to new pages
- Labels on every field, alt text required on photos, clear button names
- Simple, warm design (browns, Fraunces headings)

## 8. Laws and real-business loose ends

- Allergen warning at checkout
- Sales tax
- Refund and cancel policy

## 9. Sources

- Photo credits: Wikimedia Commons (CC0 / public domain)
- Docs and references used

---

## Run it on your computer

You need Node 24 or newer and PostgreSQL 16.

1. Make the database and user (once):

   ```
   sudo -u postgres createuser --pwprompt bakery_user
   sudo -u postgres createdb --owner bakery_user happy_accident
   ```

2. Set up the server, then fill in `.env` with your database password and Stripe test key:

   ```
   cd server
   cp .env.example .env
   npm install
   ```

3. Build the tables and sample data:

   ```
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

   Open http://localhost:4200. Test card: 4242 4242 4242 4242, any future date, any CVC, any ZIP.

## Deploying

Every push to `main` runs `.github/workflows/azure-deploy.yml`. It builds the Angular site, puts it inside the server folder, and sends it to Azure App Service. Settings (`DATABASE_URL`, `STRIPE_SECRET_KEY`, `CLIENT_URL`, `NODE_ENV`, `UPLOAD_DIR`, `LOG_DIR`) are set in the Azure app's Environment variables.
