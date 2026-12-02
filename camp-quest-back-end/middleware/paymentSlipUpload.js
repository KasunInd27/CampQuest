// middleware/paymentSlipUpload.js
// Payment slips are private customer documents:
//  - kept in memory during upload, then written to a directory that is NOT served statically
//  - renamed to a random identifier (the original filename is never used)
//  - accepted only if extension, MIME type AND file signature agree on PDF, PNG or JPEG
//
// NOTE: Render's filesystem is ephemeral — files written here disappear on redeploy or
// restart. Configure PAYMENT_SLIP_DIR to a persistent disk, or move slips to private
// object storage (e.g. Cloudinary "authenticated" assets or S3 with signed URLs).
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const PAYMENT_SLIP_DIR = path.resolve(
  process.env.PAYMENT_SLIP_DIR || path.join(backendRoot, 'private-uploads', 'payment-slips')
);
// Where slips uploaded before this change were stored (previously public at /uploads).
export const LEGACY_PAYMENT_SLIP_DIR = path.join(backendRoot, 'uploads', 'payment-slips');

export const MAX_SLIP_BYTES = 10 * 1024 * 1024; // 10 MB

const TYPES = {
  pdf: { mime: ['application/pdf'], ext: ['.pdf'], storeExt: '.pdf', contentType: 'application/pdf' },
  png: { mime: ['image/png'], ext: ['.png'], storeExt: '.png', contentType: 'image/png' },
  jpeg: { mime: ['image/jpeg', 'image/jpg', 'image/pjpeg'], ext: ['.jpg', '.jpeg'], storeExt: '.jpg', contentType: 'image/jpeg' }
};

// Identify the real file type from its first bytes (magic numbers).
export const detectFileType = (buffer) => {
  if (!buffer || buffer.length < 8) return null;
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg';
  return null;
};

const multerUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SLIP_BYTES, files: 1, fields: 5 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowed = Object.values(TYPES).some((t) => t.ext.includes(ext) && t.mime.includes(file.mimetype));
    if (allowed) cb(null, true);
    else cb(Object.assign(new Error('Invalid file type. Only PDF, JPG, JPEG, PNG are allowed.'), { statusCode: 400 }));
  }
});

// Express middleware: parse the single "paymentSlip" field and verify its signature.
export const paymentSlipUpload = (req, res, next) => {
  multerUpload.single('paymentSlip')(req, res, (err) => {
    if (err) {
      const tooLarge = err.code === 'LIMIT_FILE_SIZE';
      return res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge ? 'File is too large. Maximum size is 10MB.' : err.message || 'Invalid upload'
      });
    }

    if (!req.file) return next();

    const detected = detectFileType(req.file.buffer);
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    if (!detected || !TYPES[detected].ext.includes(ext)) {
      return res.status(400).json({
        success: false,
        message: 'File content does not match an allowed type (PDF, JPG, PNG).'
      });
    }

    req.paymentSlipType = detected;
    next();
  });
};

export const savePaymentSlip = async (buffer, detectedType) => {
  const type = TYPES[detectedType];
  await fs.promises.mkdir(PAYMENT_SLIP_DIR, { recursive: true });
  const fileName = `${crypto.randomBytes(16).toString('hex')}${type.storeExt}`;
  await fs.promises.writeFile(path.join(PAYMENT_SLIP_DIR, fileName), buffer, { flag: 'wx' });
  return { fileName, mimeType: type.contentType, size: buffer.length };
};
