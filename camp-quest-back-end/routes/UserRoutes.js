// routes/UserRoutes.js
import express from 'express';
import {
  updateProfile,
  updatePassword,
  deleteAccount,
  searchUsers,
  getUserStats,
  updateUserRole,
  getAllUsers,
  deleteUser,
  getUserById,
  forgotPassword,
  verifyOTP,
  resetPassword
} from '../controllers/UserController.js';
import { protect, adminOnly } from '../middleware/auth-middleware.js';
import { otpRequestLimiter, otpVerifyLimiter } from '../middleware/rateLimiters.js';
import { validateObjectIdParams } from '../middleware/validate.js';

const router = express.Router();

// Public routes (no authentication required, rate limited)
router.post('/forgot-password', otpRequestLimiter, forgotPassword);
router.post('/verify-otp', otpVerifyLimiter, verifyOTP);
router.post('/reset-password', otpVerifyLimiter, resetPassword);

// Authenticated user — own account only (user id always comes from the token)
router.put('/profile', protect, updateProfile);
router.put('/password', protect, updatePassword);
router.delete('/account', protect, deleteAccount);

// Admin-only user management
router.get('/search', protect, adminOnly, searchUsers);
router.get('/stats', protect, adminOnly, getUserStats);
router.get('/', protect, adminOnly, getAllUsers);
router.get('/:id', protect, adminOnly, validateObjectIdParams('id'), getUserById);
router.put('/:id/role', protect, adminOnly, validateObjectIdParams('id'), updateUserRole);
router.delete('/:id', protect, adminOnly, validateObjectIdParams('id'), deleteUser);

export default router;
