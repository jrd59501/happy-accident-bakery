import { appendFile, mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Request } from 'express';

// Server errors are saved to errors.log (one JSON line per error), next to the email log.
// Staff can read them on Staff > Errors.
const LOG_FOLDER = process.env.LOG_DIR || path.join(import.meta.dirname, '..', 'logs');
const LOG_FILE = path.join(LOG_FOLDER, 'errors.log');

// Saves one error. req is left out for errors that don't come from a request.
export async function logError(error: unknown, req?: Request) {
  const entry = {
    time: new Date().toISOString(),
    method: req?.method ?? '',
    path: req?.originalUrl ?? '',
    message: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
  };

  console.error(entry.time, entry.method, entry.path, error);

  try {
    await mkdir(LOG_FOLDER, { recursive: true });
    await appendFile(LOG_FILE, JSON.stringify(entry) + '\n');
  } catch (writeError) {
    console.error('Could not write to errors.log:', writeError);
  }
}

// The newest errors first, up to `count`
export async function readErrors(count: number) {
  try {
    const text = await readFile(LOG_FILE, 'utf8');
    const lines = text
      .trim()
      .split('\n')
      .filter((line) => line !== '');
    return lines
      .slice(-count)
      .reverse()
      .map((line) => JSON.parse(line));
  } catch {
    // No errors.log yet means no errors yet
    return [];
  }
}
