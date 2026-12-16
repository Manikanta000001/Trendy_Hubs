import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import {
  deleteProductImageController,
  replaceProductImageController,
  uploadProductImagesController,
} from "../controllers/productImage.controller.js";
import {
  uploadProductImages,
  uploadSingleProductImage,
} from "../middleware/uploadImages.js";

const router = Router();

router.use(authenticate);

router.post("/:productId/images", uploadProductImages, uploadProductImagesController);
router.delete("/:productId/images", deleteProductImageController);
router.put("/:productId/images/replace", uploadSingleProductImage, replaceProductImageController);

export default router;
