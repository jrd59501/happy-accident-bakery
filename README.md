# Happy Accident Bakery

Justin Denny

Professor Evan Enke

CISY 8403 Capstone

Angular Lab 1: An online storefront where customers browse a bakery's menu, order ahead, and pay online for pickup, and where staff manage the orders, menu, photos, and settings, with everything stored in a database.

## What I Built

I built an online ordering site for Happy Accident Bakery, a made-up bakery in Accident, Maryland. Customers browse the menu, hide items with allergens they can't have, pick options like cake size or a half dozen vs. a dozen, and pay online with Stripe in test mode. Orders are pickup only. Custom cakes need 3 days' notice, and the bakery only takes 4 a day.

Customers can check out as a guest and cancel with the link in their confirmation email, or make an account to see their orders. The staff side lets the bakery run everything themselves: orders by pickup day, the menu, gallery photos, closed days, hours and tax settings, sales reports, and an error log.

It's built with Angular, Node and Express, PostgreSQL, and Stripe, and it's live on Azure.

Live site: https://happy-accident-bakery.azurewebsites.net

This repo leaves out the .env file (keys and passwords), the node_modules folders, the logs, and the uploaded gallery photos. To run it, make a PostgreSQL database, copy server/.env.example to server/.env and fill in the database URL and a Stripe test key. Then in the server folder run npm install, load db/schema.sql and db/seed.sql with psql, and run npm run dev. In the client folder run npm install and npx ng serve, then open http://localhost:4200.

**Demo logins**

- Customer: check out as a guest, or make an account with Create account on the Log in page
- Staff: staff@happyaccident.test / BakeryDemo2026
- Stripe test card: 4242 4242 4242 4242, any future date, any CVC, any ZIP

## Build Steps

1. Set up an Angular 22 project with Tailwind CSS, an Express server that runs TypeScript directly on Node, and a PostgreSQL 16 database with its own user so the site doesn't use the admin account. Pushed it to GitHub.
2. Wrote the database as two SQL files. schema.sql makes 10 tables (users, sessions, menu items, options, orders, order items, payments, gallery photos, closed days, and settings), and seed.sql adds 12 menu items, their options, the settings, and Christmas as a closed day.
3. Built the menu page with an allergen filter, and the item page where options like size, flavor, or amount change the price.

   ![Live menu page with the croissant banner and the allergen filter](docs/screenshots/menu.jpg)

4. Built the cart, which is saved in the browser, and checkout. The server checks the pickup day and time against open hours and closed days, checks the 3-day notice and 4-a-day limit for custom cakes, and works out the real prices itself.

   ![Checkout with a sourdough loaf and a half dozen cookies, 6% tax, and a $23.32 total](docs/screenshots/checkout.jpg)

5. Added Stripe test payments and an order confirmed page. Confirmation, ready for pickup, and canceled emails are written to a log file instead of being sent.

   ![Stripe test checkout for the same $23.32 order](docs/screenshots/stripe.jpg)

6. Added the cancel page from the email link. Everyday orders cancel free until the day before pickup and cakes until 3 days before, with a real Stripe test refund.
7. Added logins: optional customer accounts with an order history, and a staff login.
8. Built the staff orders page. Staff see each day's orders, mark them ready (which emails the customer), picked up, or not picked up, and can cancel with or without a refund.
9. Built the rest of the staff side: menu items (add, edit, hide, sold out), gallery photos, closed days, settings for hours, tax, and cake rules, and sales reports.

   ![Staff menu page with prices, sold out, and on menu checkboxes](docs/screenshots/staff-menu.jpg)

10. Built the gallery page with tabs for Food, The Bakery, and Custom Cakes, using 12 free photos from Wikimedia Commons.

    ![Gallery page on the Food tab](docs/screenshots/gallery.jpg)

11. Did a design and accessibility pass: warm bakery colors, text contrast that meets WCAG AA, a label on every field, alt text on every photo, and a skip link.
12. Added error handling: a 404 page, a message bar when the server can't be reached, and an error log staff can read on Staff > Errors.
13. Deployed to Azure App Service with an Azure PostgreSQL database. GitHub Actions builds and deploys the site on every push, and the Stripe key and database password are set in Azure's settings, not in the code.

## What Changed Along the Way

- **Gluten-free items added.** Almost everything a bakery makes has wheat, so the wheat filter hid nearly the whole menu. I added Gluten-Free Almond Cookies and Gluten-Free Banana Bread.
- **Cancellation email added.** My needs assessment only planned the confirmation and ready for pickup emails. Customers now also get an email when an order is canceled, with how much was refunded.
- **Error log and 404 page added.** These weren't in the needs assessment. Staff can see server errors on Staff > Errors, and visitors get a real page for bad links.
- **Closed day warning shows a count.** When staff close a day, the warning says how many orders are already booked that day instead of listing each one.
- **Unpicked orders are marked by hand.** The plan was to mark orders not picked up automatically after closing the next day. Staff click Not picked up instead.
- **Item options can't be edited on the site.** Staff can change items, prices, and allergens, but options like cake size and flavor are set in the database.
- **Gallery is simpler.** The tabs work, but Food photos don't link to their menu items and Custom Cakes photos don't have an order button.

## Security

- **SQL injection:** Every query uses placeholders, so user input never goes straight into a query.
- **XSS:** Angular escapes everything it shows, so a script typed into a form just shows up as text.
- **Validation:** Every form is checked on the server, like pickup times being inside open hours and quantities being 1 to 50.
- **Same-site check:** Requests that change data have to come from the bakery's own site, so other sites can't send fake requests.
- **Access control:** Staff pages check for a staff login on the server. Customers only see their own orders, and guest cancel links use a long random code.
- **Payments:** Totals are figured out on the server, and an order only shows as paid after Stripe confirms it. Card numbers never touch the site.
- **Login:** Passwords are hashed, login attempts are rate limited, and sessions are wiped on logout.
- **Uploads:** Only staff can upload photos, and files are checked to make sure they're really images.
- **Secrets:** On my laptop, keys and passwords live in the .env file, which is kept out of GitHub. On Azure they're set in the app's settings, so they're never in the code.

Before handing it off to a real bakery, the demo staff login would need to be replaced, and emails would need to go through a real email service instead of the log file.

## Laws and Compliance

- **Allergens:** Items are tagged with their allergens, the menu can hide them, and checkout warns that the kitchen uses common allergens and can't promise anything is allergen free.
- **Sales tax:** Maryland's 6% sales tax shows as its own line, and staff can change the rate. [Maryland exempts some food sold to go](https://law.justia.com/codes/maryland/2010/tax-general/title-11/subtitle-2/11-206/), so a real bakery would check with an accountant.
- **Refunds:** The cancel rules are in the confirmation email, and refunds go back to the card through Stripe.
- **Card payments:** Customers pay on Stripe's own page, which keeps the bakery on [SAQ A](https://support.stripe.com/questions/what-is-pci-compliance), the simplest PCI form.

## Testing

The repo has no automated tests. I removed Angular's empty test setup during cleanup, so every check was done by hand on my laptop and on the live site, and GitHub only checks that the site builds before it deploys. I tested:

- Checkout turns down closed days, times outside open hours, times that already passed today, and cakes with less than 3 days' notice or over the daily limit
- Stripe test payments mark the order paid, and the confirmation email shows up in the email log
- Canceling from the email link refunds the card through Stripe, and the order then shows as already canceled
- Marking an order ready writes the ready for pickup email
- A logged-out visitor gets turned away from the staff API routes
- Bad links like /menu/abc get a not found message instead of crashing the server
- A request from another website that tries to change data is blocked
- Too many cancel link lookups in a row get blocked by the rate limit

I also ran an accessibility check on 14 pages of the live site (7 customer pages and 7 staff pages), with the cart and checkout checked both empty and with items in them. All 16 checks passed: every image has alt text, every field has a label, every button has a name, and every page has one main heading and its own title.

## Self-Evaluation

The site does what the lab asked for and most of what my needs assessment planned. Planning the business rules first helped again, since the cake limit and cancel rules were already decided when I got to the code.

I'll be honest, I didn't like Angular as much as Laravel. Laravel gave me logins, forms, and the database out of the box. With Angular and Express I had to build the server, the logins, and the security myself, and it felt like more setup for the same result. I did learn a lot about how sessions and refunds actually work, and I got to learn PostgreSQL.

If I did it again, I'd write tests as I go, since this one ended up with none. I'd also build the item options editor with the rest of the staff menu.

Future work:

- Editing item options from the staff menu
- Marking unpicked orders automatically
- Real emails, including an email to me when the server logs an error
- Automated tests

## Sources

**Tools and docs**

- [Angular documentation](https://angular.dev)
- [Express documentation](https://expressjs.com)
- [node-postgres (pg)](https://node-postgres.com)
- [PostgreSQL documentation](https://www.postgresql.org/docs/)
- [Stripe Checkout documentation](https://docs.stripe.com/payments/checkout)
- [Tailwind CSS documentation](https://tailwindcss.com/docs)
- [Helmet](https://helmetjs.github.io)
- [Azure App Service documentation](https://learn.microsoft.com/en-us/azure/app-service/)
- [Azure Database for PostgreSQL documentation](https://learn.microsoft.com/en-us/azure/postgresql/)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

**Laws and compliance**

- [Maryland Department of Health: Food Allergy Awareness](https://health.maryland.gov/phpa/oehfp/ofpchs/pages/food-allergies.aspx)
- [Maryland Code, Tax-General § 11-206 (sales of food)](https://law.justia.com/codes/maryland/2010/tax-general/title-11/subtitle-2/11-206/)
- [Stripe: What is PCI compliance?](https://support.stripe.com/questions/what-is-pci-compliance)

**Photos**

- The gallery and banner photos are from [Wikimedia Commons](https://commons.wikimedia.org) and are public domain or CC0.
