import express from 'express';
import {
  createOrder,
  getOrders,
  getOrder,
  updateOrderStatus,
  cancelOrder,
  getOrderStats,
  getUserOrders,
  getUserOrder,
  updateOrderDeliveryDetails,
  cancelUserOrder,
  getUserOrderStats,
  getAdminOrders,
  getAdminOrderStats,
  updateAdminOrder,
  deleteAdminOrder,
  bulkUpdateOrders,
  uploadSlip,
  getPaymentSlip
} from '../controllers/orderController.js';

import { protect, adminOnly } from '../middleware/auth-middleware.js';
import { paymentSlipUpload } from '../middleware/paymentSlipUpload.js';
import { validateObjectIdParams } from '../middleware/validate.js';

const router = express.Router();
const validId = validateObjectIdParams('id');

// User routes (Authenticated)
router.post('/', protect, createOrder);
router.post('/:id/upload-slip', protect, validId, paymentSlipUpload, uploadSlip);
router.get('/:id/payment-slip', protect, validId, getPaymentSlip); // owner or admin (checked in controller)
router.get('/user/orders', protect, getUserOrders);
router.get('/user/orders/stats', protect, getUserOrderStats);
router.get('/user/orders/:id', protect, validId, getUserOrder);
router.put('/user/orders/:id/delivery', protect, validId, updateOrderDeliveryDetails);
router.put('/user/orders/:id/cancel', protect, validId, cancelUserOrder);

// Admin routes (Authenticated + Admin Only)
router.get('/admin/orders', protect, adminOnly, getAdminOrders);
router.get('/admin/orders/stats', protect, adminOnly, getAdminOrderStats);
router.put('/admin/orders/bulk-update', protect, adminOnly, bulkUpdateOrders);
router.get('/admin/orders/:id', protect, adminOnly, validId, getOrder);
router.put('/admin/orders/:id', protect, adminOnly, validId, updateAdminOrder);
router.delete('/admin/orders/:id', protect, adminOnly, validId, deleteAdminOrder);

// General Admin/Base routes
router.get('/', protect, adminOnly, getOrders);
router.get('/stats', protect, adminOnly, getOrderStats);
router.get('/:id', protect, validId, getOrder); // owner or admin (checked in controller)
router.put('/:id/status', protect, adminOnly, validId, updateOrderStatus);
router.put('/:id/cancel', protect, adminOnly, validId, cancelOrder);

export default router;
