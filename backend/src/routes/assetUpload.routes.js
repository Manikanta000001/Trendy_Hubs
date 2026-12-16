import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import { uploadSingleProductImage } from "../middleware/uploadImages.js";
import { uploadAdminImage } from "../controllers/assetUpload.controller.js";

const router = Router();

router.post("/image", authenticate, authorize("super_admin", "admin"), uploadSingleProductImage, uploadAdminImage);

export default router;
