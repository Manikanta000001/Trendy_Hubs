import express from "express";
import {
  listProducts, getProductBySlug, createProduct, updateProduct, setProductStatus, deleteProduct
} from "../controllers/product.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

const router = express.Router();

const optionalAuthenticate = (req, res, next) => {
  if (!req.headers.authorization) return next();
  return authenticate(req, res, next);
};

router.get("/", optionalAuthenticate, listProducts);
router.get("/:slug", optionalAuthenticate, getProductBySlug);

router.post("/", authenticate, authorize("super_admin", "admin"), createProduct);
router.put("/:id", authenticate, authorize("super_admin", "admin"), updateProduct);
router.patch("/:id/status", authenticate, authorize("super_admin", "admin"), setProductStatus);
router.delete("/:id", authenticate, authorize("super_admin", "admin"), deleteProduct);

export default router;
