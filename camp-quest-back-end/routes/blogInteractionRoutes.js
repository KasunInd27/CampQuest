// routes/blogInteractionRoutes.js
import express from 'express';
const router = express.Router();

import {
  addRating,
  getUserRating,
  getBlogRatingStats,
  toggleLike,
  getLikeStatus,
  addComment,
  getComments,
  deleteComment,
  updateCommentStatus,
  getBlogPostStats
} from '../controllers/blogInteractionController.js';
import { getUserIdentifier } from '../middleware/userIdentifier.js';
import { protect, adminOnly, optionalAuth } from '../middleware/auth-middleware.js';
import { commentLimiter, interactionLimiter } from '../middleware/rateLimiters.js';
import { validateObjectIdParams } from '../middleware/validate.js';

const validPost = validateObjectIdParams('blogPostId');
const validComment = validateObjectIdParams('commentId');

// Apply user identifier middleware to all routes
router.use(getUserIdentifier);

// Rating routes
router.post('/:blogPostId/ratings', interactionLimiter, validPost, addRating);
router.get('/:blogPostId/ratings/user', validPost, getUserRating);
router.get('/:blogPostId/ratings/stats', validPost, getBlogRatingStats);

// Like routes
router.post('/:blogPostId/likes/toggle', interactionLimiter, validPost, toggleLike);
router.get('/:blogPostId/likes/status', validPost, getLikeStatus);

// Comment routes
router.post('/:blogPostId/comments', commentLimiter, validPost, addComment);
// Public callers only ever get approved comments; admins may filter by status.
router.get('/:blogPostId/comments', optionalAuth, validPost, getComments);

// Moderation (admin only)
router.delete('/comments/:commentId', protect, adminOnly, validComment, deleteComment);
router.patch('/comments/:commentId/status', protect, adminOnly, validComment, updateCommentStatus);

// Combined stats
router.get('/:blogPostId/stats', validPost, getBlogPostStats);

export default router;