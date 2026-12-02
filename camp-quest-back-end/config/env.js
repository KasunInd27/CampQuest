// config/env.js
// Loads environment variables once and validates the ones the app cannot run without.
// Values are never printed — only the names of missing variables.
import dotenv from 'dotenv';

// Tests must never pick up real credentials from a developer's .env file.
if (process.env.NODE_ENV !== 'test') {
  dotenv.config();
}

const REQUIRED = ['MONGODB_URI', 'JWT_SECRET'];
const RECOMMENDED = [
  'FRONTEND_URL',
  'SMTP_USER',
  'SMTP_PASS',
  'GOOGLE_CLIENT_ID',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET'
];

export const isProduction = () => process.env.NODE_ENV === 'production';
export const isTest = () => process.env.NODE_ENV === 'test';

export const validateEnv = () => {
  const missing = REQUIRED.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(', ')}. ` +
      'Set them in the hosting provider or in camp-quest-back-end/.env (see .env.example).'
    );
  }

  if (process.env.JWT_SECRET.length < 32 && !isTest()) {
    // Warning rather than a hard failure so an existing deployment is not taken
    // offline unexpectedly — rotate to a longer secret as part of the deployment checklist.
    console.warn('[config] WARNING: JWT_SECRET is shorter than 32 characters. Rotate it to a long random value.');
  }

  const missingRecommended = RECOMMENDED.filter((name) => !process.env[name]);
  if (missingRecommended.length > 0 && !isTest()) {
    console.warn(
      `[config] WARNING: optional environment variable(s) not set: ${missingRecommended.join(', ')}. ` +
      'Related features (email, Google login, image upload, CORS) will not work until they are configured.'
    );
  }
};
