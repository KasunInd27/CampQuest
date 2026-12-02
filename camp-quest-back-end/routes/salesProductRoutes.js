// routes/salesProductRoutes.js
import express from 'express';
import {
  getSalesProducts,
  getSalesProduct,
  createSalesProduct,
  updateSalesProduct,
  deleteSalesProduct,
  getSalesProductStats
} from '../controllers/salesProductController.js';
import { protect, adminOnly } from '../middleware/auth-middleware.js';
import { validateObjectIdParams } from '../middleware/validate.js';



const router = express.Router();

// Public routes
router.get('/', getSalesProducts);
router.get('/stats', protect, adminOnly, getSalesProductStats);
router.get('/:id', getSalesProduct);

// Protected routes (Admin only)
router.post('/', protect, adminOnly, createSalesProduct);
router.put('/:id', protect, adminOnly, validateObjectIdParams('id'), updateSalesProduct);
router.delete('/:id', protect, adminOnly, validateObjectIdParams('id'), deleteSalesProduct);

export default router;