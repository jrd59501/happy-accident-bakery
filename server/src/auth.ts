import crypto from 'node:crypto';
import { promisify } from 'node:util';
import type { Request, Response, NextFunction } from 'express';
import pool from './db.ts';

const scrypt = promisify(crypto.scrypt);

const COOKIE_NAME = 'session';
const SESSION_DAYS = 7;

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'staff';
}

// Turns a password into "salt:hash". The real password is never saved.
export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${hash.toString('hex')}`;
}

// Checks a password against a saved "salt:hash"
export async function checkPassword(password: string, saved: string) {
  const [salt, savedHex] = saved.split(':');
  const savedHash = Buffer.from(savedHex, 'hex');
  const hash = (await scrypt(password, salt, 64)) as Buffer;

  // timingSafeEqual takes the same time whether it matches or not,
  // so attackers can't guess the hash by timing the response
  return savedHash.length === hash.length && crypto.timingSafeEqual(hash, savedHash);
}

// The database stores a hash of the session token, not the token itself,
// so a leaked database can't be used to log in
function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// Reads one cookie from the request, like "session"
function readCookie(req: Request, name: string) {
  const header = req.headers.cookie ?? '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return '';
}

// Logs a user in by saving a session and sending a cookie
export async function startSession(res: Response, userId: number) {
  const token = crypto.randomBytes(32).toString('hex');

  // Clean up old logins so the sessions table doesn't grow forever
  await pool.query('DELETE FROM sessions WHERE expires_at < NOW()');

  await pool.query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, NOW() + INTERVAL '${SESSION_DAYS} days')`,
    [hashToken(token), userId],
  );

  res.cookie(COOKIE_NAME, token, {
    httpOnly: true, // JavaScript in the browser can't read it
    sameSite: 'lax', // other sites can't send it with their forms
    secure: process.env.NODE_ENV === 'production', // HTTPS only when hosted
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  });
}

// Logs out: deletes the session and the cookie
export async function endSession(req: Request, res: Response) {
  const token = readCookie(req, COOKIE_NAME);
  if (token) {
    await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
  }
  res.clearCookie(COOKIE_NAME);
}

// The logged-in user, or null
export async function getUser(req: Request): Promise<User | null> {
  const token = readCookie(req, COOKIE_NAME);
  if (!token) return null;

  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.phone, u.role
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
    [hashToken(token)],
  );
  return result.rows[0] ?? null;
}

// Put this in front of staff routes. Saves the user in res.locals.user.
export async function requireStaff(req: Request, res: Response, next: NextFunction) {
  const user = await getUser(req);
  if (!user || user.role !== 'staff') {
    return res.status(401).json({ error: 'Staff login required.' });
  }
  res.locals.user = user;
  next();
}

// Put this in front of routes for any logged-in user
export async function requireLogin(req: Request, res: Response, next: NextFunction) {
  const user = await getUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Please log in.' });
  }
  res.locals.user = user;
  next();
}
