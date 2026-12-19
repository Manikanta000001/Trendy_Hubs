import mongoose from "mongoose";
import Product from "../models/Product.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  deleteCloudinaryImage,
  uploadProductImage,
} from "../services/cloudinaryImage.service.js";

const findImageIndex = (images, publicId) =>
  images.findIndex((image) => image.publicId === publicId);

const validateProductId = (productId) => mongoose.isValidObjectId(productId);

export const uploadProductImagesController = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  if (!validateProductId(productId)) {
    return res.status(400).json({ success: false, message: "Invalid product ID." });
  }

  if (!req.files?.length) {
    return res.status(400).json({
      success: false,
      message: 'Choose at least one image using the form-data field "images".',
    });
  }

  const product = await Product.findById(productId);
  if (!product) {
    return res.status(404).json({ success: false, message: "Product not found." });
  }

  const currentImages = product.images || [];
  if (currentImages.length + req.files.length > 8) {
    return res.status(400).json({
      success: false,
      message: `A product can have at most 8 images. Current count: ${currentImages.length}.`,
    });
  }

  const uploaded = [];
  let imageColors = [];
  try {
    imageColors = req.body?.imageColors ? JSON.parse(req.body.imageColors) : [];
    if (!Array.isArray(imageColors) || imageColors.some((color) => typeof color !== "string")) throw new Error();
  } catch {
    return res.status(400).json({ success: false, message: "imageColors must be a JSON array of color names." });
  }
  if (imageColors.length && imageColors.length !== req.files.length) {
    return res.status(400).json({ success: false, message: "Provide one image color entry for each uploaded image." });
  }

  try {
    const results = await Promise.allSettled(req.files.map((file) => uploadProductImage(file)));
    uploaded.push(...results.flatMap((result, index) => result.status === "fulfilled"
      ? [{ ...result.value, color: imageColors[index]?.trim() || "" }]
      : []));
    const failedUpload = results.find((result) => result.status === "rejected");
    if (failedUpload) throw failedUpload.reason;

    product.images.push(...uploaded);
    await product.save();
  } catch (error) {
    await Promise.allSettled(uploaded.map((image) => deleteCloudinaryImage(image.publicId)));
    throw error;
  }

  return res.status(201).json({
    success: true,
    message: `${uploaded.length} product image(s) uploaded successfully.`,
    data: {
      productId: product._id,
      images: product.images,
    },
  });
});

export const deleteProductImageController = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { publicId } = req.body;

  if (!validateProductId(productId)) {
    return res.status(400).json({ success: false, message: "Invalid product ID." });
  }

  if (typeof publicId !== "string" || !publicId.trim()) {
    return res.status(400).json({ success: false, message: "publicId is required." });
  }

  const product = await Product.findById(productId);
  if (!product) {
    return res.status(404).json({ success: false, message: "Product not found." });
  }

  const imageIndex = findImageIndex(product.images || [], publicId);
  if (imageIndex === -1) {
    return res.status(404).json({ success: false, message: "Image not found on this product." });
  }

  product.images.splice(imageIndex, 1);
  await product.save();

  let cloudinaryResult;
  try {
    cloudinaryResult = await deleteCloudinaryImage(publicId);
  } catch (error) {
    return res.status(200).json({
      success: true,
      message: "Image removed from the product, but Cloudinary deletion failed. Please retry cleanup.",
      cloudinaryDeleted: false,
      error: error.message,
    });
  }

  return res.status(200).json({
    success: true,
    message: "Product image deleted successfully.",
    cloudinaryDeleted: cloudinaryResult?.result === "ok",
    data: { productId: product._id, remainingImages: product.images },
  });
});

export const replaceProductImageController = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { oldPublicId } = req.body;

  if (!validateProductId(productId)) {
    return res.status(400).json({ success: false, message: "Invalid product ID." });
  }

  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'Choose a replacement image using the form-data field "image".',
    });
  }

  if (typeof oldPublicId !== "string" || !oldPublicId.trim()) {
    return res.status(400).json({ success: false, message: "oldPublicId is required." });
  }

  const product = await Product.findById(productId);
  if (!product) {
    return res.status(404).json({ success: false, message: "Product not found." });
  }

  const imageIndex = findImageIndex(product.images || [], oldPublicId);
  if (imageIndex === -1) {
    return res.status(404).json({ success: false, message: "Existing image not found on this product." });
  }

  const replacement = await uploadProductImage(req.file);
  const previousImage = product.images[imageIndex];

  try {
    product.images[imageIndex] = {
      ...(product.images[imageIndex].toObject?.() || {}),
      url: replacement.url,
      publicId: replacement.publicId,
      alt: replacement.alt,
    };
    await product.save();
  } catch (error) {
    await deleteCloudinaryImage(replacement.publicId).catch(() => null);
    throw error;
  }

  let oldImageDeleted = false;
  try {
    const deletion = await deleteCloudinaryImage(oldPublicId);
    oldImageDeleted = deletion?.result === "ok";
  } catch {
    oldImageDeleted = false;
  }

  return res.status(200).json({
    success: true,
    message: "Product image replaced successfully.",
    oldImageDeleted,
    data: {
      productId: product._id,
      replaced: {
        oldPublicId,
        newImage: product.images[imageIndex],
      },
    },
  });
});
