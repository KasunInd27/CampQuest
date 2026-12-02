// tests/setup.js — imported FIRST by every test file, before the app is loaded.
// Uses only fake, isolated configuration: an in-memory MongoDB replica set, a fake
// mail transport and dummy third-party keys. No real credentials or data are used.
import os from 'os';
import path from 'path';
import fs from 'fs';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-jwt-secret-0123456789abcdefghijklmnop';
process.env.RATE_LIMIT_DISABLED = process.env.RATE_LIMIT_DISABLED ?? 'true';
process.env.SMTP_USER = 'test-mailer@example.test';
process.env.SMTP_PASS = 'not-a-real-password';
process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
process.env.CLOUDINARY_API_KEY = 'test-key';
process.env.CLOUDINARY_API_SECRET = 'test-secret';
process.env.GOOGLE_CLIENT_ID = 'test-google-client-id';
process.env.FRONTEND_URL = 'http://localhost:5173';
process.env.PAYMENT_SLIP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'campquest-slips-'));
