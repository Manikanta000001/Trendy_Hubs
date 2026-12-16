
import express from "express";

import {
  login,
  refresh,
  logout,
  getMe
} from "../controllers/auth.controller.js";

import { authenticate } from "../middleware/authenticate.js";
import { authLimiter } from "../middleware/rateLimiters.js";


const router = express.Router();

router.post("/login", authLimiter, login);
router.post("/refresh", authLimiter, refresh);

router.post("/logout", logout);
router.get("/me", authenticate, getMe);

export default router;
