// routes/rentalProductRoutes.js
import express from 'express';
import {
  getRentalProducts,
  getRentalProduct,
  createRentalProduct,
  updateRentalProduct,
  deleteRentalProduct,
  getRentalProductStats,
  updateProductQuantity
} from '../controllers/rentalProductController.js';
import { protect, adminOnly } from '../middleware/auth-middleware.js';
import { validateObjectIdParams } from '../middleware/validate.js';



const router = express.Router();

// Public routes
router.get('/', getRentalProducts);
router.get('/stats', protect, adminOnly, getRentalProductStats);
router.get('/:id', getRentalProduct);

// Protected routes (Admin only)
router.post('/', protect, adminOnly, createRentalProduct);
router.put('/:id', protect, adminOnly, validateObjectIdParams('id'), updateRentalProduct);
router.put('/:id/quantity', protect, adminOnly, validateObjectIdParams('id'), updateProductQuantity);
router.delete('/:id', protect, adminOnly, validateObjectIdParams('id'), deleteRentalProduct);

export default router;