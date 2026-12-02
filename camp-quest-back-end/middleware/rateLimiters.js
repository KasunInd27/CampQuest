// middleware/rateLimiters.js
// IP-based throttling for sensitive public endpoints. Account-level OTP attempt
// limits are stored on the user document (see models/User.js), so they survive
// restarts and apply across instances.
//
// NOTE: express-rate-limit uses an in-memory store by default. That is correct for a
// single Render instance, but counters reset on restart and are not shared between
// instances. For multi-instance deployments plug in a shared store (Redis/Mongo).
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

const MINUTE = 60 * 1000;

const limitMessage = {
  success: false,
  message: 'Too many requests. Please wait a while and try again.'
};

const createLimiter = ({ windowMs, limit, keyGenerator, skipSuccessfulRequests = false }) =>
  rateLimit({
    windowMs,
    limit,
    skip: () => process.env.RATE_LIMIT_DISABLED === 'true',
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests,
    message: limitMessage,
    ...(keyGenerator && { keyGenerator })
  });

// Keyed by IP + normalised email so one attacker cannot lock out every account
// from one IP, and one account cannot be hammered from a single IP.
const ipAndEmailKey = (req) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  return `${ipKeyGenerator(req.ip || '')}|${email}`;
};

// Login: 10 failed attempts per IP+email per 15 minutes (successful logins do not count).
export const loginLimiter = createLimiter({
  windowMs: 15 * MINUTE,
  limit: 10,
  keyGenerator: ipAndEmailKey,
  skipSuccessfulRequests: true
});

export const registerLimiter = createLimiter({ windowMs: 60 * MINUTE, limit: 10 });

// Forgot-password / OTP generation: 5 requests per IP+email per hour.
export const otpRequestLimiter = createLimiter({
  windowMs: 60 * MINUTE,
  limit: 5,
  keyGenerator: ipAndEmailKey
});

// OTP verification / password reset: 10 per IP per 15 minutes.
export const otpVerifyLimiter = createLimiter({ windowMs: 15 * MINUTE, limit: 10 });

// Public content submissions.
export const commentLimiter = createLimiter({ windowMs: 15 * MINUTE, limit: 5 });
export const feedbackLimiter = createLimiter({ windowMs: 60 * MINUTE, limit: 10 });
export const supportTicketLimiter = createLimiter({ windowMs: 60 * MINUTE, limit: 10 });
export const interactionLimiter = createLimiter({ windowMs: 15 * MINUTE, limit: 60 });
