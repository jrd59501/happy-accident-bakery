// Copies the gallery photos from this computer up to another copy of the site
// (like the live Azure site), using a staff login there.
// Run from the server folder:
// node --env-file=.env scripts/copy-gallery.ts https://happy-accident-bakery.azurewebsites.net staff@example.com "password"
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import pool from '../src/db.ts';
import { UPLOAD_FOLDER } from '../src/uploads.ts';

const [siteUrl, email, password] = process.argv.slice(2);

if (!siteUrl || !email || !password) {
  console.log(
    'Usage: node --env-file=.env scripts/copy-gallery.ts SITE_URL STAFF_EMAIL "PASSWORD"',
  );
  process.exit(1);
}

// Log in to the other site and keep its session cookie
const login = await fetch(`${siteUrl}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
if (!login.ok) {
  console.log('Login failed:', (await login.json()).error);
  process.exit(1);
}
const cookie = login.headers.getSetCookie()[0].split(';')[0];

// Oldest first, so the photos end up in the same order
const photos = await pool.query('SELECT tab, image_url, caption FROM gallery_photos ORDER BY id');

for (const photo of photos.rows) {
  const bytes = await readFile(path.join(UPLOAD_FOLDER, path.basename(photo.image_url)));
  const image = `data:image/jpeg;base64,${bytes.toString('base64')}`;

  const result = await fetch(`${siteUrl}/api/staff/photos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ tab: photo.tab, caption: photo.caption ?? '', image }),
  });
  console.log(
    `${photo.caption}: ${result.ok ? 'copied' : 'failed, ' + (await result.json()).error}`,
  );
}

await pool.end();
