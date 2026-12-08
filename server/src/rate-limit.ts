import type { Request, Response, NextFunction } from 'express';

// Simple rate limit: each IP address gets `max` requests per `minutes`.
// Counts live in memory, so they reset when the server restarts.
export function rateLimit(max: number, minutes: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();

    let entry = hits.get(key);
    if (!entry || entry.resetAt < now) {
      entry = { count: 0, resetAt: now + minutes * 60 * 1000 };
      hits.set(key, entry);
    }

    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ error: 'Too many tries. Please wait a few minutes.' });
    }
    next();
  };
}
