import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import {
  createBanner,
  deleteBanner,
  getAdminBanners,
  getPublicBanners,
  toggleBannerStatus,
  updateBanner,
} from "../controllers/banner.controller.js";

const router = Router();

// Public storefront endpoint
router.get("/", getPublicBanners);

// Admin endpoints
router.get("/admin", authenticate, getAdminBanners);
router.post("/", authenticate, createBanner);
router.put("/:id", authenticate, updateBanner);
router.patch("/:id/toggle-status", authenticate, toggleBannerStatus);
router.delete("/:id", authenticate, deleteBanner);

export default router;
