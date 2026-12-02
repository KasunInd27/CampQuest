import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { generateToken, setAuthCookie, clearAuthCookie, extractToken } from '../utils/authTokens.js';
import { asString } from '../middleware/validate.js';
import logger from '../utils/logger.js';

export const register = async (req, res) => {
  try {
    const name = asString(req.body.name)?.trim();
    const email = asString(req.body.email)?.trim().toLowerCase();
    const password = asString(req.body.password);

    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Name, email and a password of at least 6 characters are required'
      });
    }

    // Check if user exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'User already exists'
      });
    }

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      role: 'user'
    });

    // Generate token and set the httpOnly session cookie
    const token = generateToken(user);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      token, // ✅ Add token to response
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    logger.error('Registration failed', { error });
    res.status(500).json({
      success: false,
      message: 'Registration failed'
    });
  }
};

export const login = async (req, res) => {
  try {
    // Coerce to strings: blocks {"$ne": null}-style operator injection.
    const email = asString(req.body.email)?.trim().toLowerCase();
    const password = asString(req.body.password);

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
    }

    // Check if user exists
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }


    // Generate token and set the httpOnly session cookie
    const token = generateToken(user);
    setAuthCookie(res, token);

    res.json({
      success: true,
      token, // ✅ Add token to response
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    logger.error('Login failed', { error });
    res.status(500).json({
      success: false,
      message: 'Login failed'
    });
  }
};

// Logout clears the cookie and revokes the session server-side (bumps tokenVersion),
// so a copied bearer token stops working too.
export const logout = async (req, res) => {
  try {
    const token = extractToken(req);
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded?.id) {
        await User.updateOne(
          { _id: decoded.id, tokenVersion: decoded.tv || 0 },
          { $inc: { tokenVersion: 1 } }
        );
      }
    }
  } catch {
    // Invalid/expired token: nothing to revoke.
  }

  clearAuthCookie(res);

  res.json({
    success: true,
    message: 'Logged out successfully'
  });
};

export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    res.json({
      success: true,
      user
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};