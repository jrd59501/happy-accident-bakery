import express from 'express';
import path from 'node:path';
import { existsSync } from 'node:fs';
import helmet from 'helmet';
import pool from './db.ts';
import menuRouter from './routes/menu.ts';
import checkoutRouter from './routes/checkout.ts';
import ordersRouter from './routes/orders.ts';
import authRouter from './routes/auth.ts';
import staffRouter from './routes/staff.ts';
import galleryRouter from './routes/gallery.ts';
import { UPLOAD_FOLDER } from './uploads.ts';
import { requireStaff } from './auth.ts';
import { rateLimit } from './rate-limit.ts';
import { logError } from './error-log.ts';

const app = express();
const port = process.env.PORT || 3000;

// On Azure, requests come through Azure's front door, which adds the visitor's real
// IP address in a header. This tells Express to use it, so rate limits work per visitor.
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security headers (hides "X-Powered-By: Express", blocks clickjacking, and more)
app.use(helmet());

// Every IP gets 300 API requests per 15 minutes. Stops scripts from flooding the server.
app.use('/api', rateLimit(300, 15));

// Requests that change things (POST, PUT, PATCH, DELETE) must come from this site.
// Browsers always send an Origin header with these, so another website can't
// submit a form that uses a logged-in staff member's cookie.
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  const changesThings = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);

  if (changesThings && origin && hostOf(origin) !== req.headers.host) {
    return res.status(403).json({ error: 'Requests must come from the bakery website.' });
  }
  next();
});

// Photo uploads are sent as JSON with the image inside, so they need a bigger limit.
// The staff check runs first, so only staff can send big requests.
// This has to come before the normal JSON line below.
app.use('/api/staff/photos', requireStaff, express.json({ limit: '8mb' }));

// Lets the server read JSON sent from Angular (100 KB max, Express's default)
app.use(express.json());

// Uploaded gallery photos
app.use('/api/uploads', express.static(UPLOAD_FOLDER));

// Test route: asks the database for the time to prove they're connected
app.get('/api/health', async (req, res) => {
  const result = await pool.query('SELECT NOW()');
  res.json({ status: 'ok', databaseTime: result.rows[0].now });
});

// Menu pages
app.use('/api/menu', menuRouter);

// Checkout: hours info and placing orders
app.use('/api/checkout', checkoutRouter);

// Orders: guest cancel link and "my orders"
app.use('/api/orders', ordersRouter);

// Logins: staff and customer accounts
app.use('/api/auth', authRouter);

// Gallery photos (public)
app.use('/api/gallery', galleryRouter);

// Staff pages (every route checks for a staff login)
app.use('/api/staff', staffRouter);

// Any /api address that doesn't exist
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// The built Angular site. Only there after a production build (it's copied into
// server/public during deploy). Locally, ng serve shows the site instead.
const CLIENT_FOLDER = path.join(import.meta.dirname, '..', 'public');
if (existsSync(CLIENT_FOLDER)) {
  app.use(express.static(CLIENT_FOLDER));

  // Angular handles pages like /menu/5 itself, so send index.html for any other address
  app.get('/{*page}', (req, res) => {
    res.sendFile(path.join(CLIENT_FOLDER, 'index.html'));
  });
}

// If a route crashes, save the details to errors.log but don't send them to the browser
app.use(
  (error: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    logError(error, req);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  },
);

// Errors outside of a request (like a failed background email) get saved too
process.on('unhandledRejection', (error) => {
  logError(error);
});

// "https://site.com" -> "site.com". Browsers send "null" from some pages, which isn't a URL.
function hostOf(origin: string) {
  try {
    return new URL(origin).host;
  } catch {
    return '';
  }
}

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
