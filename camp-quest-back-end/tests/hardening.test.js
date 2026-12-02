import './enable-rate-limits.js';
import './setup.js';
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import request from 'supertest';
import {
  startDatabase, stopDatabase, clearDatabase, createUser, bearer, sentMail, extractOtpFromMail
} from './helpers.js';

const { default: app, errorHandler } = await import('../app.js');
const { default: BlogPost } = await import('../models/BlogPost.js');
const { redact } = await import('../utils/logger.js');

before(startDatabase);
after(stopDatabase);

// Each test uses its own client IP so limiter counters do not interfere.
let ipCounter = 10;
const nextIp = () => `203.0.113.${ipCounter++}`;

describe('Rate limiting (SEC-12)', () => {
  beforeEach(clearDatabase);

  it('limits repeated failed logins with HTTP 429', async () => {
    const ip = nextIp();
    const { user } = await createUser();
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      const res = await request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email: user.email, password: 'wrong-password' });
      statuses.push(res.status);
    }
    assert.deepEqual(statuses.slice(0, 10), Array(10).fill(401));
    assert.equal(statuses[10], 429);
  });

  it('gives the same 429 response for existing and non-existing accounts', async () => {
    const ip = nextIp();
    const { user } = await createUser();
    let real;
    let fake;
    for (let i = 0; i < 11; i++) {
      real = await request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email: user.email, password: 'x' });
      fake = await request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({ email: 'ghost@example.test', password: 'x' });
    }
    assert.equal(real.status, 429);
    assert.equal(fake.status, 429);
    assert.equal(real.body.message, fake.body.message);
  });

  it('limits repeated OTP verification attempts', async () => {
    const ip = nextIp();
    const statuses = [];
    for (let i = 0; i < 11; i++) {
      const res = await request(app).post('/api/users/verify-otp').set('X-Forwarded-For', ip).send({ email: 'someone@example.test', otp: '000000' });
      statuses.push(res.status);
    }
    assert.equal(statuses[10], 429);
  });

  it('limits OTP generation requests', async () => {
    const ip = nextIp();
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      const res = await request(app).post('/api/users/forgot-password').set('X-Forwarded-For', ip).send({ email: 'someone@example.test' });
      statuses.push(res.status);
    }
    assert.deepEqual(statuses.slice(0, 5), Array(5).fill(200));
    assert.equal(statuses[5], 429);
  });

  it('limits public comment submissions', async () => {
    const ip = nextIp();
    const post = await BlogPost.create({
      title: 'P', content: 'c', author: 'A', category: 'camping tips', image: 'https://example.test/i.jpg', publishedDate: new Date(), status: 'published'
    });
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      const res = await request(app)
        .post(`/api/blog-interactions/${post._id}/comments`)
        .set('X-Forwarded-For', ip)
        .send({ name: 'Spam', email: 'spam@example.test', comment: `comment ${i}` });
      statuses.push(res.status);
    }
    assert.deepEqual(statuses.slice(0, 5), Array(5).fill(201));
    assert.equal(statuses[5], 429);
  });

  it('limits support-ticket and feedback submissions', async () => {
    const { token } = await createUser();
    const ticketIp = nextIp();
    let last;
    for (let i = 0; i < 11; i++) {
      last = await request(app)
        .post('/api/support-tickets')
        .set('X-Forwarded-For', ticketIp)
        .set(bearer(token))
        .send({ subject: `Ticket ${i}`, category: 'general', priority: 'low', description: 'A sufficiently long description.' });
    }
    assert.equal(last.status, 429);

    const feedbackIp = nextIp();
    for (let i = 0; i < 11; i++) {
      last = await request(app)
        .post('/api/feedback')
        .set('X-Forwarded-For', feedbackIp)
        .set(bearer(token))
        .send({ subject: `Feedback ${i}`, category: 'service', rating: 5, message: 'Some feedback text' });
    }
    assert.equal(last.status, 429);
  });
});

describe('Sensitive data never reaches the logs (SEC-13)', () => {
  beforeEach(clearDatabase);

  it('does not log tokens, cookies, passwords, OTPs or reset tokens during auth flows', async () => {
    const captured = [];
    const original = { log: console.log, warn: console.warn, error: console.error };
    const capture = (...args) => captured.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' '));
    process.env.LOG_IN_TESTS = 'true';
    console.log = capture;
    console.warn = capture;
    console.error = capture;

    const secrets = [];
    try {
      const password = 'SuperSecretPass!42';
      const reg = await request(app).post('/api/auth/register').set('X-Forwarded-For', nextIp())
        .send({ name: 'Logger', email: 'logger@example.test', password });
      secrets.push(password, reg.body.token);

      const login = await request(app).post('/api/auth/login').set('X-Forwarded-For', nextIp())
        .send({ email: 'logger@example.test', password });
      secrets.push(login.body.token);

      await request(app).get('/api/auth/me').set(bearer(login.body.token));
      await request(app).get('/api/auth/me').set('Cookie', login.headers['set-cookie']);
      await request(app).get('/api/auth/me').set(bearer(`${login.body.token}tampered`));
      await request(app).get('/api/users').set(bearer(login.body.token));

      await request(app).post('/api/users/forgot-password').set('X-Forwarded-For', nextIp()).send({ email: 'logger@example.test' });
      const otp = extractOtpFromMail(sentMail.at(-1));
      secrets.push(otp);
      const verify = await request(app).post('/api/users/verify-otp').set('X-Forwarded-For', nextIp())
        .send({ email: 'logger@example.test', otp });
      secrets.push(verify.body.resetToken);
      await request(app).post('/api/users/reset-password').set('X-Forwarded-For', nextIp())
        .send({ email: 'logger@example.test', resetToken: verify.body.resetToken, newPassword: 'AnotherSecret!77' });
      secrets.push('AnotherSecret!77');
    } finally {
      console.log = original.log;
      console.warn = original.warn;
      console.error = original.error;
      delete process.env.LOG_IN_TESTS;
    }

    const output = captured.join('\n');
    for (const secret of secrets.filter(Boolean)) {
      assert.ok(!output.includes(secret), 'a secret value appeared in the logs');
    }
    assert.ok(!/Bearer\s+eyJ/.test(output));
  });

  it('redacts sensitive keys and embedded JWTs in structured logs', () => {
    const jwtLike = 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6IjEyMyJ9.abcDEF123_-';
    const out = redact({
      password: 'p', token: 't', authorization: 'Bearer x', cookies: { jwt: 'c' }, otp: '123456',
      nested: { apiKey: 'k', message: `failed with ${jwtLike}` }, safe: 'ok'
    });
    assert.equal(out.password, '[REDACTED]');
    assert.equal(out.token, '[REDACTED]');
    assert.equal(out.authorization, '[REDACTED]');
    assert.equal(out.cookies, '[REDACTED]');
    assert.equal(out.otp, '[REDACTED]');
    assert.equal(out.nested.apiKey, '[REDACTED]');
    assert.ok(!out.nested.message.includes(jwtLike));
    assert.equal(out.safe, 'ok');
  });

  it('has no debug logging of auth headers, cookies or decoded tokens left in the source', () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
    const files = ['middleware/auth-middleware.js', 'controllers/AuthController.js', 'controllers/UserController.js',
      'controllers/googleLoginController.js', 'middleware/userIdentifier.js'];
    for (const file of files) {
      const source = fs.readFileSync(path.join(root, file), 'utf8');
      assert.ok(!/console\.(log|error|warn)\([^)]*(authorization|cookies|TOKEN|decoded|otp|password)/i.test(source), `${file} logs sensitive data`);
    }
  });
});

describe('Security headers, CORS and error responses (SEC-17)', () => {
  it('sets security headers and hides the framework', async () => {
    const res = await request(app).get('/api/packages');
    assert.equal(res.headers['x-powered-by'], undefined);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['strict-transport-security']);
    assert.ok(res.headers['content-security-policy']);
    assert.ok(res.headers['x-frame-options'] || /frame-ancestors/.test(res.headers['content-security-policy']));
  });

  it('only grants credentialed CORS to the configured frontend origin', async () => {
    const allowed = await request(app).get('/api/packages').set('Origin', 'http://localhost:5173');
    assert.equal(allowed.headers['access-control-allow-origin'], 'http://localhost:5173');
    assert.equal(allowed.headers['access-control-allow-credentials'], 'true');

    const evil = await request(app).get('/api/packages').set('Origin', 'https://evil.example');
    assert.equal(evil.headers['access-control-allow-origin'], undefined);
  });

  it('rejects oversized JSON bodies', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('X-Forwarded-For', nextIp())
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ email: 'a@example.test', password: 'x'.repeat(2 * 1024 * 1024) }));
    assert.equal(res.status, 413);
  });

  it('strips MongoDB operators from request input', async () => {
    const res = await request(app).get('/api/rental-products?search[$ne]=x');
    assert.equal(res.status, 200);
  });

  it('hides internal error messages in production', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const original = console.error;
    console.error = () => {};
    let payload;
    let status;
    const res = { status(code) { status = code; return this; }, json(body) { payload = body; return this; } };
    try {
      errorHandler(new Error('connection string mongodb+srv://secret@host'), { path: '/x', method: 'GET' }, res, () => {});
    } finally {
      process.env.NODE_ENV = previous;
      console.error = original;
    }
    assert.equal(status, 500);
    assert.equal(payload.message, 'Internal Server Error');
    assert.ok(!JSON.stringify(payload).includes('mongodb'));
  });
});
