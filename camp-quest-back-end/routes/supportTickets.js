// Add these routes to supportTicketRoutes.js
import express from 'express';  
const router = express.Router();
import {
  createSupportTicket,
  getUserTickets,
  getAllTickets,
  updateTicket,
  deleteTicket,
  getTicketStats,
  addReplyToTicket  // Add this new function
} from '../controllers/supportTicketController.js';
import { protect, adminOnly } from '../middleware/auth-middleware.js';
import { supportTicketLimiter } from '../middleware/rateLimiters.js';
import { validateObjectIdParams } from '../middleware/validate.js';

// User routes
router.post('/', protect, supportTicketLimiter, createSupportTicket);
router.get('/my-tickets', protect, getUserTickets);
router.post('/:id/reply', protect, supportTicketLimiter, validateObjectIdParams('id'), addReplyToTicket); // Add this route

// Admin routes
router.get('/', protect, adminOnly, getAllTickets);
router.put('/:id', protect, adminOnly, validateObjectIdParams('id'), updateTicket);
router.delete('/:id', protect, adminOnly, validateObjectIdParams('id'), deleteTicket);
router.get('/stats', protect, adminOnly, getTicketStats);

export default router;