import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { UPLOADS_DIR } from './db.ts';

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB per image
export const MAX_PAGES_PER_UPLOAD = 120;

const ALLOWED_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: MAX_PAGES_PER_UPLOAD + 1,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, WEBP, or GIF image files are allowed.'));
    }
  },
});

export function detectImageExtension(buffer: Buffer): '.jpg' | '.png' | '.webp' | '.gif' | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return '.jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return '.png';
  }
  // GIF: GIF87a or GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return '.gif';
  }
  // WEBP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return '.webp';
  }

  return null;
}

export function saveValidatedImage(file: Express.Multer.File): string {
  const ext = detectImageExtension(file.buffer);
  if (!ext) {
    throw new Error(`"${file.originalname}" is not a valid JPG, PNG, WEBP, or GIF image.`);
  }
  const filename = `${crypto.randomUUID()}${ext}`;
  const fullPath = resolveSafeUploadPath(filename);
  if (!fullPath) {
    throw new Error('Invalid upload target path.');
  }
  fs.writeFileSync(fullPath, file.buffer);
  return filename;
}

export function resolveSafeUploadPath(filename: string): string | null {
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp|gif)$/i.test(filename)) {
    return null;
  }
  const baseDir = path.resolve(UPLOADS_DIR);
  const resolved = path.resolve(baseDir, filename);
  if (!resolved.startsWith(baseDir + path.sep)) {
    return null;
  }
  return resolved;
}

export function deleteUploadFiles(filenames: string[]): void {
  const unique = new Set(filenames.filter(Boolean));
  for (const name of unique) {
    const resolved = resolveSafeUploadPath(name);
    if (!resolved) continue;
    try {
      if (fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    } catch {
      // Ignore unlink errors for already-removed files
    }
  }
}

export function sortUploadedFilesNaturally(files: Express.Multer.File[]): Express.Multer.File[] {
  return [...files].sort((a, b) =>
    a.originalname.localeCompare(b.originalname, undefined, { numeric: true, sensitivity: 'base' })
  );
}
