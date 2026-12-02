// models/User.js
import crypto from "crypto";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
export const OTP_REQUEST_WINDOW_MS = 60 * 60 * 1000;
export const OTP_MAX_REQUESTS_PER_WINDOW = 5;

// Fields that must never leave the server, even if a query selects them explicitly.
const PRIVATE_FIELDS = [
  "password",
  "resetPasswordOTP",
  "resetPasswordOTPExpires",
  "resetPasswordOTPAttempts",
  "resetPasswordRequestCount",
  "resetPasswordRequestWindowStart",
  "resetPasswordToken",
  "resetPasswordTokenExpires",
  "tokenVersion",
];

// Keyed hash so a database leak does not reveal OTPs/tokens (a bare SHA-256 of a
// 6-digit code could be brute-forced offline).
const digest = (value) =>
  crypto
    .createHmac("sha256", process.env.OTP_HASH_SECRET || process.env.JWT_SECRET || "")
    .update(String(value))
    .digest("hex");

const safeEqualHex = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      index: true, // ✅ improvement: faster queries
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      minlength: 6,
      select: false,
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    authProvider: {
      type: String,
      enum: ["local", "google"],
      default: "local",
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    avatar: {
      type: String,
      default: "",
    },
    phone: {
      type: String,
      default: "",
    },
    address: {
      type: String,
      default: "",
    },
    bio: {
      type: String,
      default: "",
    },
    // Password-reset state. Never selected by default and stripped from JSON output.
    // The OTP and reset token are stored only as HMAC-SHA256 digests.
    resetPasswordOTP: {
      type: String,
      default: null,
      select: false,
    },
    resetPasswordOTPExpires: {
      type: Date,
      default: null,
      select: false,
    },
    resetPasswordOTPAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    resetPasswordRequestCount: {
      type: Number,
      default: 0,
      select: false,
    },
    resetPasswordRequestWindowStart: {
      type: Date,
      default: null,
      select: false,
    },
    resetPasswordToken: {
      type: String,
      default: null,
      select: false,
    },
    resetPasswordTokenExpires: {
      type: Date,
      default: null,
      select: false,
    },
    // Incremented to revoke every JWT issued before (logout, password or role change).
    tokenVersion: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Select string for password-reset flows, which need the hidden fields.
export const RESET_FIELDS =
  "+resetPasswordOTP +resetPasswordOTPExpires +resetPasswordOTPAttempts " +
  "+resetPasswordRequestCount +resetPasswordRequestWindowStart +resetPasswordToken +resetPasswordTokenExpires";

// Hash password before saving
userSchema.pre("save", async function (next) {
  if (!this.password || !this.isModified("password")) return next();

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function (password) {
  if (!this.password) return false;
  return await bcrypt.compare(password, this.password);
};

// Records an OTP request and reports whether this account is still within its
// hourly request budget (prevents unlimited fresh OTPs = unlimited guesses).
userSchema.methods.registerResetRequest = function () {
  const now = Date.now();
  const windowStart = this.resetPasswordRequestWindowStart?.getTime() || 0;
  if (now - windowStart > OTP_REQUEST_WINDOW_MS) {
    this.resetPasswordRequestWindowStart = new Date(now);
    this.resetPasswordRequestCount = 0;
  }
  if (this.resetPasswordRequestCount >= OTP_MAX_REQUESTS_PER_WINDOW) {
    return false;
  }
  this.resetPasswordRequestCount += 1;
  return true;
};

// Generate OTP method — returns the plaintext code for emailing; only its digest is stored.
userSchema.methods.generateResetOTP = function () {
  // Google users shouldn't use OTP password reset
  if (this.authProvider === "google") {
    throw new Error("Google account users cannot reset password with OTP. Use Google login.");
  }

  const otp = crypto.randomInt(0, 1000000).toString().padStart(6, "0");
  this.resetPasswordOTP = digest(otp);
  this.resetPasswordOTPExpires = new Date(Date.now() + OTP_TTL_MS);
  this.resetPasswordOTPAttempts = 0;
  this.resetPasswordToken = null;
  this.resetPasswordTokenExpires = null;
  return otp;
};

// Verify OTP method. Returns "valid", "invalid", "expired" or "locked".
// Failed attempts are counted; the caller must save the document afterwards.
userSchema.methods.verifyResetOTP = function (otp) {
  if (!this.resetPasswordOTP || !this.resetPasswordOTPExpires) return "invalid";

  if (this.resetPasswordOTPExpires.getTime() <= Date.now()) {
    this.clearResetOTP();
    return "expired";
  }

  if ((this.resetPasswordOTPAttempts || 0) >= OTP_MAX_ATTEMPTS) {
    this.clearResetOTP();
    return "locked";
  }

  if (typeof otp === "string" && /^\d{6}$/.test(otp) && safeEqualHex(digest(otp), this.resetPasswordOTP)) {
    return "valid";
  }

  this.resetPasswordOTPAttempts = (this.resetPasswordOTPAttempts || 0) + 1;
  if (this.resetPasswordOTPAttempts >= OTP_MAX_ATTEMPTS) {
    this.clearResetOTP();
    return "locked";
  }
  return "invalid";
};

// After a successful OTP check the OTP is consumed and replaced by a single-use,
// short-lived reset token that the client presents to set the new password.
userSchema.methods.issueResetToken = function () {
  const token = crypto.randomBytes(32).toString("hex");
  this.clearResetOTP();
  this.resetPasswordToken = digest(token);
  this.resetPasswordTokenExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
  return token;
};

userSchema.methods.verifyResetToken = function (token) {
  if (!this.resetPasswordToken || !this.resetPasswordTokenExpires) return false;
  if (this.resetPasswordTokenExpires.getTime() <= Date.now()) return false;
  return typeof token === "string" && /^[a-f0-9]{64}$/.test(token) && safeEqualHex(digest(token), this.resetPasswordToken);
};

// Clear OTP method
userSchema.methods.clearResetOTP = function () {
  this.resetPasswordOTP = null;
  this.resetPasswordOTPExpires = null;
  this.resetPasswordOTPAttempts = 0;
};

userSchema.methods.clearPasswordReset = function () {
  this.clearResetOTP();
  this.resetPasswordToken = null;
  this.resetPasswordTokenExpires = null;
};

// Revokes all existing sessions for this user.
userSchema.methods.revokeSessions = function () {
  this.tokenVersion = (this.tokenVersion || 0) + 1;
};

const stripPrivate = (doc, ret) => {
  for (const field of PRIVATE_FIELDS) delete ret[field];
  return ret;
};
userSchema.set("toJSON", { transform: stripPrivate });
userSchema.set("toObject", { transform: stripPrivate });

const User = mongoose.model("User", userSchema);
export default User;
