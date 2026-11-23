import { createHash } from 'node:crypto';
import { UnsupportedMediaError, ValidationError } from '../types';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // MVP ceiling per stored image
// Vercel Functions accept request bodies up to 4.5 MB, so uploads travel as browser-resized JPEGs below this.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_PHOTOS_PER_ITEM = 10;
export const MAX_PHOTOS_PER_CASE = 100;

export type ImageKind = { mime: 'image/jpeg' | 'image/png' | 'image/webp'; ext: 'jpg' | 'png' | 'webp' };

/** Detects the REAL type from magic bytes. The declared Content-Type is never trusted. */
export function detectImage(b: Uint8Array): ImageKind {
  if (b.length < 12) throw new ValidationError('file is too small to be an image');
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) {
    return { mime: 'image/png', ext: 'png' };
  }
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { mime: 'image/webp', ext: 'webp' };
  if (ascii(4, 8) === 'ftyp' && /^(heic|heix|hevc|hevx|heim|heis|mif1|msf1|avif)/.test(ascii(8, 12))) {
    throw new UnsupportedMediaError('HEIC/HEIF is not accepted by the server. The page converts photos to JPEG; if your browser cannot, take a new photo with the camera or pick a JPEG, PNG or WebP file.');
  }
  throw new UnsupportedMediaError('Unsupported file type. Allowed: JPEG, PNG, WebP.');
}

export const sha256Hex = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');
