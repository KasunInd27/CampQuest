import './setup.js';
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {
  startDatabase, stopDatabase, clearDatabase, createUser, bearer,
  createSalesProduct, createRentalProduct, PNG_BYTES
} from './helpers.js';

const { default: app } = await import('../app.js');
const { default: BlogPost } = await import('../models/BlogPost.js');
const { default: BlogComment } = await import('../models/BlogComment.js');
const { default: Feedback } = await import('../models/Feedback.js');
const { default: Category } = await import('../models/Category.js');

before(startDatabase);
after(stopDatabase);

const FAKE_ID = '64b7f0c2a1b2c3d4e5f60718';

// Every administrative endpoint identified in the audit (SEC-04, SEC-07, SEC-08, SEC-10, SEC-11).
const ADMIN_ENDPOINTS = [
  ['post', '/api/rental-products', { name: 'X', dailyRate: 1, quantity: 1 }],
  ['put', `/api/rental-products/${FAKE_ID}`, { name: 'X' }],
  ['put', `/api/rental-products/${FAKE_ID}/quantity`, { quantity: 1 }],
  ['delete', `/api/rental-products/${FAKE_ID}`],
  ['get', '/api/rental-products/stats'],
  ['post', '/api/sales-products', { name: 'X', price: 1, stock: 1 }],
  ['put', `/api/sales-products/${FAKE_ID}`, { name: 'X' }],
  ['delete', `/api/sales-products/${FAKE_ID}`],
  ['get', '/api/sales-products/stats'],
  ['post', '/api/categories', { name: 'X' }],
  ['put', `/api/categories/${FAKE_ID}`, { name: 'X' }],
  ['delete', `/api/categories/${FAKE_ID}`],
  ['get', '/api/categories/stats'],
  ['post', '/api/blog-posts', { title: 'X' }],
  ['put', `/api/blog-posts/${FAKE_ID}`, { title: 'X' }],
  ['delete', `/api/blog-posts/${FAKE_ID}`],
  ['get', '/api/blog-posts/stats'],
  ['delete', `/api/blog-interactions/comments/${FAKE_ID}`],
  ['patch', `/api/blog-interactions/comments/${FAKE_ID}/status`, { status: 'approved' }],
  ['get', '/api/dashboard/stats'],
  ['get', '/api/dashboard/inventory/recent'],
  ['get', '/api/dashboard/feedback/recent'],
  ['get', '/api/dashboard/orders/recent'],
  ['get', '/api/dashboard/revenue/chart'],
  ['get', '/api/dashboard/support/stats'],
  ['get', '/api/dashboard/alerts/low-stock'],
  ['post', '/api/uploads/image'],
  ['get', '/api/feedback'],
  ['get', '/api/feedback/stats'],
  ['delete', `/api/feedback/admin/${FAKE_ID}`],
  ['get', '/api/support-tickets'],
  ['get', '/api/support-tickets/stats'],
  ['put', `/api/support-tickets/${FAKE_ID}`, { status: 'closed' }],
  ['delete', `/api/support-tickets/${FAKE_ID}`],
  ['post', '/api/packages', { name: 'X' }],
  ['get', '/api/orders'],
  ['get', '/api/orders/admin/orders'],
  ['put', '/api/orders/admin/orders/bulk-update', { orderIds: [FAKE_ID], updateData: { status: 'completed' } }],
  ['get', '/api/admin/admins']
];

const call = (method, path, body, headers = {}) => {
  let req = request(app)[method](path).set(headers);
  if (body) req = req.send(body);
  return req;
};

describe('Admin API authorization', () => {
  beforeEach(clearDatabase);

  it('returns 401 for every admin endpoint without authentication', async () => {
    for (const [method, path, body] of ADMIN_ENDPOINTS) {
      const res = await call(method, path, body);
      assert.equal(res.status, 401, `${method.toUpperCase()} ${path} → ${res.status}`);
    }
  });

  it('returns 403 for every admin endpoint for a normal user', async () => {
    const { token } = await createUser();
    for (const [method, path, body] of ADMIN_ENDPOINTS) {
      const res = await call(method, path, body, bearer(token));
      assert.equal(res.status, 403, `${method.toUpperCase()} ${path} → ${res.status}`);
    }
  });

  it('lets an admin through the authorization layer on every admin endpoint', async () => {
    const { token } = await createUser({ role: 'admin' });
    for (const [method, path, body] of ADMIN_ENDPOINTS) {
      const res = await call(method, path, body, bearer(token));
      assert.ok(![401, 403].includes(res.status), `${method.toUpperCase()} ${path} → ${res.status} for admin`);
    }
  });

  it('allows admins to create, update and delete catalog items', async () => {
    const { token } = await createUser({ role: 'admin' });

    const cat = await request(app).post('/api/categories').set(bearer(token)).send({ name: 'Tents', type: 'rental' });
    assert.ok([200, 201].includes(cat.status), `category create → ${cat.status} ${JSON.stringify(cat.body)}`);

    const created = await request(app)
      .post('/api/sales-products')
      .set(bearer(token))
      .send({ name: 'Gas Stove', price: 3200, stock: 4, category: cat.body.data?._id || (await Category.findOne())._id.toString() });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.data._id;

    const updated = await request(app).put(`/api/sales-products/${id}`).set(bearer(token)).send({ price: 3000 });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));

    const removed = await request(app).delete(`/api/sales-products/${id}`).set(bearer(token));
    assert.equal(removed.status, 200);
  });

  it('rejects image uploads from normal users and non-image files from admins', async () => {
    const { token: userToken } = await createUser();
    const asUser = await request(app)
      .post('/api/uploads/image')
      .set(bearer(userToken))
      .attach('image', PNG_BYTES, { filename: 'x.png', contentType: 'image/png' });
    assert.equal(asUser.status, 403);

    const { token: adminToken } = await createUser({ role: 'admin' });
    const html = await request(app)
      .post('/api/uploads/image')
      .set(bearer(adminToken))
      .attach('image', Buffer.from('<script>alert(1)</script>'), { filename: 'x.html', contentType: 'text/html' });
    assert.equal(html.status, 400);

    const disguised = await request(app)
      .post('/api/uploads/image')
      .set(bearer(adminToken))
      .attach('image', Buffer.from('<svg onload=alert(1)>............'), { filename: 'x.png', contentType: 'image/png' });
    assert.equal(disguised.status, 400, 'MIME type alone is not trusted');

    const huge = await request(app)
      .post('/api/uploads/image')
      .set(bearer(adminToken))
      .attach('image', Buffer.concat([PNG_BYTES, Buffer.alloc(6 * 1024 * 1024)]), { filename: 'big.png', contentType: 'image/png' });
    assert.equal(huge.status, 413);
  });
});

describe('Public browsing still works', () => {
  beforeEach(clearDatabase);

  it('lists and shows published products, packages and blog posts without login', async () => {
    const sale = await createSalesProduct();
    const rental = await createRentalProduct();
    await BlogPost.create({ title: 'Published', content: 'Hello', author: 'A', category: 'camping tips', image: 'https://example.test/i.jpg', publishedDate: new Date(), status: 'published' });

    for (const path of [
      '/api/sales-products', `/api/sales-products/${sale._id}`,
      '/api/rental-products', `/api/rental-products/${rental._id}`,
      '/api/categories', '/api/packages', '/api/blog-posts', '/api/blog-posts/categories'
    ]) {
      const res = await request(app).get(path);
      assert.equal(res.status, 200, `${path} → ${res.status}`);
    }
  });

  it('does not expose the staff email of whoever created a product (SEC-24)', async () => {
    const { user: admin } = await createUser({ role: 'admin', email: 'staff.member@example.test' });
    const product = await createSalesProduct({ createdBy: admin._id });
    const list = await request(app).get('/api/sales-products');
    const single = await request(app).get(`/api/sales-products/${product._id}`);
    assert.ok(!JSON.stringify([list.body, single.body]).includes('staff.member@example.test'));
  });

  it('hides draft blog posts from the public but shows them to admins', async () => {
    const draft = await BlogPost.create({ title: 'Secret draft', content: 'x', author: 'A', category: 'camping tips', image: 'https://example.test/i.jpg', publishedDate: new Date(), status: 'draft' });
    await BlogPost.create({ title: 'Live post', content: 'y', author: 'A', category: 'camping tips', image: 'https://example.test/i.jpg', publishedDate: new Date(), status: 'published' });

    const publicList = await request(app).get('/api/blog-posts?status=all');
    assert.equal(publicList.status, 200);
    assert.deepEqual(publicList.body.blogPosts.map((p) => p.title), ['Live post']);
    assert.equal((await request(app).get(`/api/blog-posts/${draft._id}`)).status, 404);

    const { token } = await createUser({ role: 'admin' });
    const adminList = await request(app).get('/api/blog-posts?status=all').set(bearer(token));
    assert.equal(adminList.body.blogPosts.length, 2);
    assert.equal((await request(app).get(`/api/blog-posts/${draft._id}`).set(bearer(token))).status, 200);
  });
});

describe('Comment and feedback privacy (SEC-10, SEC-11)', () => {
  beforeEach(clearDatabase);

  const makePost = () => BlogPost.create({ title: 'P', content: 'c', author: 'A', category: 'camping tips', image: 'https://example.test/i.jpg', publishedDate: new Date(), status: 'published' });

  it('lets visitors comment and never exposes emails, IPs or identifiers publicly', async () => {
    const post = await makePost();
    const created = await request(app)
      .post(`/api/blog-interactions/${post._id}/comments`)
      .send({ name: 'Visitor', email: 'visitor@example.test', comment: 'Great tips!' });
    assert.equal(created.status, 201);

    const list = await request(app).get(`/api/blog-interactions/${post._id}/comments`);
    assert.equal(list.status, 200);
    assert.equal(list.body.comments.length, 1);
    const serialized = JSON.stringify([created.body, list.body]);
    for (const secret of ['visitor@example.test', 'ipAddress', 'userIdentifier']) {
      assert.ok(!serialized.includes(secret), `${secret} must not be public`);
    }
  });

  it('never returns pending or rejected comments to the public', async () => {
    const post = await makePost();
    const base = { blogPost: post._id, email: 'a@example.test', userIdentifier: 'x', ipAddress: '127.0.0.1' };
    await BlogComment.create({ ...base, name: 'ok', comment: 'approved', status: 'approved' });
    await BlogComment.create({ ...base, name: 'no', comment: 'rejected', status: 'rejected' });
    await BlogComment.create({ ...base, name: 'wait', comment: 'pending', status: 'pending' });

    for (const status of ['all', 'rejected', 'pending']) {
      const res = await request(app).get(`/api/blog-interactions/${post._id}/comments?status=${status}`);
      assert.deepEqual(res.body.comments.map((c) => c.comment), ['approved'], `status=${status}`);
    }

    const { token } = await createUser({ role: 'admin' });
    const admin = await request(app).get(`/api/blog-interactions/${post._id}/comments?status=all`).set(bearer(token));
    assert.equal(admin.body.comments.length, 3);
  });

  it('lets admins moderate comments but not normal users', async () => {
    const post = await makePost();
    const comment = await BlogComment.create({
      blogPost: post._id, name: 'n', email: 'a@example.test', comment: 'c', userIdentifier: 'x', ipAddress: '1.1.1.1'
    });
    const { token: userToken } = await createUser();
    assert.equal((await request(app).delete(`/api/blog-interactions/comments/${comment._id}`).set(bearer(userToken))).status, 403);

    const { token } = await createUser({ role: 'admin' });
    const status = await request(app)
      .patch(`/api/blog-interactions/comments/${comment._id}/status`)
      .set(bearer(token))
      .send({ status: 'rejected' });
    assert.equal(status.status, 200);
    assert.equal((await request(app).delete(`/api/blog-interactions/comments/${comment._id}`).set(bearer(token))).status, 200);
  });

  it('keeps anonymous feedback anonymous in the admin listing', async () => {
    const { user, token: userToken } = await createUser({ name: 'Real Name', email: 'real.person@example.test' });
    const created = await request(app)
      .post('/api/feedback')
      .set(bearer(userToken))
      .send({ subject: 'Anonymous note', category: 'service', rating: 4, message: 'Please improve', isAnonymous: true });
    assert.equal(created.status, 201);

    const { token } = await createUser({ role: 'admin' });
    const list = await request(app).get('/api/feedback').set(bearer(token));
    assert.equal(list.status, 200);
    const serialized = JSON.stringify(list.body);
    assert.ok(!serialized.includes('real.person@example.test'));
    assert.ok(!serialized.includes('Real Name'));
    assert.ok(!serialized.includes(user._id.toString()));
  });

  it('keeps user-owned feedback and support-ticket flows working', async () => {
    const { token } = await createUser();
    const fb = await request(app)
      .post('/api/feedback')
      .set(bearer(token))
      .send({ subject: 'Nice service', category: 'service', rating: 5, message: 'Very good overall' });
    assert.equal(fb.status, 201);
    assert.equal((await request(app).get('/api/feedback/my-feedback').set(bearer(token))).body.feedback.length, 1);
    assert.equal((await request(app).delete(`/api/feedback/${fb.body.feedback._id}`).set(bearer(token))).status, 200);
    assert.equal(await Feedback.countDocuments(), 0);

    const ticket = await request(app)
      .post('/api/support-tickets')
      .set(bearer(token))
      .send({ subject: 'Tent issue', category: 'equipment', priority: 'medium', description: 'The tent zip is broken and needs fixing.' });
    assert.ok([200, 201].includes(ticket.status), `ticket → ${ticket.status} ${JSON.stringify(ticket.body)}`);
    const mine = await request(app).get('/api/support-tickets/my-tickets').set(bearer(token));
    assert.equal(mine.status, 200);
  });

  it('does not expose customer PII from the dashboard to the public', async () => {
    for (const path of ['/api/dashboard/orders/recent', '/api/dashboard/feedback/recent']) {
      const res = await request(app).get(path);
      assert.equal(res.status, 401);
      assert.equal(res.body.data, undefined);
    }
  });
});
