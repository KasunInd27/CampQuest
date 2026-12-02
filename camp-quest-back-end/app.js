// app.js — builds the Express app without connecting to MongoDB or listening,
// so it can be imported by server.js and by the automated tests.
import './config/env.js';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import path from 'path';
import { fileURLToPath } from 'url';

import authRoutes from './routes/AuthRoutes.js';
import userRoutes from './routes/UserRoutes.js';
import adminRoutes from './routes/AdminRoutes.js';
import feedbackRoutes from './routes/feedback.js';
import supportTicketRoutes from './routes/supportTickets.js';
import categoryRoutes from './routes/categoryRoutes.js';
import RentalProductRoutes from './routes/rentalProductRoutes.js';
import SalesProductRoutes from './routes/salesProductRoutes.js';
import OrderRoutes from './routes/orderRoutes.js';
import BlogPostRoutes from './routes/blogPostRoutes.js';
import DashboardRoutes from './routes/dashboardRoutes.js';
import blogInteractionRoutes from './routes/blogInteractionRoutes.js';
import googleLoginRoutes from './routes/googleLoginRoutes.js';
import cartRoutes from './routes/cartRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import packageRoutes from './routes/packageRoutes.js';
import { sanitizeRequest } from './middleware/validate.js';
import logger from './utils/logger.js';

const app = express();

// Required behind Render's proxy so req.ip and secure cookies work.
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers. The API is consumed cross-origin by the Vercel frontend,
// so resources must be loadable cross-origin (access is still governed by CORS).
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// CORS: only the configured frontend origins may make credentialed browser requests.
const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((s) => s.trim().replace(/\/$/, ''))
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header are not cross-site browser requests
    // (curl, server-to-server, health checks). CORS cannot restrict those anyway;
    // authentication and authorization still apply to every route.
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    // Disallowed origin: respond without CORS headers so the browser blocks it.
    return callback(null, false);
  },
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(sanitizeRequest);

// Public static media only. Payment slips are private and are served exclusively
// through the authenticated GET /api/orders/:id/payment-slip endpoint.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use('/media', express.static(path.join(__dirname, 'media')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/support-tickets', supportTicketRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/rental-products', RentalProductRoutes);
app.use('/api/sales-products', SalesProductRoutes);
app.use('/api/orders', OrderRoutes);
app.use('/api/blog-posts', BlogPostRoutes);
app.use('/api/dashboard', DashboardRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/blog-interactions', blogInteractionRoutes);
app.use('/api/auth/google', googleLoginRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/packages', packageRoutes);

app.use('/api', (req, res) => {
  res.status(404).json({ success: false, statusCode: 404, message: 'Not found' });
});

// Error handling middleware — never leak stack traces or internal messages for 5xx.
export const errorHandler = (err, req, res, next) => { // eslint-disable-line no-unused-vars -- Express needs 4 args
  let statusCode = err.statusCode || err.status || 500;
  if (err.type === 'entity.too.large') statusCode = 413;
  if (err.type === 'entity.parse.failed') statusCode = 400;

  if (statusCode >= 500) {
    logger.error('Unhandled error', { path: req.path, method: req.method, error: err });
  }

  const expose = statusCode < 500 || process.env.NODE_ENV !== 'production';
  res.status(statusCode).json({
    success: false,
    statusCode,
    message: expose ? err.message || 'Request failed' : 'Internal Server Error'
  });
};
app.use(errorHandler);

export default app;
