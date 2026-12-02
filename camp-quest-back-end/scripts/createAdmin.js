// scripts/createAdmin.js
// Creates the first administrator account from environment variables.
//
//   ADMIN_EMAIL=owner@example.com ADMIN_PASSWORD='<long random password>' node scripts/createAdmin.js
//
// Safety rules:
//  - No credentials are stored in this file and the password is never printed.
//  - An existing account is NEVER modified unless --promote / --reset-password is passed,
//    so running this script (e.g. from a deploy hook) cannot silently overwrite an admin.
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';

dotenv.config();

const args = new Set(process.argv.slice(2));
const PROMOTE = args.has('--promote');
const RESET_PASSWORD = args.has('--reset-password');
const MIN_PASSWORD_LENGTH = 12;

const fail = (message) => {
  console.error(`Error: ${message}`);
  process.exit(1);
};

const createAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'CampQuest Admin').trim();

  if (!process.env.MONGODB_URI) fail('MONGODB_URI is not set.');
  if (!email) fail('ADMIN_EMAIL is not set.');
  if (password.length < MIN_PASSWORD_LENGTH && (RESET_PASSWORD || !PROMOTE)) {
    fail(`ADMIN_PASSWORD must be set and at least ${MIN_PASSWORD_LENGTH} characters long.`);
  }

  await mongoose.connect(process.env.MONGODB_URI);

  try {
    const existing = await User.findOne({ email });

    if (existing) {
      if (!PROMOTE && !RESET_PASSWORD) {
        console.log('An account with this email already exists. Nothing was changed.');
        console.log('Re-run with --promote to grant admin role, or --reset-password to set a new password.');
        return;
      }
      if (PROMOTE && existing.role !== 'admin') {
        existing.role = 'admin';
        existing.revokeSessions();
      }
      if (RESET_PASSWORD) {
        existing.password = password;
        existing.authProvider = 'local';
        existing.revokeSessions();
      }
      await existing.save();
      console.log(`Account updated (${[PROMOTE && 'role', RESET_PASSWORD && 'password'].filter(Boolean).join(', ')}).`);
      return;
    }

    await User.create({ name, email, password, role: 'admin', authProvider: 'local' });
    console.log('Admin user created. Log in with the email and password you supplied.');
  } finally {
    await mongoose.disconnect();
  }
};

createAdmin().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exit(1);
});
