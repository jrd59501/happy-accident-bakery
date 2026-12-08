// Makes a staff account (or turns an existing account into staff).
// Run from the server folder:
// node --env-file=.env scripts/create-staff.ts "Your Name" you@example.com "a long password"
import pool from '../src/db.ts';
import { hashPassword } from '../src/auth.ts';

const [name, email, password] = process.argv.slice(2);

if (!name || !email || !password || password.length < 8) {
  console.log(
    'Usage: node --env-file=.env scripts/create-staff.ts "Name" email "password (8+ characters)"',
  );
  process.exit(1);
}

await pool.query(
  `INSERT INTO users (name, email, password_hash, role)
   VALUES ($1, $2, $3, 'staff')
   ON CONFLICT (email) DO UPDATE SET name = $1, password_hash = $3, role = 'staff'`,
  [name, email.trim().toLowerCase(), await hashPassword(password)],
);

console.log(`Staff account ready for ${email}`);
await pool.end();
