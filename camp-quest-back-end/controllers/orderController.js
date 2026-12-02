// controllers/orderController.js
import Order from '../models/Order.js';
import User from '../models/User.js';
import SalesProduct from '../models/SalesProduct.js';
import RentalProduct from '../models/RentalProduct.js';
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import { getTransporter, getFromAddress, isMailConfigured } from '../config/mailer.js';
import { buildOrderFromRequest, OrderValidationError } from '../services/orderPricing.js';
import { asString, isValidObjectId, safeRegex, parsePagination } from '../middleware/validate.js';
import { PAYMENT_SLIP_DIR, LEGACY_PAYMENT_SLIP_DIR, savePaymentSlip } from '../middleware/paymentSlipUpload.js';
import logger from '../utils/logger.js';

const ORDER_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'completed', 'cancelled', 'returned'];
const PAYMENT_STATUSES = ['pending', 'verification_pending', 'completed', 'failed', 'refunded'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

// Helper function to send low stock alerts
const sendLowStockAlert = async (product, productType, currentStock) => {
  try {
    if (!isMailConfigured()) {
      logger.warn('Low stock alert skipped: email is not configured', { product: product.name });
      return;
    }

    // Get all admin users
    const adminUsers = await User.find({ role: 'admin' }, 'email name');

    if (adminUsers.length === 0) {
      console.log('No admin users found for low stock alert');
      return;
    }

    const adminEmails = adminUsers.map(admin => admin.email);

    const mailOptions = {
      from: getFromAddress(),
      to: adminEmails.join(','),
      subject: `🚨 Low Stock Alert - ${product.name}`,
      html: `
        <h2>Low Stock Alert</h2>
        <p><strong>Product:</strong> ${product.name}</p>
        <p><strong>Type:</strong> ${productType}</p>
        <p><strong>Current Stock:</strong> ${currentStock}</p>
        
        <p style="color: red; font-weight: bold;">
          ⚠️ This product's stock has fallen below the minimum threshold of 5 units.
        </p>
        
        <p>Please consider restocking this item soon to avoid potential stockouts.</p>
        
        <hr>
        <p style="font-size: 12px; color: #666;">
          This is an automated alert from your inventory management system.
        </p>
      `
    };

    await getTransporter().sendMail(mailOptions);
    console.log(`Low stock alert sent for ${productType}: ${product.name}`);
  } catch (error) {
    console.error('Error sending low stock alert:', error);
  }
};

// Create order — every amount is recalculated on the server (services/orderPricing.js).
export const createOrder = async (req, res) => {
  if (!req.user || !req.user._id) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required to place an order'
    });
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { orderData, stockReservations, clientTotal } = await buildOrderFromRequest(req.body, req.user, session);

    // Reserve stock atomically: the decrement only succeeds if enough units remain,
    // so two concurrent orders cannot both take the last item.
    const lowStockAlerts = [];
    for (const reservation of stockReservations) {
      const updated = await reservation.Model.findOneAndUpdate(
        { _id: reservation.productId, [reservation.field]: { $gte: reservation.quantity } },
        { $inc: { [reservation.field]: -reservation.quantity } },
        { new: true, session }
      );

      if (!updated) {
        throw new OrderValidationError(`Insufficient stock for ${reservation.name}`);
      }

      if (updated[reservation.field] <= 5) {
        lowStockAlerts.push({ product: updated, productType: reservation.productType, currentStock: updated[reservation.field] });
      }
    }

    const order = new Order(orderData);
    await order.save({ session });
    await session.commitTransaction();

    if (clientTotal !== undefined && Math.abs(clientTotal - order.totalAmount) > 0.01) {
      logger.warn('Client-submitted order total ignored', {
        orderId: order._id.toString(),
        userId: req.user._id.toString()
      });
    }

    // Emails are sent after the commit so a mail failure cannot roll back the order.
    for (const alert of lowStockAlerts) {
      await sendLowStockAlert(alert.product, alert.productType, alert.currentStock);
    }

    res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: order
    });
  } catch (error) {
    if (session.inTransaction()) await session.abortTransaction();
    if (error instanceof OrderValidationError) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    logger.error('Order creation error', { error });
    res.status(400).json({
      success: false,
      message: 'Failed to create order'
    });
  } finally {
    session.endSession();
  }
};

// Helper function to restore product quantities (for order cancellation)
const restoreProductQuantities = async (items) => {
  const restorations = [];

  for (const item of items) {
    try {
      if (item.type === 'package') continue; // Packages have no tracked stock

      let Model;
      let quantityField;

      if (item.type === 'rental' || item.rentalDays > 0) {
        Model = RentalProduct;
        quantityField = 'availableQuantity';
      } else {
        Model = SalesProduct;
        quantityField = 'stock';
      }

      const product = await Model.findByIdAndUpdate(
        item.product,
        { $inc: { [quantityField]: item.quantity } },
        { new: true }
      );

      if (!product) {
        logger.warn('Product not found for stock restoration', { productId: String(item.product) });
        continue;
      }

      restorations.push({
        productId: item.product,
        productName: product.name,
        newQuantity: product[quantityField],
        quantityRestored: item.quantity
      });
    } catch (error) {
      logger.error('Error restoring product stock', { productId: String(item.product), error });
    }
  }

  return restorations;
};

// Updated cancel order function to restore quantities
export const cancelUserOrder = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;
    const { cancelReason } = req.body;
    const userId = req.user._id;

    if (!userId) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    // Validate IDs
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(userId)) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: 'Invalid ID'
      });
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);

    const order = await Order.findOne({
      _id: id,
      $or: [
        { 'customer.userId': userObjectId },
        { 'customer.id': userObjectId }
      ]
    }).session(session);

    if (!order) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if order can be cancelled
    if (!['pending', 'processing'].includes(order.status)) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: 'Order cannot be cancelled at this stage'
      });
    }

    // Update order status to cancelled
    order.status = 'cancelled';
    order.cancelReason = cancelReason || 'Cancelled by customer';
    await order.save({ session });

    await session.commitTransaction();

    // Restore product quantities (outside transaction)
    const restorations = await restoreProductQuantities(order.items);

    res.json({
      success: true,
      message: 'Order cancelled successfully',
      order,
      restorations // Include info about quantity restorations
    });
  } catch (error) {
    await session.abortTransaction();
    console.error('Error cancelling order:', error);
    res.status(400).json({
      success: false,
      message: error.message
    });
  } finally {
    session.endSession();
  }
};

// Updated admin cancel order function
export const cancelOrder = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;
    const { cancelReason } = req.body;

    const order = await Order.findById(id).session(session);

    if (!order) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Update order status to cancelled
    order.status = 'cancelled';
    order.cancelReason = cancelReason || 'Cancelled by admin';
    await order.save({ session });

    await session.commitTransaction();

    // Restore product quantities (outside transaction)
    const restorations = await restoreProductQuantities(order.items);

    res.json({
      success: true,
      message: 'Order cancelled successfully',
      order,
      restorations
    });
  } catch (error) {
    await session.abortTransaction();
    console.error('Error cancelling order:', error);
    res.status(400).json({
      success: false,
      message: error.message
    });
  } finally {
    session.endSession();
  }
};

// Get user's orders (using authenticated user ID)
export const getUserOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const userId = req.user._id;

    // Validate userId is a valid ObjectId
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID format'
      });
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);

    // Build query - check both customer.userId and customer.id fields
    let query = {
      $or: [
        { 'customer.userId': userObjectId },
        { 'customer.id': userObjectId }
      ]
    };

    if (ORDER_STATUSES.includes(asString(status))) {
      query.status = status;
    }

    const orders = await Order.find(query)
      .populate('items.product')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Order.countDocuments(query);

    res.json({
      success: true,
      orders,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    console.error('Error in getUserOrders:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Get order statistics for user (using authenticated user ID)
export const getUserOrderStats = async (req, res) => {
  try {
    const userId = req.user._id;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    // Validate userId is a valid ObjectId
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    // Convert userId to ObjectId
    const userObjectId = new mongoose.Types.ObjectId(userId);

    // Build query - check both customer.userId and customer.id fields
    const userQuery = {
      $or: [
        { 'customer.userId': userObjectId },
        { 'customer.id': userObjectId }
      ]
    };

    // Get status breakdown
    const stats = await Order.aggregate([
      { $match: userQuery },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$totalAmount' }
        }
      }
    ]);

    // Get total orders count
    const totalOrders = await Order.countDocuments(userQuery);

    // Get total spent (excluding cancelled orders)
    const totalSpentResult = await Order.aggregate([
      {
        $match: {
          ...userQuery,
          status: { $ne: 'cancelled' }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$totalAmount' }
        }
      }
    ]);

    // If no orders found, return default stats
    if (totalOrders === 0) {
      return res.json({
        success: true,
        stats: {
          totalOrders: 0,
          totalSpent: 0,
          statusBreakdown: []
        }
      });
    }

    res.json({
      success: true,
      stats: {
        totalOrders,
        totalSpent: totalSpentResult[0]?.total || 0,
        statusBreakdown: stats
      }
    });
  } catch (error) {
    console.error('Error in getUserOrderStats:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Get single order
export const getUserOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    // Validate IDs
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ID'
      });
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);

    const order = await Order.findOne({
      _id: id,
      $or: [
        { 'customer.userId': userObjectId },
        { 'customer.id': userObjectId }
      ]
    }).populate('items.product');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      order
    });
  } catch (error) {
    console.error('Error in getUserOrder:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Update order delivery details (only within 24 hours)
export const updateOrderDeliveryDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const { deliveryAddress, customer } = req.body;
    const userId = req.user._id;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: 'User ID is required'
      });
    }

    // Validate IDs
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ID'
      });
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);

    const order = await Order.findOne({
      _id: id,
      $or: [
        { 'customer.userId': userObjectId },
        { 'customer.id': userObjectId }
      ]
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Block editing of rental and package orders
    if (order.orderType === 'rental' || order.orderType === 'package') {
      return res.status(403).json({
        success: false,
        message: order.orderType === 'package'
          ? 'Special Package orders cannot be edited.'
          : 'Rental orders cannot be edited.'
      });
    }

    // Check if order is within 24 hours
    const orderTime = new Date(order.createdAt);
    const currentTime = new Date();
    const hoursDifference = (currentTime - orderTime) / (1000 * 60 * 60);

    if (hoursDifference > 24) {
      return res.status(400).json({
        success: false,
        message: 'Order details can only be updated within 24 hours of placing the order'
      });
    }

    // Check if order status allows updates
    if (!['pending', 'processing'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: 'Order cannot be updated as it is already in progress'
      });
    }

    // Only contact and delivery fields may be changed by the customer.
    const update = {};
    if (deliveryAddress && typeof deliveryAddress === 'object') {
      for (const field of ['address', 'city', 'state', 'postalCode', 'country']) {
        const value = asString(deliveryAddress[field]);
        if (value !== undefined) update[`deliveryAddress.${field}`] = value.trim().slice(0, 300);
      }
    }
    const name = asString(customer?.name);
    const phone = asString(customer?.phone);
    if (name) update['customer.name'] = name.trim().slice(0, 100);
    if (phone) update['customer.phone'] = phone.trim().slice(0, 30);

    // Update order
    const updatedOrder = await Order.findByIdAndUpdate(
      id,
      update,
      { new: true, runValidators: true }
    ).populate('items.product');

    res.json({
      success: true,
      message: 'Order updated successfully',
      order: updatedOrder
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Admin functions remain the same...
export const getOrders = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const status = asString(req.query.status);

    let query = {};
    if (ORDER_STATUSES.includes(status)) {
      query.status = status;
    }

    const orders = await Order.find(query)
      .populate('items.product')
      .populate('customer.userId', 'name email')
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(skip);

    const total = await Order.countDocuments(query);

    res.json({
      success: true,
      orders,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

export const getOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const order = await Order.findById(id)
      .populate('items.product')
      .populate('customer.userId', 'name email');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Access Control: Admin can see everything, users can see their own
    // account for both populated and unpopulated userId fields
    const orderUserId = order.customer?.userId?._id || order.customer?.userId;
    const isOwner = orderUserId && orderUserId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own orders.'
      });
    }

    res.json({
      success: true,
      order
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const status = asString(req.body.status);
    const trackingNumber = asString(req.body.trackingNumber);
    const notes = asString(req.body.notes);

    if (status !== undefined && !ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid order status' });
    }

    const update = {};
    if (status !== undefined) update.status = status;
    if (trackingNumber !== undefined) update.trackingNumber = trackingNumber;
    if (notes !== undefined) update.notes = notes;

    const order = await Order.findByIdAndUpdate(
      id,
      update,
      { new: true, runValidators: true }
    ).populate('items.product');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      message: 'Order updated successfully',
      order
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

export const getOrderStats = async (req, res) => {
  try {
    const stats = await Order.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$totalAmount' }
        }
      }
    ]);

    const totalOrders = await Order.countDocuments();
    const totalRevenueResult = await Order.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);

    res.json({
      success: true,
      stats: {
        totalOrders,
        totalRevenue: totalRevenueResult[0]?.total || 0,
        statusBreakdown: stats
      }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// controllers/orderController.js - Add these new functions

// controllers/orderController.js - Update getAdminOrders function
export const getAdminOrders = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const status = asString(req.query.status);
    const orderType = asString(req.query.orderType);
    const priority = asString(req.query.priority);
    const startDate = asString(req.query.startDate);
    const endDate = asString(req.query.endDate);
    const searchRegex = safeRegex(req.query.search);

    let query = {};

    // Filter by order type (rental/sales/package)
    // When fetching rental orders, also include package orders
    if (orderType === 'rental') {
      query.orderType = { $in: ['rental', 'package'] };
    } else if (['sales', 'package'].includes(orderType)) {
      query.orderType = orderType;
    }

    // Filter by status
    if (ORDER_STATUSES.includes(status)) {
      query.status = status;
    }

    // Filter by priority
    if (PRIORITIES.includes(priority)) {
      query.priority = priority;
    }

    // Date range filter
    const start = startDate ? new Date(startDate) : null;
    const end = endDate ? new Date(endDate) : null;
    if ((start && !Number.isNaN(start.getTime())) || (end && !Number.isNaN(end.getTime()))) {
      query.createdAt = {};
      if (start && !Number.isNaN(start.getTime())) query.createdAt.$gte = start;
      if (end && !Number.isNaN(end.getTime())) query.createdAt.$lte = end;
    }

    // Search filter (user input is regex-escaped)
    if (searchRegex) {
      query.$or = [
        { orderNumber: searchRegex },
        { 'customer.name': searchRegex },
        { 'customer.email': searchRegex }
      ];
    }

    const orders = await Order.find(query)
      .populate('items.product')
      .populate('customer.userId', 'name email')
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(skip);

    const total = await Order.countDocuments(query);

    res.json({
      success: true,
      orders,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total
    });
  } catch (error) {
    console.error('Error in getAdminOrders:', error);
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Get admin order statistics
export const getAdminOrderStats = async (req, res) => {
  try {
    const orderType = asString(req.query.orderType);

    let matchQuery = {};
    if (orderType === 'rental') {
      matchQuery.orderType = { $in: ['rental', 'package'] };
    } else if (['sales', 'package'].includes(orderType)) {
      matchQuery.orderType = orderType;
    }

    // Get status breakdown
    const statusStats = await Order.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$totalAmount' }
        }
      }
    ]);

    // Get priority breakdown
    const priorityStats = await Order.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get total orders count
    const totalOrders = await Order.countDocuments(matchQuery);

    // Get total revenue (excluding cancelled orders)
    const revenueResult = await Order.aggregate([
      {
        $match: {
          ...matchQuery,
          status: { $ne: 'cancelled' }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$totalAmount' }
        }
      }
    ]);

    // Get pending orders count
    const pendingOrders = await Order.countDocuments({
      ...matchQuery,
      status: 'pending'
    });

    res.json({
      success: true,
      stats: {
        totalOrders,
        totalRevenue: revenueResult[0]?.total || 0,
        pendingOrders,
        statusBreakdown: statusStats,
        priorityBreakdown: priorityStats
      }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Update order status and other details (Admin)
export const updateAdminOrder = async (req, res) => {
  try {
    const { id } = req.params;
    // Explicit allowlist: customer identity, items and amounts can never be changed here.
    const status = asString(req.body.status);
    const trackingNumber = asString(req.body.trackingNumber);
    const notes = asString(req.body.notes);
    const adminNotes = asString(req.body.adminNotes);
    const priority = asString(req.body.priority);
    const paymentStatus = asString(req.body.paymentStatus);

    if (status && !ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid order status' });
    }
    if (priority && !PRIORITIES.includes(priority)) {
      return res.status(400).json({ success: false, message: 'Invalid priority' });
    }
    if (paymentStatus && !PAYMENT_STATUSES.includes(paymentStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid payment status' });
    }

    const updateData = {};
    if (status) updateData.status = status;
    if (trackingNumber) updateData.trackingNumber = trackingNumber;
    if (notes) updateData.notes = notes;
    if (adminNotes) updateData.adminNotes = adminNotes;
    if (priority) updateData.priority = priority;
    // Payment status changes are admin-only (this route is behind protect + adminOnly).
    if (paymentStatus) updateData.paymentStatus = paymentStatus;

    const order = await Order.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    ).populate('items.product').populate('customer.userId', 'name email');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      message: 'Order updated successfully',
      order
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Delete order (Admin)
export const deleteAdminOrder = async (req, res) => {
  try {
    const { id } = req.params;

    const order = await Order.findByIdAndDelete(id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    res.json({
      success: true,
      message: 'Order deleted successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Bulk update orders (Admin)
export const bulkUpdateOrders = async (req, res) => {
  try {
    const { orderIds, updateData } = req.body;

    if (!orderIds || !Array.isArray(orderIds) || orderIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Order IDs are required'
      });
    }

    if (orderIds.length > 200 || !orderIds.every(isValidObjectId)) {
      return res.status(400).json({ success: false, message: 'Invalid order IDs' });
    }

    // Bulk actions in the admin UI only change status or priority.
    const update = {};
    const status = asString(updateData?.status);
    const priority = asString(updateData?.priority);
    if (status !== undefined) {
      if (!ORDER_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid order status' });
      }
      update.status = status;
    }
    if (priority !== undefined) {
      if (!PRIORITIES.includes(priority)) {
        return res.status(400).json({ success: false, message: 'Invalid priority' });
      }
      update.priority = priority;
    }
    if (Object.keys(update).length === 0) {
      return res.status(400).json({ success: false, message: 'Only status or priority can be bulk updated' });
    }

    const result = await Order.updateMany(
      { _id: { $in: orderIds } },
      { $set: update },
      { runValidators: true }
    );

    res.json({
      success: true,
      message: `${result.modifiedCount} orders updated successfully`,
      modifiedCount: result.modifiedCount
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// Upload Payment Slip (order owner only). The file has already been validated by
// middleware/paymentSlipUpload.js (size, MIME type and file signature).
export const uploadSlip = async (req, res) => {
  try {
    const { id } = req.params;

    if (!req.file || !req.paymentSlipType) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const order = await Order.findOne({
      _id: id,
      $or: [
        { 'customer.userId': req.user._id },
        { 'customer.id': req.user._id }
      ]
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found or access denied'
      });
    }

    if (order.status === 'cancelled' || ['completed', 'refunded'].includes(order.paymentStatus)) {
      return res.status(400).json({
        success: false,
        message: 'A payment slip can no longer be uploaded for this order'
      });
    }

    const stored = await savePaymentSlip(req.file.buffer, req.paymentSlipType);

    // Update order with slip details. fileUrl points at the authenticated download
    // endpoint — slips are never served from a public static directory.
    order.paymentSlip = {
      fileName: stored.fileName,
      fileUrl: `/api/orders/${order._id}/payment-slip`,
      mimeType: stored.mimeType,
      size: stored.size,
      uploadedAt: new Date()
    };
    order.paymentDetails.method = 'slip';
    // Slip upload only ever moves the order to "awaiting admin verification".
    order.paymentStatus = 'verification_pending';

    await order.save();

    res.json({
      success: true,
      message: 'Payment slip uploaded successfully',
      order
    });
  } catch (error) {
    logger.error('Error uploading payment slip', { error });
    res.status(500).json({
      success: false,
      message: 'Failed to upload payment slip'
    });
  }
};

const SLIP_CONTENT_TYPES = { '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

// Download / view a payment slip — only the order owner or an admin.
export const getPaymentSlip = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).select('customer paymentSlip orderNumber');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const ownerId = order.customer?.userId?.toString();
    const isOwner = ownerId && ownerId === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      // Same response as "not found" so order IDs cannot be probed.
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    // basename() prevents path traversal through a tampered fileName.
    const fileName = order.paymentSlip?.fileName ? path.basename(order.paymentSlip.fileName) : null;
    if (!fileName) {
      return res.status(404).json({ success: false, message: 'No payment slip for this order' });
    }

    // New uploads live in the private directory; older ones in the legacy folder.
    const directory = [PAYMENT_SLIP_DIR, LEGACY_PAYMENT_SLIP_DIR].find((dir) =>
      fs.existsSync(path.join(dir, fileName))
    );
    if (!directory) {
      return res.status(404).json({ success: false, message: 'Payment slip file is no longer available' });
    }

    const extension = path.extname(fileName).toLowerCase();
    const contentType = SLIP_CONTENT_TYPES[extension] || 'application/octet-stream';

    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `inline; filename="payment-slip-${order.orderNumber || order._id}${extension}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    res.sendFile(fileName, { root: directory, dotfiles: 'deny' });
  } catch (error) {
    logger.error('Error retrieving payment slip', { error });
    res.status(500).json({ success: false, message: 'Failed to retrieve payment slip' });
  }
};
