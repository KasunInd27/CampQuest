import express from 'express';
const router = express.Router();
import {
  createFeedback,
  getUserFeedback,
  getAllFeedback,
  updateFeedback,
  deleteFeedback,
  getFeedbackStats
} from'../controllers/feedbackController.js';
import { protect, adminOnly } from '../middleware/auth-middleware.js';
import { feedbackLimiter } from '../middleware/rateLimiters.js';
import { validateObjectIdParams } from '../middleware/validate.js';

// User routes
router.post('/', protect, feedbackLimiter, createFeedback);
router.get('/my-feedback', protect, getUserFeedback);
router.put('/:id', protect, validateObjectIdParams('id'), updateFeedback);
router.delete('/:id', protect, validateObjectIdParams('id'), deleteFeedback);

// Admin routes
router.get('/', protect, adminOnly, getAllFeedback);
router.delete('/admin/:id', protect, adminOnly, validateObjectIdParams('id'), deleteFeedback);
router.get('/stats', protect, adminOnly, getFeedbackStats);

export default router;