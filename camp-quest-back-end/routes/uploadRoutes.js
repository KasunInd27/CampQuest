import express from "express";
import multer from "multer";
import { uploadImage } from "../controllers/uploadController.js";
import { protect, adminOnly } from "../middleware/auth-middleware.js";

const router = express.Router();

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) cb(null, true);
    else cb(Object.assign(new Error("Only JPEG, PNG, WEBP or GIF images are allowed"), { statusCode: 400 }));
  },
});

// Real image signature check — the browser-supplied MIME type can be forged.
export const isImageBuffer = (buffer) => {
  if (!buffer || buffer.length < 12) return false;
  const jpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const png = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const gif = buffer.subarray(0, 6).toString("latin1") === "GIF87a" || buffer.subarray(0, 6).toString("latin1") === "GIF89a";
  const webp = buffer.subarray(0, 4).toString("latin1") === "RIFF" && buffer.subarray(8, 12).toString("latin1") === "WEBP";
  return jpeg || png || gif || webp;
};

const parseImage = (req, res, next) => {
  upload.single("image")(req, res, (err) => {
    if (err) {
      const tooLarge = err.code === "LIMIT_FILE_SIZE";
      return res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge ? "Image is too large. Maximum size is 5MB." : err.message,
      });
    }
    if (req.file && !isImageBuffer(req.file.buffer)) {
      return res.status(400).json({ success: false, message: "File content is not a supported image" });
    }
    next();
  });
};

// Admin-only: product, package and blog images
router.post("/image", protect, adminOnly, parseImage, uploadImage);

export default router;
