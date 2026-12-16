import express from "express";
import {
  listCategories, createCategory, updateCategory, deactivateCategory,
  listBrands, createBrand, updateBrand, deactivateBrand
} from "../controllers/catalog.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = express.Router();
const adminOnly = [authenticate, authorize("super_admin", "admin")];

router.get("/categories", listCategories);
router.post("/categories", ...adminOnly, createCategory);
router.put("/categories/:id", ...adminOnly, updateCategory);
router.delete("/categories/:id", ...adminOnly, deactivateCategory);

router.get("/brands", listBrands);
router.post("/brands", ...adminOnly, createBrand);
router.put("/brands/:id", ...adminOnly, updateBrand);
router.delete("/brands/:id", ...adminOnly, deactivateBrand);

export default router;
