import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { extractToken } from "../utils/authTokens.js";
import logger from "../utils/logger.js";

// Resolves the user for a token, or null when the token is invalid, expired or revoked.
const resolveUser = async (token) => {
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }

  if (!decoded?.id) return null;

  const user = await User.findById(decoded.id).select("-password");
  if (!user) return null;

  // Tokens issued before the current tokenVersion (logout, password or role change) are revoked.
  // Tokens created before this field existed carry no `tv` and are treated as version 0.
  if ((decoded.tv || 0) !== (user.tokenVersion || 0)) return null;

  return user;
};

export const protect = async (req, res, next) => {
  try {
    const token = extractToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Not authorized, no token",
      });
    }

    const user = await resolveUser(token);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Not authorized, token failed",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    logger.error("Authentication check failed", { path: req.path, error });
    return res.status(401).json({
      success: false,
      message: "Not authorized, token failed",
    });
  }
};

// Attaches req.user when a valid token is present, but never blocks the request.
// Used by public endpoints that show extra data to admins (e.g. draft blog posts).
export const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);
    if (token) {
      const user = await resolveUser(token);
      if (user) req.user = user;
    }
  } catch (error) {
    logger.warn("Optional authentication failed", { path: req.path, error });
  }
  next();
};

export const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    next();
  } else {
    res.status(403).json({
      success: false,
      message: "Access denied. Admin only.",
    });
  }
};

export const isAdminRequest = (req) => req.user?.role === "admin";
