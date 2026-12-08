import crypto from 'node:crypto';
import path from 'node:path';
import { mkdir, unlink, writeFile } from 'node:fs/promises';

// Uploaded photos are served at /api/uploads.
// On Azure, UPLOAD_DIR points to storage that survives redeploys. Locally it's server/uploads.
export const UPLOAD_FOLDER =
  process.env.UPLOAD_DIR || path.join(import.meta.dirname, '..', 'uploads');

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

// Checks the first bytes of the file, so a renamed .exe can't pretend to be a photo
function imageType(bytes: Buffer) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'png';
  }
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') {
    return 'webp';
  }
  return null;
}

// Saves a photo sent as a data URL ("data:image/jpeg;base64,...").
// Returns the public URL, or an error message.
export async function savePhoto(dataUrl: unknown) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return { error: 'Please choose a photo.' };
  }

  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const bytes = Buffer.from(base64, 'base64');

  if (bytes.length > MAX_BYTES) {
    return { error: 'Photos must be 5 MB or smaller.' };
  }
  const type = imageType(bytes);
  if (!type) {
    return { error: 'Photos must be JPG, PNG, or WebP.' };
  }

  // Random file name, so the uploader can't pick the name or path
  const fileName = `${crypto.randomBytes(16).toString('hex')}.${type}`;
  await mkdir(UPLOAD_FOLDER, { recursive: true });
  await writeFile(path.join(UPLOAD_FOLDER, fileName), bytes);

  return { url: `/api/uploads/${fileName}` };
}

// Deletes a saved photo by its URL. path.basename stops "../" tricks.
export async function deletePhoto(url: string) {
  const fileName = path.basename(url);
  try {
    await unlink(path.join(UPLOAD_FOLDER, fileName));
  } catch {
    // Already gone. Nothing to do.
  }
}
