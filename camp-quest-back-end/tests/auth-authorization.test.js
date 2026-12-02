import './setup.js';
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { startDatabase, stopDatabase, clearDatabase, createUser, bearer } from './helpers.js';

const { default: app } = await import('../app.js');
const { default: User } = await import('../models/User.js');

before(startDatabase);
after(stopDatabase);

describe('User management authorization (SEC-01, SEC-02)', () => {
  beforeEach(clearDatabase);

  it('rejects unauthenticated access to protected user endpoints with 401', async () => {
    const { user } = await createUser();
    const checks = [
      request(app).get('/api/users'),
      request(app).get('/api/users/stats'),
      request(app).get('/api/users/search?q=a'),
      request(app).get(`/api/users/${user._id}`),
      request(app).put(`/api/users/${user._id}/role`).send({ role: 'admin' }),
      request(app).delete(`/api/users/${user._id}`),
      request(app).put('/api/users/profile').send({ name: 'x' }),
      request(app).get('/api/auth/me')
    ];
    for (const res of await Promise.all(checks)) {
      assert.equal(res.status, 401, `${res.req.method} ${res.req.path} should be 401`);
    }
  });

  it('prevents a normal user from promoting themselves to admin', async () => {
    const { user, token } = await createUser();
    const res = await request(app)
      .put(`/api/users/${user._id}/role`)
      .set(bearer(token))
      .send({ role: 'admin' });

    assert.equal(res.status, 403);
    const fresh = await User.findById(user._id);
    assert.equal(fresh.role, 'user');
  });

  it("prevents a normal user from changing another user's role", async () => {
    const { token } = await createUser();
    const { user: victim } = await createUser();
    const res = await request(app)
      .put(`/api/users/${victim._id}/role`)
      .set(bearer(token))
      .send({ role: 'admin' });

    assert.equal(res.status, 403);
    assert.equal((await User.findById(victim._id)).role, 'user');
  });

  it('prevents a normal user from listing, searching or reading users', async () => {
    const { token } = await createUser();
    const { user: other } = await createUser();
    for (const path of ['/api/users', '/api/users/stats', '/api/users/search?q=test', `/api/users/${other._id}`]) {
      const res = await request(app).get(path).set(bearer(token));
      assert.equal(res.status, 403, `${path} should be 403 for a normal user`);
    }
  });

  it('prevents a normal user from deleting other users', async () => {
    const { token } = await createUser();
    const { user: victim } = await createUser();
    const res = await request(app).delete(`/api/users/${victim._id}`).set(bearer(token));
    assert.equal(res.status, 403);
    assert.ok(await User.findById(victim._id), 'victim must still exist');
  });

  it('allows admins to list users, change roles and delete users', async () => {
    const { token: adminToken } = await createUser({ role: 'admin' });
    const { user: target } = await createUser();

    const list = await request(app).get('/api/users').set(bearer(adminToken));
    assert.equal(list.status, 200);
    assert.ok(list.body.users.length >= 2);

    const promote = await request(app)
      .put(`/api/users/${target._id}/role`)
      .set(bearer(adminToken))
      .send({ role: 'admin' });
    assert.equal(promote.status, 200);
    assert.equal((await User.findById(target._id)).role, 'admin');

    const del = await request(app).delete(`/api/users/${target._id}`).set(bearer(adminToken));
    assert.equal(del.status, 200);
    assert.equal(await User.findById(target._id), null);
  });

  it('prevents an admin from changing their own role or removing the last admin', async () => {
    const { user: admin, token } = await createUser({ role: 'admin' });
    const res = await request(app).put(`/api/users/${admin._id}/role`).set(bearer(token)).send({ role: 'user' });
    assert.equal(res.status, 400);
    assert.equal((await User.findById(admin._id)).role, 'admin');
  });

  it('rejects invalid user IDs with 400 before touching the database', async () => {
    const { token } = await createUser({ role: 'admin' });
    const res = await request(app).get('/api/users/not-an-id').set(bearer(token));
    assert.equal(res.status, 400);
  });

  it('rejects invalid role values', async () => {
    const { token } = await createUser({ role: 'admin' });
    const { user } = await createUser();
    const res = await request(app).put(`/api/users/${user._id}/role`).set(bearer(token)).send({ role: 'superadmin' });
    assert.equal(res.status, 400);
  });

  it('revokes the target user session when their role changes', async () => {
    const { token: adminToken } = await createUser({ role: 'admin' });
    const { user, token: userToken } = await createUser();
    assert.equal((await request(app).get('/api/auth/me').set(bearer(userToken))).status, 200);

    await request(app).put(`/api/users/${user._id}/role`).set(bearer(adminToken)).send({ role: 'admin' });

    const after = await request(app).get('/api/auth/me').set(bearer(userToken));
    assert.equal(after.status, 401, 'old token must stop working after a role change');
  });
});

describe('Own-profile management', () => {
  beforeEach(clearDatabase);

  it('lets a user update their own profile but never their role', async () => {
    const { user, token } = await createUser();
    const res = await request(app)
      .put('/api/users/profile')
      .set(bearer(token))
      .send({ name: 'New Name', phone: '0771234567', role: 'admin' });

    assert.equal(res.status, 200);
    assert.equal(res.body.user.name, 'New Name');
    const fresh = await User.findById(user._id);
    assert.equal(fresh.role, 'user');
    assert.equal(fresh.phone, '0771234567');
  });

  it('lets a user change their password and revokes older sessions', async () => {
    const { user, token, password } = await createUser();
    const res = await request(app)
      .put('/api/users/password')
      .set(bearer(token))
      .send({ currentPassword: password, newPassword: 'BrandNewPass456' });
    assert.equal(res.status, 200);
    assert.ok(res.body.token, 'a fresh token is issued for the current session');

    assert.equal((await request(app).get('/api/auth/me').set(bearer(token))).status, 401);
    assert.equal((await request(app).get('/api/auth/me').set(bearer(res.body.token))).status, 200);

    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'BrandNewPass456' });
    assert.equal(login.status, 200);
  });

  it('lets a user delete their own account', async () => {
    const { user, token } = await createUser();
    const res = await request(app).delete('/api/users/account').set(bearer(token));
    assert.equal(res.status, 200);
    assert.equal(await User.findById(user._id), null);
  });
});

describe('Registration, login and logout', () => {
  beforeEach(clearDatabase);

  it('registers a new user as role "user" even if role=admin is submitted', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Alice', email: 'alice@example.test', password: 'Password123', role: 'admin' });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'user');
    const cookie = res.headers['set-cookie']?.join(';') || '';
    assert.match(cookie, /jwt=/);
    assert.match(cookie, /HttpOnly/i);
  });

  it('logs in with valid credentials via cookie and rejects wrong passwords', async () => {
    const { user, password } = await createUser();
    const ok = await request(app).post('/api/auth/login').send({ email: user.email, password });
    assert.equal(ok.status, 200);
    const cookie = ok.headers['set-cookie'];
    assert.equal((await request(app).get('/api/auth/me').set('Cookie', cookie)).status, 200);

    const bad = await request(app).post('/api/auth/login').send({ email: user.email, password: 'wrong' });
    assert.equal(bad.status, 401);
  });

  it('blocks NoSQL operator injection in login', async () => {
    await createUser({ email: 'victim@example.test' });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: { $ne: null }, password: { $ne: null } });
    assert.ok([400, 401].includes(res.status), `expected 400/401, got ${res.status}`);
    assert.equal(res.body.token, undefined);
  });

  it('never returns password or reset fields from /auth/me', async () => {
    const { token } = await createUser();
    const res = await request(app).get('/api/auth/me').set(bearer(token));
    assert.equal(res.status, 200);
    for (const field of ['password', 'resetPasswordOTP', 'resetPasswordToken', 'tokenVersion']) {
      assert.equal(res.body.user[field], undefined, `${field} must not be returned`);
    }
  });

  it('invalidates the session on logout (cookie and bearer token)', async () => {
    const { token } = await createUser();
    assert.equal((await request(app).get('/api/auth/me').set(bearer(token))).status, 200);

    const out = await request(app).post('/api/auth/logout').set(bearer(token));
    assert.equal(out.status, 200);
    assert.match(out.headers['set-cookie'].join(';'), /jwt=;/);

    assert.equal((await request(app).get('/api/auth/me').set(bearer(token))).status, 401);
  });

  it('rejects tampered or forged tokens', async () => {
    const { token } = await createUser();
    const forged = token.slice(0, -4) + (token.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    assert.equal((await request(app).get('/api/auth/me').set(bearer(forged))).status, 401);
  });

  it('keeps Google login reachable and rejects a missing ID token', async () => {
    const res = await request(app).post('/api/auth/google').send({});
    assert.equal(res.status, 400);
  });
});
