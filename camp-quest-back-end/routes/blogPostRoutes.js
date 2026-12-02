// routes/blogPostRoutes.js
import express from 'express';
const router = express.Router();

import {
  getAllBlogPosts,
  getBlogPostById,
  createBlogPost,
  updateBlogPost,
  deleteBlogPost,
  getBlogStats,
  getCategories
} from '../controllers/blogPostController.js';
import { protect, adminOnly, optionalAuth } from '../middleware/auth-middleware.js';
import { validateObjectIdParams } from '../middleware/validate.js';


// Public routes (drafts are only returned to admins — see controller)
router.get('/', optionalAuth, getAllBlogPosts);
router.get('/stats', protect, adminOnly, getBlogStats);
router.get('/categories', getCategories);
router.get('/:id', optionalAuth, validateObjectIdParams('id'), getBlogPostById);

// Admin routes
router.post('/', protect, adminOnly, createBlogPost);
router.put('/:id', protect, adminOnly, validateObjectIdParams('id'), updateBlogPost);
router.delete('/:id', protect, adminOnly, validateObjectIdParams('id'), deleteBlogPost);

export default router;