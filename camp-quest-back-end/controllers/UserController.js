import mongoose from 'mongoose';
import User, { RESET_FIELDS } from '../models/User.js';
import { sendOTPEmail, sendPasswordResetConfirmation } from '../services/emailService.js';
import { asString, isValidObjectId, safeRegex, parsePagination } from '../middleware/validate.js';
import { generateToken, setAuthCookie } from '../utils/authTokens.js';
import logger from '../utils/logger.js';

const USER_SORT_FIELDS = ['createdAt', 'updatedAt', 'name', 'email', 'role'];
const GENERIC_OTP_SENT =
  'If an account exists for this email address, an OTP has been sent. Please check your inbox.';
const GENERIC_OTP_INVALID = 'Invalid or expired OTP';

const countAdmins = () => User.countDocuments({ role: 'admin' });

export const updateProfile = async (req, res) => {
  try {
    const name = asString(req.body.name);
    const email = asString(req.body.email)?.trim().toLowerCase();
    const phone = asString(req.body.phone);
    const address = asString(req.body.address);
    const bio = asString(req.body.bio);
    const userId = req.user.id;

    // Check if email is already taken by another user
    if (email) {
      const existingUser = await User.findOne({ 
        email, 
        _id: { $ne: userId } 
      });
      
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: 'Email is already taken'
        });
      }
    }

    // Only these profile fields can be changed here; role and auth fields are never accepted.
    const updates = {};
    for (const [key, value] of Object.entries({ name, email, phone, address, bio })) {
      if (value !== undefined) updates[key] = value;
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      updates,
      { new: true, runValidators: true }
    ).select('-password');

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: updatedUser
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Update password
export const updatePassword = async (req, res) => {
  try {
    const currentPassword = asString(req.body.currentPassword);
    const newPassword = asString(req.body.newPassword);
    const userId = req.user.id;

    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Current password and a new password of at least 6 characters are required'
      });
    }

    // Get user with password (password is select:false on the schema)
    const user = await User.findById(userId).select('+password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check current password
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Update password and revoke all other sessions, then re-issue this session.
    user.password = newPassword;
    user.revokeSessions();
    await user.save();

    const token = generateToken(user);
    setAuthCookie(res, token);

    res.json({
      success: true,
      message: 'Password updated successfully',
      token
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Delete account
export const deleteAccount = async (req, res) => {
  try {
    const userId = req.user.id;
    
    await User.findByIdAndDelete(userId);
    
    res.json({
      success: true,
      message: 'Account deleted successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Get all users (Admin only — enforced in routes)
export const getAllUsers = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10, maxLimit: 100 });
    const search = safeRegex(req.query.search);
    const role = asString(req.query.role) || 'all';
    const sortBy = USER_SORT_FIELDS.includes(req.query.sortBy) ? req.query.sortBy : 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

    const query = {};
    if (search) {
      query.$or = [{ name: search }, { email: search }, { phone: search }];
    }
    if (['user', 'admin'].includes(role)) {
      query.role = role;
    }

    const users = await User.find(query)
      .select('-password')
      .sort({ [sortBy]: sortOrder })
      .limit(limit)
      .skip(skip);

    const totalUsers = await User.countDocuments(query);
    const totalPages = Math.ceil(totalUsers / limit);

    res.json({
      success: true,
      users,
      totalPages,
      currentPage: page,
      totalUsers,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1
    });
  } catch (error) {
    logger.error('Error fetching users', { error });
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
};

// Get single user (Admin only)
export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    const user = await User.findById(id).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, user });
  } catch (error) {
    logger.error('Error fetching user', { error });
    res.status(500).json({ success: false, message: 'Failed to fetch user' });
  }
};

// Update user role (Admin only)
export const updateUserRole = async (req, res) => {
  try {
    const { id } = req.params;
    const role = asString(req.body.role);

    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    if (!['user', 'admin'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role. Must be either "user" or "admin"'
      });
    }

    if (id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot change your own role'
      });
    }

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const previousRole = user.role;
    if (previousRole === role) {
      return res.json({ success: true, message: 'User role unchanged', user });
    }

    if (previousRole === 'admin' && (await countAdmins()) <= 1) {
      return res.status(400).json({ success: false, message: 'Cannot remove the last administrator' });
    }

    user.role = role;
    // Existing sessions were issued under the old role; force a fresh login.
    user.revokeSessions();
    await user.save();

    logger.info('User role changed', {
      actorId: req.user._id.toString(),
      targetUserId: id,
      from: previousRole,
      to: role
    });

    res.json({
      success: true,
      message: 'User role updated successfully',
      user
    });
  } catch (error) {
    logger.error('Error updating user role', { error });
    res.status(400).json({ success: false, message: 'Failed to update user role' });
  }
};

// Delete user (Admin only). Users delete their own account via DELETE /account.
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: 'Invalid user ID' });
    }

    if (id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Use account settings to delete your own account'
      });
    }

    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (target.role === 'admin' && (await countAdmins()) <= 1) {
      return res.status(400).json({ success: false, message: 'Cannot delete the last administrator' });
    }

    await User.deleteOne({ _id: new mongoose.Types.ObjectId(id) });

    logger.info('User deleted by admin', { actorId: req.user._id.toString(), targetUserId: id });

    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    logger.error('Error deleting user', { error });
    res.status(400).json({ success: false, message: 'Failed to delete user' });
  }
};

// Get user statistics (Admin only)
export const getUserStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const adminUsers = await User.countDocuments({ role: 'admin' });
    const regularUsers = await User.countDocuments({ role: 'user' });

    // Recent users (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentUsers = await User.countDocuments({
      createdAt: { $gte: thirtyDaysAgo }
    });

    // Users with complete profiles (have phone and address)
    const completeProfiles = await User.countDocuments({
      phone: { $ne: '' },
      address: { $ne: '' }
    });

    // Monthly user registration stats
    const monthlyStats = await User.aggregate([
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': -1, '_id.month': -1 }
      },
      {
        $limit: 12
      }
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        adminUsers,
        regularUsers,
        recentUsers,
        completeProfiles,
        monthlyRegistrations: monthlyStats
      }
    });
  } catch (error) {
    logger.error('Error fetching user stats', { error });
    res.status(500).json({ success: false, message: 'Failed to fetch user statistics' });
  }
};

// Search users (Admin only)
export const searchUsers = async (req, res) => {
  try {
    const q = safeRegex(req.query.q);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));

    if (!q) {
      return res.status(400).json({ success: false, message: 'Search query is required' });
    }

    const users = await User.find({ $or: [{ name: q }, { email: q }] })
      .select('name email role avatar createdAt')
      .limit(limit)
      .sort({ createdAt: -1 });

    res.json({ success: true, users });
  } catch (error) {
    logger.error('Error searching users', { error });
    res.status(500).json({ success: false, message: 'Failed to search users' });
  }
};

// Forgot Password - Send OTP
// Always answers with the same message so the endpoint cannot be used to discover
// which email addresses have accounts.
export const forgotPassword = async (req, res) => {
  try {
    const email = asString(req.body.email)?.trim().toLowerCase();

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const user = await User.findOne({ email }).select(RESET_FIELDS);

    if (user && user.authProvider !== 'google') {
      // Account-level budget: a fresh OTP resets the per-OTP attempt counter, so the
      // number of OTPs per hour must also be capped.
      if (user.registerResetRequest()) {
        const otp = user.generateResetOTP();
        await user.save();
        await sendOTPEmail(user.email, otp, user.name);
      } else {
        await user.save();
        logger.warn('Password reset request budget exceeded', { userId: user._id.toString() });
      }
    }

    res.json({ success: true, message: GENERIC_OTP_SENT });
  } catch (error) {
    logger.error('Forgot password error', { error });
    res.status(500).json({ success: false, message: 'Failed to send OTP. Please try again.' });
  }
};

// Verify OTP — on success the OTP is consumed and a single-use reset token is returned.
export const verifyOTP = async (req, res) => {
  try {
    const email = asString(req.body.email)?.trim().toLowerCase();
    const otp = asString(req.body.otp)?.trim();

    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Email and OTP are required' });
    }

    const user = await User.findOne({ email }).select(RESET_FIELDS);
    if (!user) {
      return res.status(400).json({ success: false, message: GENERIC_OTP_INVALID });
    }

    const result = user.verifyResetOTP(otp);
    if (result !== 'valid') {
      await user.save();
      return res.status(400).json({
        success: false,
        message: result === 'locked'
          ? 'Too many incorrect attempts. Please request a new OTP.'
          : GENERIC_OTP_INVALID
      });
    }

    const resetToken = user.issueResetToken();
    await user.save();

    res.json({
      success: true,
      message: 'OTP verified successfully',
      resetToken
    });
  } catch (error) {
    logger.error('Verify OTP error', { error });
    res.status(500).json({ success: false, message: 'Failed to verify OTP. Please try again.' });
  }
};

// Reset Password — requires the single-use token issued by verifyOTP.
export const resetPassword = async (req, res) => {
  try {
    const email = asString(req.body.email)?.trim().toLowerCase();
    const resetToken = asString(req.body.resetToken);
    const newPassword = asString(req.body.newPassword);

    if (!email || !resetToken || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Email, reset token, and new password are required'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long'
      });
    }

    const user = await User.findOne({ email }).select(RESET_FIELDS);
    if (!user || !user.verifyResetToken(resetToken)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset session. Please request a new OTP.'
      });
    }

    user.password = newPassword;
    user.clearPasswordReset();
    user.revokeSessions();
    await user.save();

    try {
      await sendPasswordResetConfirmation(user.email, user.name);
    } catch (error) {
      // The password is already changed; a failed confirmation email must not report failure.
      logger.warn('Password reset confirmation email failed', { error });
    }

    res.json({
      success: true,
      message: 'Password reset successful. You can now log in with your new password.'
    });
  } catch (error) {
    logger.error('Reset password error', { error });
    res.status(500).json({ success: false, message: 'Failed to reset password. Please try again.' });
  }
};
