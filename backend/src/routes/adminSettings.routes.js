import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import {
  changeAdminPassword,
  getAdminProfile,
  getStoreSettings,
  updateAdminProfile,
  updateStoreSettings,
} from "../controllers/adminSettings.controller.js";

const router = Router();

router.use(authenticate);

router.get("/profile", getAdminProfile);
router.patch("/profile", updateAdminProfile);
router.patch("/change-password", changeAdminPassword);
router.get("/store", getStoreSettings);
router.patch("/store", updateStoreSettings);

export default router;
