// services/orderPricing.js
// Builds an order from a customer request using ONLY server-side data for anything
// that affects money: prices, rental rates, package prices, shipping, tax and totals.
// Client-supplied price, subtotal, totalAmount, tax, shippingCost, paymentStatus,
// priority and adminNotes are ignored.
import SalesProduct from '../models/SalesProduct.js';
import RentalProduct from '../models/RentalProduct.js';
import SpecialPackage from '../models/SpecialPackage.js';
import { isValidObjectId } from '../middleware/validate.js';

// Business rules mirrored from the existing checkout (camp-quest-front-end/src/pages/Checkout.jsx).
export const SALES_DELIVERY_FEE = 450;
export const TAX_RATE = 0;
export const MAX_RENTAL_DAYS = 365;
export const MAX_ITEMS = 50;
export const MAX_QUANTITY = 100;
const DAY_MS = 24 * 60 * 60 * 1000;
// Dates arrive as UTC midnight of the customer's local date; allow for time-zone skew.
const PAST_START_TOLERANCE_MS = 36 * 60 * 60 * 1000;

export class OrderValidationError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const fail = (message) => {
  throw new OrderValidationError(message);
};

const str = (value, { max = 200, required = false, field = 'field' } = {}) => {
  if (value === undefined || value === null || value === '') {
    if (required) fail(`${field} is required`);
    return undefined;
  }
  if (typeof value !== 'string') fail(`${field} must be text`);
  const trimmed = value.trim();
  if (required && !trimmed) fail(`${field} is required`);
  if (trimmed.length > max) fail(`${field} is too long`);
  return trimmed;
};

const roundMoney = (value) => Math.round(value * 100) / 100;

const parseDate = (value, field) => {
  if (!value) fail(`${field} is required for rental orders`);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) fail(`${field} is not a valid date`);
  return date;
};

// Same day-count rule as the checkout page: ceil(days), minimum 1.
export const calculateRentalDays = (startDate, endDate) => {
  const diff = endDate.getTime() - startDate.getTime();
  return Math.ceil(diff / DAY_MS) || 1;
};

const resolveRentalPeriod = (body) => {
  const firstRentalItem = Array.isArray(body.items)
    ? body.items.find((item) => item && (item.type === 'rental' || item.type === 'package'))
    : null;
  const startRaw = body.rentalDetails?.startDate ?? firstRentalItem?.rentalStartDate;
  const endRaw = body.rentalDetails?.endDate ?? firstRentalItem?.rentalEndDate;

  const startDate = parseDate(startRaw, 'Rental start date');
  const endDate = parseDate(endRaw, 'Rental end date');

  if (endDate.getTime() <= startDate.getTime()) fail('Rental end date must be after the start date');
  if (startDate.getTime() < Date.now() - PAST_START_TOLERANCE_MS) fail('Rental start date cannot be in the past');

  const rentalDays = calculateRentalDays(startDate, endDate);
  if (rentalDays > MAX_RENTAL_DAYS) fail(`Maximum rental period is ${MAX_RENTAL_DAYS} days`);

  return { startDate, endDate, rentalDays };
};

const parseQuantity = (value, type) => {
  if (type === 'package') return 1;
  const quantity = Number(value);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
    fail(`Quantity must be a whole number between 1 and ${MAX_QUANTITY}`);
  }
  return quantity;
};

/**
 * Validates the request and returns everything needed to create the order.
 * `session` is the active MongoDB transaction session.
 */
export const buildOrderFromRequest = async (body, user, session) => {
  if (!body || typeof body !== 'object') fail('Missing required order data');

  const rawItems = body.items;
  if (!Array.isArray(rawItems) || rawItems.length === 0) fail('Order must contain at least one item');
  if (rawItems.length > MAX_ITEMS) fail(`An order can contain at most ${MAX_ITEMS} items`);

  const types = rawItems.map((item) => item?.type);
  if (types.some((type) => !['sale', 'rental', 'package'].includes(type))) fail('Invalid item type');

  const hasPackage = types.includes('package');
  const hasRental = types.includes('rental');
  const hasSale = types.includes('sale');
  if (hasPackage && rawItems.length !== 1) fail('A package must be ordered on its own');

  const period = hasPackage || hasRental ? resolveRentalPeriod(body) : null;

  const items = [];
  const stockReservations = [];

  for (const raw of rawItems) {
    const productId = typeof raw.product === 'string' ? raw.product : raw.product?.toString?.();
    if (!isValidObjectId(productId)) fail('Invalid product reference');
    const quantity = parseQuantity(raw.quantity, raw.type);

    if (raw.type === 'sale') {
      const product = await SalesProduct.findById(productId).session(session);
      if (!product || product.isActive === false) fail('A product in your order is no longer available');
      const price = product.price;
      items.push({
        product: product._id,
        productModel: 'SalesProduct',
        name: product.name,
        type: 'sale',
        quantity,
        price,
        subtotal: roundMoney(price * quantity)
      });
      stockReservations.push({ Model: SalesProduct, field: 'stock', productId: product._id, name: product.name, quantity, productType: 'sales' });
    } else if (raw.type === 'rental') {
      const product = await RentalProduct.findById(productId).session(session);
      if (!product || product.isActive === false || ['maintenance', 'unavailable'].includes(product.availabilityStatus)) {
        fail('A rental item in your order is no longer available');
      }
      const price = product.dailyRate;
      items.push({
        product: product._id,
        productModel: 'RentalProduct',
        name: product.name,
        type: 'rental',
        quantity,
        price,
        rentalDays: period.rentalDays,
        rentalStartDate: period.startDate,
        rentalEndDate: period.endDate,
        subtotal: roundMoney(price * period.rentalDays * quantity)
      });
      stockReservations.push({ Model: RentalProduct, field: 'availableQuantity', productId: product._id, name: product.name, quantity, productType: 'rental' });
    } else {
      const pkg = await SpecialPackage.findById(productId).session(session);
      if (!pkg || pkg.isActive === false) fail('This package is no longer available');
      // Existing checkout charges package price per rental day.
      items.push({
        product: pkg._id,
        productModel: 'SpecialPackage',
        name: pkg.name,
        type: 'package',
        quantity: 1,
        price: pkg.price,
        rentalDays: period.rentalDays,
        rentalStartDate: period.startDate,
        rentalEndDate: period.endDate,
        subtotal: roundMoney(pkg.price * period.rentalDays)
      });
    }
  }

  // Same order-type rule as before: package > rental-only > sales (mixed carts are 'sales').
  const orderType = hasPackage ? 'package' : hasRental && !hasSale ? 'rental' : 'sales';

  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.subtotal, 0));
  const shippingCost = hasSale ? SALES_DELIVERY_FEE : 0;
  const tax = roundMoney(subtotal * TAX_RATE);
  const totalAmount = roundMoney(subtotal + shippingCost + tax);

  const customerInput = body.customer || {};
  const customer = {
    userId: user._id,
    name: str(customerInput.name, { max: 100, required: true, field: 'Customer name' }),
    email: str(customerInput.email, { max: 254, required: true, field: 'Customer email' }) ,
    phone: str(customerInput.phone, { max: 30, required: true, field: 'Customer phone' })
  };

  let deliveryAddress;
  if (orderType === 'sales') {
    const addr = body.deliveryAddress || {};
    deliveryAddress = {
      address: str(addr.address, { max: 300, required: true, field: 'Delivery address' }),
      city: str(addr.city, { max: 100, required: true, field: 'City' }),
      state: str(addr.state, { max: 100, required: true, field: 'State' }),
      postalCode: str(addr.postalCode, { max: 20, required: true, field: 'Postal code' }),
      country: str(addr.country, { max: 10 }) || 'LK'
    };
  }

  // No real card/PayPal gateway exists, so only offline methods can be chosen by customers.
  const requestedMethod = body.paymentDetails?.method;
  const method = requestedMethod === 'cash' ? 'cash' : 'slip';

  return {
    orderData: {
      orderType,
      customer,
      ...(deliveryAddress && { deliveryAddress }),
      items,
      ...(period && {
        rentalDetails: { startDate: period.startDate, endDate: period.endDate, status: 'pending' }
      }),
      paymentDetails: { method, amount: totalAmount },
      totalAmount,
      tax,
      shippingCost,
      status: 'pending',
      paymentStatus: 'pending',
      priority: 'medium',
      notes: str(body.notes, { max: 1000 }) || '',
      adminNotes: ''
    },
    stockReservations,
    clientTotal: typeof body.totalAmount === 'number' ? body.totalAmount : undefined
  };
};
