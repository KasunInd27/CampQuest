// middleware/validate.js
import mongoose from 'mongoose';

// Escapes user input before it is used inside a MongoDB $regex.
export const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Safe, bounded regex filter from a query-string value. Returns null if unusable.
export const safeRegex = (value, maxLength = 100) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, maxLength);
  if (!trimmed) return null;
  return { $regex: escapeRegex(trimmed), $options: 'i' };
};

// Coerces an untrusted value to a plain string (blocks {"$ne": null}-style operator injection).
export const asString = (value) => (typeof value === 'string' ? value : undefined);

export const isValidObjectId = (value) =>
  typeof value === 'string' && mongoose.Types.ObjectId.isValid(value) && /^[a-f0-9]{24}$/i.test(value);

// Rejects requests whose named route params are not valid ObjectIds.
export const validateObjectIdParams = (...names) => (req, res, next) => {
  for (const name of names) {
    if (!isValidObjectId(req.params[name])) {
      return res.status(400).json({ success: false, message: `Invalid ${name}` });
    }
  }
  next();
};

// Recursively removes keys that MongoDB would interpret as operators or paths
// ("$where", "$ne", "a.b") from body, query and params.
const stripOperators = (value, depth = 0) => {
  if (depth > 10 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => stripOperators(item, depth + 1));
  for (const key of Object.keys(value)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete value[key];
    } else {
      value[key] = stripOperators(value[key], depth + 1);
    }
  }
  return value;
};

export const sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === 'object') stripOperators(req.body);
  if (req.params && typeof req.params === 'object') stripOperators(req.params);
  if (req.query && typeof req.query === 'object') {
    // req.query is a getter in some Express versions; mutate in place.
    stripOperators(req.query);
  }
  next();
};

// Clamp pagination values so callers cannot request unbounded result sets.
export const parsePagination = (query, { defaultLimit = 10, maxLimit = 100 } = {}) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};
