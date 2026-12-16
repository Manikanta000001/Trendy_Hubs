import asyncHandler from "../utils/asyncHandler.js";
import { uploadProductImage } from "../services/cloudinaryImage.service.js";

export const uploadAdminImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: "Choose an image to upload." });
  }

  const image = await uploadProductImage(req.file, "trendy-hubs/site-assets");
  res.status(201).json({ success: true, message: "Image uploaded successfully.", data: image });
});
