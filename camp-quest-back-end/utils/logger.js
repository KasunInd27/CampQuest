// utils/logger.js
// Minimal structured logger that redacts secrets before anything reaches the console.

const SENSITIVE_KEY = /pass(word)?|token|secret|authorization|cookie|otp|jwt|api[_-]?key/i;
const REDACTED = '[REDACTED]';

export const redact = (value, depth = 0) => {
  if (value === null || value === undefined) return value;
  if (depth > 5) return '[Truncated]';
  if (value instanceof Error) {
    return { name: value.name, message: value.message };
  }
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = SENSITIVE_KEY.test(key) ? REDACTED : redact(val, depth + 1);
    }
    return out;
  }
  if (typeof value === 'string') {
    // Strip anything that looks like a bearer token or JWT embedded in a message.
    return value
      .replace(/Bearer\s+[A-Za-z0-9\-_.]+/g, `Bearer ${REDACTED}`)
      .replace(/eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/g, REDACTED);
  }
  return value;
};

const write = (level, message, meta) => {
  if (process.env.NODE_ENV === 'test' && process.env.LOG_IN_TESTS !== 'true') return;
  const entry = { level, time: new Date().toISOString(), message: redact(message) };
  if (meta !== undefined) entry.meta = redact(meta);
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
};

export const logger = {
  info: (message, meta) => write('info', message, meta),
  warn: (message, meta) => write('warn', message, meta),
  error: (message, meta) => write('error', message, meta)
};

export default logger;
