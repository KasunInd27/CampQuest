import express from 'express';
import { register, login, logout, getMe } from '../controllers/AuthController.js';
import { protect } from '../middleware/auth-middleware.js';
import { loginLimiter, registerLimiter } from '../middleware/rateLimiters.js';

const router = express.Router();

router.post('/register', registerLimiter, register);
router.post('/login', loginLimiter, login);
router.post('/logout', logout);
router.get('/me', protect, getMe);

export default router;