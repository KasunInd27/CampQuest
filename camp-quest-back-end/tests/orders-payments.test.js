import './setup.js';
import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import request from 'supertest';
import {
  startDatabase, stopDatabase, clearDatabase, createUser, bearer,
  createSalesProduct, createRentalProduct, createPackage, dayFromToday, PDF_BYTES, PNG_BYTES
} from './helpers.js';

const { default: app } = await import('../app.js');
const { default: Order } = await import('../models/Order.js');
const { default: SalesProduct } = await import('../models/SalesProduct.js');
const { default: RentalProduct } = await import('../models/RentalProduct.js');
const { LEGACY_PAYMENT_SLIP_DIR, PAYMENT_SLIP_DIR } = await import('../middleware/paymentSlipUpload.js');

before(startDatabase);
after(stopDatabase);

const customer = { name: 'Test Customer', email: 'customer@example.test', phone: '0771234567' };
const address = { address: '1 Lake Road', city: 'Kandy', state: 'Central', postalCode: '20000', country: 'SL' };

// Mirrors the payload built by camp-quest-front-end/src/pages/Checkout.jsx.
const salesPayload = (product, overrides = {}) => ({
  orderType: 'sales',
  customer,
  deliveryAddress: address,
  items: [{ product: product._id.toString(), productModel: 'SalesProduct', name: product.name, type: 'sale', quantity: 2, price: product.price, subtotal: product.price * 2 }],
  paymentDetails: { method: 'slip', amount: product.price * 2 + 450 },
  totalAmount: product.price * 2 + 450,
  tax: 0,
  shippingCost: 450,
  status: 'pending',
  paymentStatus: 'pending',
  priority: 'medium',
  ...overrides
});

const placeOrder = (token, body) => request(app).post('/api/orders').set(bearer(token)).send(body);

describe('Server-side order pricing (SEC-05)', () => {
  beforeEach(clearDatabase);

  it('creates a normal sales order with the expected server-calculated total', async () => {
    const { token } = await createUser();
    const product = await createSalesProduct({ price: 2500, stock: 10 });
    const res = await placeOrder(token, salesPayload(product));

    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.totalAmount, 2500 * 2 + 450);
    assert.equal(res.body.data.tax, 0);
    assert.equal(res.body.data.shippingCost, 450);
    assert.equal((await SalesProduct.findById(product._id)).stock, 8);
  });

  it('ignores a tampered item price', async () => {
    const { token } = await createUser();
    const product = await createSalesProduct({ price: 2500 });
    const payload = salesPayload(product);
    payload.items[0].price = 1;
    payload.items[0].subtotal = 2;
    const res = await placeOrder(token, payload);

    assert.equal(res.status, 201);
    assert.equal(res.body.data.items[0].price, 2500);
    assert.equal(res.body.data.items[0].subtotal, 5000);
  });

  it('ignores a tampered totalAmount, tax and shipping', async () => {
    const { token } = await createUser();
    const product = await createSalesProduct({ price: 2500 });
    const res = await placeOrder(token, salesPayload(product, { totalAmount: 1, tax: -100, shippingCost: 0, paymentDetails: { method: 'slip', amount: 1 } }));

    assert.equal(res.status, 201);
    assert.equal(res.body.data.totalAmount, 5450);
    assert.equal(res.body.data.paymentDetails.amount, 5450);
    assert.equal(res.body.data.shippingCost, 450);
    assert.equal(res.body.data.tax, 0);
  });

  it('never lets a customer create an order as paid', async () => {
    const { token } = await createUser();
    const product = await createSalesProduct();
    const res = await placeOrder(token, salesPayload(product, {
      paymentStatus: 'completed',
      status: 'completed',
      priority: 'urgent',
      adminNotes: 'paid in full',
      paymentDetails: { method: 'card', amount: 0, transactionId: 'FAKE-123' }
    }));

    assert.equal(res.status, 201);
    const order = await Order.findById(res.body.data._id);
    assert.equal(order.paymentStatus, 'pending');
    assert.equal(order.status, 'pending');
    assert.equal(order.priority, 'medium');
    assert.equal(order.adminNotes, '');
    assert.equal(order.paymentDetails.method, 'slip', 'no fake card payment method');
    assert.equal(order.paymentDetails.transactionId, undefined);
  });

  it('cannot attach an order to another customer', async () => {
    const { user, token } = await createUser();
    const { user: other } = await createUser();
    const product = await createSalesProduct();
    const payload = salesPayload(product);
    payload.customer = { ...customer, userId: other._id.toString() };
    const res = await placeOrder(token, payload);

    assert.equal(res.status, 201);
    assert.equal(res.body.data.customer.userId, user._id.toString());
  });

  it('prices rentals from the daily rate and the actual rental dates', async () => {
    const { token } = await createUser();
    const tent = await createRentalProduct({ dailyRate: 1000, quantity: 5 });
    const startDate = dayFromToday(1);
    const endDate = dayFromToday(4); // 3 days
    const res = await placeOrder(token, {
      orderType: 'rental',
      customer,
      items: [{ product: tent._id.toString(), type: 'rental', quantity: 2, price: 1, rentalDays: 1, subtotal: 1, rentalStartDate: startDate, rentalEndDate: endDate }],
      rentalDetails: { startDate, endDate, status: 'pending' },
      totalAmount: 1
    });

    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.orderType, 'rental');
    assert.equal(res.body.data.items[0].rentalDays, 3);
    assert.equal(res.body.data.items[0].subtotal, 1000 * 3 * 2);
    assert.equal(res.body.data.totalAmount, 6000);
    assert.equal((await RentalProduct.findById(tent._id)).availableQuantity, 3);
  });

  it('prices packages from the database price for the rental period', async () => {
    const { token } = await createUser();
    const pkg = await createPackage({ price: 5000 });
    const startDate = dayFromToday(2);
    const endDate = dayFromToday(4); // 2 days
    const res = await placeOrder(token, {
      orderType: 'package',
      customer,
      items: [{ product: pkg._id.toString(), productModel: 'SpecialPackage', type: 'package', quantity: 1, price: 1, subtotal: 1 }],
      rentalDetails: { startDate, endDate, status: 'pending' },
      totalAmount: 1
    });

    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.orderType, 'package');
    assert.equal(res.body.data.totalAmount, 10000);
  });

  it('rejects invalid rental periods', async () => {
    const { token } = await createUser();
    const tent = await createRentalProduct();
    const item = { product: tent._id.toString(), type: 'rental', quantity: 1 };
    const cases = [
      { startDate: dayFromToday(5), endDate: dayFromToday(2) },
      { startDate: dayFromToday(-10), endDate: dayFromToday(-8) },
      { startDate: dayFromToday(1), endDate: dayFromToday(400) },
      { startDate: 'not-a-date', endDate: dayFromToday(2) }
    ];
    for (const rentalDetails of cases) {
      const res = await placeOrder(token, { customer, items: [item], rentalDetails });
      assert.equal(res.status, 400, JSON.stringify(rentalDetails));
    }
  });

  it('validates quantities and stock', async () => {
    const { token } = await createUser();
    const product = await createSalesProduct({ stock: 1 });
    for (const quantity of [0, -3, 1.5, 'lots']) {
      const payload = salesPayload(product);
      payload.items[0].quantity = quantity;
      assert.equal((await placeOrder(token, payload)).status, 400, `quantity ${quantity}`);
    }
    const tooMany = salesPayload(product);
    tooMany.items[0].quantity = 2;
    const res = await placeOrder(token, tooMany);
    assert.equal(res.status, 400);
    assert.match(res.body.message, /Insufficient stock/);
    assert.equal((await SalesProduct.findById(product._id)).stock, 1, 'stock untouched on failure');
  });

  it('does not oversell when two orders race for the last unit', async () => {
    const { token } = await createUser();
    const product = await createSalesProduct({ stock: 1 });
    const one = salesPayload(product);
    one.items[0].quantity = 1;
    const results = await Promise.all([placeOrder(token, one), placeOrder(token, one)]);
    const created = results.filter((r) => r.status === 201).length;
    assert.ok(created <= 1, `at most one order may succeed, got ${created}`);
    assert.ok((await SalesProduct.findById(product._id)).stock >= 0);
  });

  it('requires authentication to place an order', async () => {
    const product = await createSalesProduct();
    assert.equal((await request(app).post('/api/orders').send(salesPayload(product))).status, 401);
  });
});

describe('Admin-only payment state changes and mass assignment (SEC-05, SEC-20)', () => {
  beforeEach(clearDatabase);

  const makeOrder = async (token) => {
    const product = await createSalesProduct();
    const res = await placeOrder(token, salesPayload(product));
    return res.body.data;
  };

  it('blocks normal users from admin order updates', async () => {
    const { token } = await createUser();
    const order = await makeOrder(token);
    const res = await request(app).put(`/api/orders/admin/orders/${order._id}`).set(bearer(token)).send({ paymentStatus: 'completed' });
    assert.equal(res.status, 403);
    assert.equal((await Order.findById(order._id)).paymentStatus, 'pending');
  });

  it('only allows customers to edit contact and delivery fields of their own order', async () => {
    const { token } = await createUser();
    const order = await makeOrder(token);
    const res = await request(app)
      .put(`/api/orders/user/orders/${order._id}/delivery`)
      .set(bearer(token))
      .send({ deliveryAddress: { ...address, city: 'Galle' }, customer: { name: 'New Name', phone: '0700000000' }, totalAmount: 1, paymentStatus: 'completed' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const fresh = await Order.findById(order._id);
    assert.equal(fresh.deliveryAddress.city, 'Galle');
    assert.equal(fresh.totalAmount, order.totalAmount);
    assert.equal(fresh.paymentStatus, 'pending');
  });

  it('lets admins verify payments and update status', async () => {
    const { token } = await createUser();
    const order = await makeOrder(token);
    const { token: adminToken } = await createUser({ role: 'admin' });
    const res = await request(app)
      .put(`/api/orders/admin/orders/${order._id}`)
      .set(bearer(adminToken))
      .send({ status: 'processing', paymentStatus: 'completed', adminNotes: 'Slip checked' });
    assert.equal(res.status, 200);
    assert.equal(res.body.order.paymentStatus, 'completed');
  });

  it('rejects invalid admin status values', async () => {
    const { token } = await createUser();
    const order = await makeOrder(token);
    const { token: adminToken } = await createUser({ role: 'admin' });
    const res = await request(app).put(`/api/orders/admin/orders/${order._id}`).set(bearer(adminToken)).send({ paymentStatus: 'free' });
    assert.equal(res.status, 400);
  });

  it('bulk update only changes status/priority, never amounts or customer data', async () => {
    const { token } = await createUser();
    const order = await makeOrder(token);
    const { token: adminToken } = await createUser({ role: 'admin' });

    const res = await request(app)
      .put('/api/orders/admin/orders/bulk-update')
      .set(bearer(adminToken))
      .send({ orderIds: [order._id], updateData: { status: 'processing', totalAmount: 1, 'customer.userId': '64b7f0c2a1b2c3d4e5f60718', paymentStatus: 'completed' } });
    assert.equal(res.status, 200);
    const fresh = await Order.findById(order._id);
    assert.equal(fresh.status, 'processing');
    assert.equal(fresh.totalAmount, order.totalAmount);
    assert.equal(fresh.paymentStatus, 'pending');
    assert.equal(fresh.customer.userId.toString(), order.customer.userId);

    const onlyBad = await request(app)
      .put('/api/orders/admin/orders/bulk-update')
      .set(bearer(adminToken))
      .send({ orderIds: [order._id], updateData: { totalAmount: 1 } });
    assert.equal(onlyBad.status, 400);
  });

  it("does not let a user read another customer's order", async () => {
    const { token: ownerToken } = await createUser();
    const order = await makeOrder(ownerToken);
    const { token: otherToken } = await createUser();
    assert.equal((await request(app).get(`/api/orders/${order._id}`).set(bearer(otherToken))).status, 403);
    assert.equal((await request(app).get(`/api/orders/user/orders/${order._id}`).set(bearer(otherToken))).status, 404);
    assert.equal((await request(app).get(`/api/orders/${order._id}`).set(bearer(ownerToken))).status, 200);
  });
});

describe('Payment slips (SEC-09)', () => {
  beforeEach(clearDatabase);

  const orderFor = async (token) => {
    const product = await createSalesProduct();
    return (await placeOrder(token, salesPayload(product))).body.data;
  };
  const upload = (token, orderId, buffer, filename, contentType) =>
    request(app)
      .post(`/api/orders/${orderId}/upload-slip`)
      .set(bearer(token))
      .attach('paymentSlip', buffer, { filename, contentType });

  it('keeps the bank-transfer slip workflow working and stores slips privately', async () => {
    const { token } = await createUser();
    const order = await orderFor(token);
    const res = await upload(token, order._id, PDF_BYTES, 'My Bank Slip.pdf', 'application/pdf');

    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.order.paymentStatus, 'verification_pending');
    assert.equal(res.body.order.paymentDetails.method, 'slip');
    const slip = res.body.order.paymentSlip;
    assert.equal(slip.fileUrl, `/api/orders/${order._id}/payment-slip`);
    assert.match(slip.fileName, /^[a-f0-9]{32}\.pdf$/, 'random filename, original name discarded');
    assert.ok(!JSON.stringify(res.body).includes(PAYMENT_SLIP_DIR), 'no filesystem paths exposed');
    assert.ok(fs.existsSync(path.join(PAYMENT_SLIP_DIR, slip.fileName)));
  });

  it('lets the owner and admins view the slip, and nobody else', async () => {
    const { token: ownerToken } = await createUser();
    const order = await orderFor(ownerToken);
    await upload(ownerToken, order._id, PNG_BYTES, 'slip.png', 'image/png');

    const owner = await request(app).get(`/api/orders/${order._id}/payment-slip`).set(bearer(ownerToken));
    assert.equal(owner.status, 200);
    assert.equal(owner.headers['content-type'], 'image/png');
    assert.match(owner.headers['cache-control'], /no-store/);

    const { token: adminToken } = await createUser({ role: 'admin' });
    assert.equal((await request(app).get(`/api/orders/${order._id}/payment-slip`).set(bearer(adminToken))).status, 200);

    const { token: otherToken } = await createUser();
    assert.equal((await request(app).get(`/api/orders/${order._id}/payment-slip`).set(bearer(otherToken))).status, 404);
    assert.equal((await request(app).get(`/api/orders/${order._id}/payment-slip`)).status, 401);
  });

  it('no longer serves slips from the public /uploads path', async () => {
    fs.mkdirSync(LEGACY_PAYMENT_SLIP_DIR, { recursive: true });
    const legacyName = `test-legacy-${Date.now()}.pdf`;
    const legacyPath = path.join(LEGACY_PAYMENT_SLIP_DIR, legacyName);
    fs.writeFileSync(legacyPath, PDF_BYTES);
    try {
      const res = await request(app).get(`/uploads/payment-slips/${legacyName}`);
      assert.equal(res.status, 404);
    } finally {
      fs.rmSync(legacyPath, { force: true });
    }
  });

  it('rejects unsupported, disguised and oversized files', async () => {
    const { token } = await createUser();
    const order = await orderFor(token);

    assert.equal((await upload(token, order._id, Buffer.from('MZ\x90\x00 fake exe'), 'slip.exe', 'application/octet-stream')).status, 400);
    assert.equal((await upload(token, order._id, Buffer.from('<html><script>alert(1)</script></html>'), 'slip.pdf', 'application/pdf')).status, 400, 'signature must match');
    assert.equal((await upload(token, order._id, PNG_BYTES, 'slip.pdf', 'application/pdf')).status, 400, 'extension must match content');

    const big = Buffer.concat([PDF_BYTES, Buffer.alloc(11 * 1024 * 1024, 0x20)]);
    assert.equal((await upload(token, order._id, big, 'big.pdf', 'application/pdf')).status, 413);

    assert.equal((await Order.findById(order._id)).paymentStatus, 'pending');
  });

  it("rejects slip uploads to someone else's order", async () => {
    const { token: ownerToken } = await createUser();
    const order = await orderFor(ownerToken);
    const { token: otherToken } = await createUser();
    const res = await upload(otherToken, order._id, PDF_BYTES, 'slip.pdf', 'application/pdf');
    assert.equal(res.status, 404);
  });

  it('cannot mark a payment completed by uploading a slip', async () => {
    const { token } = await createUser();
    const order = await orderFor(token);
    const res = await request(app)
      .post(`/api/orders/${order._id}/upload-slip`)
      .set(bearer(token))
      .field('paymentStatus', 'completed')
      .attach('paymentSlip', PDF_BYTES, { filename: 'slip.pdf', contentType: 'application/pdf' });
    assert.equal(res.status, 200);
    assert.equal(res.body.order.paymentStatus, 'verification_pending');
  });
});
