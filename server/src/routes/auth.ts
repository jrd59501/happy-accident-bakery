import { Router } from 'express';
import pool from '../db.ts';
import { hashPassword, checkPassword, startSession, endSession, getUser } from '../auth.ts';
import { rateLimit } from '../rate-limit.ts';

const router = Router();

// 10 login or signup tries per 15 minutes per IP, to slow down password guessing
const loginLimit = rateLimit(10, 15);

// GET /api/auth/me: who is logged in (or null)
router.get('/me', async (req, res) => {
  res.json(await getUser(req));
});

// POST /api/auth/signup: makes a customer account and logs in
router.post('/signup', loginLimit, async (req, res) => {
  const { name, email, phone, password } = req.body ?? {};

  if (typeof name !== 'string' || name.trim() === '' || name.length > 100) {
    return res.status(400).json({ error: 'Please enter your name.' });
  }
  if (typeof email !== 'string' || !email.includes('@') || email.length > 200) {
    return res.status(400).json({ error: 'Please enter a valid email.' });
  }
  if (typeof phone !== 'string' || phone.length > 30) {
    return res.status(400).json({ error: 'Please check your phone number.' });
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 200) {
    return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  }

  const cleanEmail = email.trim().toLowerCase();

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [cleanEmail]);
  if (existing.rows.length > 0) {
    return res.status(400).json({ error: 'An account with that email already exists.' });
  }

  const result = await pool.query(
    `INSERT INTO users (name, email, phone, password_hash, role)
     VALUES ($1, $2, $3, $4, 'customer')
     RETURNING id`,
    [name.trim(), cleanEmail, phone.trim() || null, await hashPassword(password)],
  );

  await startSession(res, result.rows[0].id);
  res.status(201).json(await getUserById(result.rows[0].id));
});

// POST /api/auth/login
router.post('/login', loginLimit, async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Wrong email or password.' });
  }

  const result = await pool.query('SELECT id, password_hash FROM users WHERE email = $1', [
    email.trim().toLowerCase(),
  ]);
  const user = result.rows[0];

  // Same message either way, so nobody can find out which emails have accounts
  if (!user || !(await checkPassword(password, user.password_hash))) {
    return res.status(400).json({ error: 'Wrong email or password.' });
  }

  await startSession(res, user.id);
  res.json(await getUserById(user.id));
});

// POST /api/auth/logout
router.post('/logout', async (req, res) => {
  await endSession(req, res);
  res.json({ ok: true });
});

async function getUserById(id: number) {
  const result = await pool.query('SELECT id, name, email, phone, role FROM users WHERE id = $1', [
    id,
  ]);
  return result.rows[0];
}

export default router;
