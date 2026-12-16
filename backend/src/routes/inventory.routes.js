import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import {
  adjustInventory,
  getInventoryLogs,
  getInventorySummary,
  getLowStockVariants,
} from "../controllers/inventory.controller.js";

const router = Router();

// All inventory operations are admin-only.
router.use(authenticate);

router.get("/summary", getInventorySummary);
router.get("/low-stock", getLowStockVariants);
router.get("/logs", getInventoryLogs);
router.post("/adjust", adjustInventory);

export default router;
