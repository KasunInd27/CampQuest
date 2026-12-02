import mongoose from 'mongoose';
import { validateEnv } from './config/env.js';
import app from './app.js';

// Fail fast with a clear message if required secrets are missing (values are never printed).
try {
  validateEnv();
} catch (error) {
  console.error(`[config] ${error.message}`);
  process.exit(1);
}

// ✅ MongoDB connection + server start
const PORT = process.env.PORT || 5000;

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('Connected to MongoDB');
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    // Log only the message: connection errors can include the connection string.
    console.error('MongoDB connection error:', error.message);
    process.exit(1);
  });
