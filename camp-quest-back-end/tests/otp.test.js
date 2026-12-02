import './setup.js';
import { describe, it, before, after, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import request from 'supertest';
import {
  startDatabase, stopDatabase, clearDatabase, createUser, bearer, sentMail, extractOtpFromMail
} from './helpers.js';

const { default: app } = await import('../app.js');
const { default: User, RESET_FIELDS, OTP_MAX_ATTEMPTS } = await import('../models/User.js');

before(startDatabase);
after(stopDatabase);

const requestOtp = async (email) => {
  const res = await request(app).post('/api/users/forgot-password').send({ email });
  assert.equal(res.status, 200);
  const mail = sentMail.at(-1);
  return { res, otp: mail ? extractOtpFromMail(mail) : null };
};

const wrongOtp = (otp) => String((Number(otp) + 1) % 1000000).padStart(6, '0');

describe('Password reset OTP security (SEC-03)', () => {
  beforeEach(clearDatabase);

  it('never exposes OTP fields in admin user responses', async () => {
    const { token: adminToken } = await createUser({ role: 'admin' });
    const { user } = await createUser();
    await requestOtp(user.email);

    const list = await request(app).get('/api/users').set(bearer(adminToken));
    const single = await request(app).get(`/api/users/${user._id}`).set(bearer(adminToken));
    const body = JSON.stringify([list.body, single.body]);
    for (const field of ['resetPasswordOTP', 'resetPasswordOTPExpires', 'resetPasswordOTPAttempts', 'resetPasswordToken', 'password']) {
      assert.ok(!body.includes(field), `${field} must not appear in responses`);
    }
  });

  it('excludes OTP fields from default queries (select: false)', async () => {
    const { user } = await createUser();
    await requestOtp(user.email);
    const plain = await User.findById(user._id).lean();
    assert.equal(plain.resetPasswordOTP, undefined);
    const withSecrets = await User.findById(user._id).select(RESET_FIELDS).lean();
    assert.ok(withSecrets.resetPasswordOTP, 'explicit select still works for the reset flow');
  });

  it('stores only a hash of the OTP, never the plaintext', async () => {
    const { user } = await createUser();
    const { otp } = await requestOtp(user.email);
    assert.match(otp, /^\d{6}$/);
    const stored = await User.findById(user._id).select(RESET_FIELDS).lean();
    assert.notEqual(stored.resetPasswordOTP, otp);
    assert.match(stored.resetPasswordOTP, /^[a-f0-9]{64}$/);
    assert.ok(!stored.resetPasswordOTP.includes(otp));
  });

  it('generates OTPs with crypto.randomInt', async () => {
    const { user } = await createUser();
    const spy = mock.method(crypto, 'randomInt');
    try {
      const doc = await User.findById(user._id).select(RESET_FIELDS);
      const otp = doc.generateResetOTP();
      assert.equal(spy.mock.callCount(), 1);
      assert.deepEqual(spy.mock.calls[0].arguments, [0, 1000000]);
      assert.match(otp, /^\d{6}$/);
    } finally {
      spy.mock.restore();
    }
  });

  it('does not reveal whether an account exists', async () => {
    const unknown = await request(app).post('/api/users/forgot-password').send({ email: 'nobody@example.test' });
    const { user } = await createUser();
    const known = await request(app).post('/api/users/forgot-password').send({ email: user.email });
    assert.equal(unknown.status, known.status);
    assert.equal(unknown.body.message, known.body.message);
    assert.equal(sentMail.length, 1, 'mail only sent for the real account');
  });

  it('escapes user-controlled names in the OTP email (SEC-23)', async () => {
    const { user } = await createUser({ name: '<a href="https://evil.example">Click</a>' });
    await requestOtp(user.email);
    const html = sentMail.at(-1).html;
    assert.ok(!html.includes('<a href="https://evil.example">'));
    assert.ok(html.includes('&lt;a href='));
  });

  it('does not return the OTP in API responses', async () => {
    const { user } = await createUser();
    const { res, otp } = await requestOtp(user.email);
    assert.ok(!JSON.stringify(res.body).includes(otp));
  });

  it('completes the normal flow: request → verify → reset → login', async () => {
    const { user } = await createUser();
    const { otp } = await requestOtp(user.email);

    const verify = await request(app).post('/api/users/verify-otp').send({ email: user.email, otp });
    assert.equal(verify.status, 200);
    assert.match(verify.body.resetToken, /^[a-f0-9]{64}$/);

    const reset = await request(app)
      .post('/api/users/reset-password')
      .send({ email: user.email, resetToken: verify.body.resetToken, newPassword: 'ResetPass789' });
    assert.equal(reset.status, 200);

    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'ResetPass789' });
    assert.equal(login.status, 200);
    assert.ok(sentMail.some((m) => m.subject === 'Password Reset Successful'));
  });

  it('rejects expired OTPs', async () => {
    const { user } = await createUser();
    const { otp } = await requestOtp(user.email);
    await User.updateOne({ _id: user._id }, { resetPasswordOTPExpires: new Date(Date.now() - 1000) });

    const res = await request(app).post('/api/users/verify-otp').send({ email: user.email, otp });
    assert.equal(res.status, 400);
    assert.equal(res.body.resetToken, undefined);
  });

  it('limits incorrect attempts and then invalidates the OTP', async () => {
    const { user } = await createUser();
    const { otp } = await requestOtp(user.email);

    for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) {
      const res = await request(app).post('/api/users/verify-otp').send({ email: user.email, otp: wrongOtp(otp) });
      assert.equal(res.status, 400);
    }

    // Even the correct code no longer works once the attempt limit is reached.
    const res = await request(app).post('/api/users/verify-otp').send({ email: user.email, otp });
    assert.equal(res.status, 400);
    assert.equal(res.body.resetToken, undefined);
  });

  it('caps fresh OTP requests per account so new codes cannot bypass the attempt limit', async () => {
    const { user } = await createUser();
    for (let i = 0; i < 5; i++) await requestOtp(user.email);
    assert.equal(sentMail.length, 5);

    const sixth = await request(app).post('/api/users/forgot-password').send({ email: user.email });
    assert.equal(sixth.status, 200, 'same generic response — no account/limit disclosure');
    assert.equal(sentMail.length, 5, 'no new OTP is generated beyond the hourly budget');
  });

  it('prevents OTP reuse after successful verification', async () => {
    const { user } = await createUser();
    const { otp } = await requestOtp(user.email);
    const first = await request(app).post('/api/users/verify-otp').send({ email: user.email, otp });
    assert.equal(first.status, 200);

    const second = await request(app).post('/api/users/verify-otp').send({ email: user.email, otp });
    assert.equal(second.status, 400, 'a verified OTP is consumed');
  });

  it('makes the reset token single-use', async () => {
    const { user } = await createUser();
    const { otp } = await requestOtp(user.email);
    const { body } = await request(app).post('/api/users/verify-otp').send({ email: user.email, otp });

    const first = await request(app)
      .post('/api/users/reset-password')
      .send({ email: user.email, resetToken: body.resetToken, newPassword: 'FirstReset111' });
    assert.equal(first.status, 200);

    const replay = await request(app)
      .post('/api/users/reset-password')
      .send({ email: user.email, resetToken: body.resetToken, newPassword: 'AttackerPass222' });
    assert.equal(replay.status, 400);

    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'FirstReset111' });
    assert.equal(login.status, 200);
  });

  it('rejects password reset without a valid reset token (OTP alone is not enough)', async () => {
    const { user } = await createUser();
    const { otp } = await requestOtp(user.email);
    const res = await request(app)
      .post('/api/users/reset-password')
      .send({ email: user.email, otp, newPassword: 'NoTokenPass1' });
    assert.equal(res.status, 400);
  });

  it('revokes existing sessions after a password reset', async () => {
    const { user, token } = await createUser();
    const { otp } = await requestOtp(user.email);
    const { body } = await request(app).post('/api/users/verify-otp').send({ email: user.email, otp });
    await request(app)
      .post('/api/users/reset-password')
      .send({ email: user.email, resetToken: body.resetToken, newPassword: 'AfterReset333' });

    assert.equal((await request(app).get('/api/auth/me').set(bearer(token))).status, 401);
  });

  it('rejects operator-injection payloads in OTP verification', async () => {
    const { user } = await createUser();
    await requestOtp(user.email);
    const res = await request(app).post('/api/users/verify-otp').send({ email: user.email, otp: { $ne: null } });
    assert.equal(res.status, 400);
    assert.equal(res.body.resetToken, undefined);
  });
});
