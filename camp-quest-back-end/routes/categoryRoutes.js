// routes/categoryRoutes.js
import express from 'express';
import {
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryStats
} from '../controllers/categoryController.js';
import { protect, adminOnly } from '../middleware/auth-middleware.js';
import { validateObjectIdParams } from '../middleware/validate.js';


const router = express.Router();

// Public routes
router.get('/', getCategories);
router.get('/stats', protect, adminOnly, getCategoryStats);
router.get('/:id', getCategory);

// Protected routes (Admin only)
router.post('/', protect, adminOnly, createCategory);
router.put('/:id', protect, adminOnly, validateObjectIdParams('id'), updateCategory);
router.delete('/:id', protect, adminOnly, validateObjectIdParams('id'), deleteCategory);

export default router;