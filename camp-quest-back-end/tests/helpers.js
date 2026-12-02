// tests/helpers.js
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { setTransporterForTesting } from '../config/mailer.js';
import { generateToken } from '../utils/authTokens.js';
import User from '../models/User.js';
import SalesProduct from '../models/SalesProduct.js';
import RentalProduct from '../models/RentalProduct.js';
import SpecialPackage from '../models/SpecialPackage.js';

export const sentMail = [];

let replSet;

export const startDatabase = async () => {
  // A replica set is required because order creation uses MongoDB transactions.
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  process.env.MONGODB_URI = replSet.getUri();
  await mongoose.connect(process.env.MONGODB_URI);
  // Create collections up front (transactions cannot create them implicitly on all versions).
  await Promise.all(Object.values(mongoose.models).map((model) => model.createCollection().catch(() => {})));
  await Promise.all(Object.values(mongoose.models).map((model) => model.syncIndexes().catch(() => {})));

  setTransporterForTesting({
    sendMail: async (message) => {
      sentMail.push(message);
      return { messageId: `test-${sentMail.length}` };
    }
  });
};

export const stopDatabase = async () => {
  await mongoose.disconnect();
  if (replSet) await replSet.stop();
};

export const clearDatabase = async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
  sentMail.length = 0;
};

let counter = 0;
const unique = () => `${Date.now()}${++counter}`;

export const createUser = async ({ role = 'user', password = 'Password123!', email, name } = {}) => {
  const user = await User.create({
    name: name || `Test ${role}`,
    email: email || `${role}-${unique()}@example.test`,
    password,
    role
  });
  return { user, token: generateToken(user), password };
};

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

export const createSalesProduct = (overrides = {}) =>
  SalesProduct.create({ name: `Stove ${unique()}`, price: 2500, stock: 10, ...overrides });

export const createRentalProduct = (overrides = {}) =>
  RentalProduct.create({ name: `Tent ${unique()}`, dailyRate: 1000, quantity: 5, ...overrides });

export const createPackage = (overrides = {}) =>
  SpecialPackage.create({
    name: `Weekend Pack ${unique()}`,
    description: 'Test package',
    price: 5000,
    imageUrl: 'https://example.test/pack.jpg',
    ...overrides
  });

// Dates relative to today (UTC midnight), the same shape the checkout page sends.
export const dayFromToday = (offset) => {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString();
};

export const extractOtpFromMail = (message) => {
  const match = /class="otp-code">\s*(\d{6})\s*</.exec(message.html || '');
  return match ? match[1] : null;
};

// Minimal valid file headers for upload tests.
export const PDF_BYTES = Buffer.concat([Buffer.from('%PDF-1.4\n%test\n'), Buffer.alloc(64, 0x20), Buffer.from('\n%%EOF\n')]);
export const PNG_BYTES = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 0)
]);
