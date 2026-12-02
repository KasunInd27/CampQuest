import express from "express";
import { googleLogin } from "../controllers/googleLoginController.js";
import { loginLimiter } from "../middleware/rateLimiters.js";

const router = express.Router();

router.post("/", loginLimiter, googleLogin);

export default router;
