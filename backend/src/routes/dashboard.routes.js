import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import {
  getCatalogAnalytics,
  getDashboardOverview,
} from "../controllers/dashboard.controller.js";

const router = Router();

router.use(authenticate);
router.get("/overview", getDashboardOverview);
router.get("/catalog-analytics", getCatalogAnalytics);

export default router;
