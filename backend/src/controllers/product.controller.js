import mongoose from "mongoose";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Brand from "../models/Brand.js";
import asyncHandler from "../utils/asyncHandler.js";
import { slugify } from "../utils/slugify.js";
import { assertUniqueVariantSkus } from "../utils/skuValidation.js";
import { deleteCloudinaryImage } from "../services/cloudinaryImage.service.js";

const validId = id => mongoose.isValidObjectId(id);

const validateReferences = async (categoryId, brandId) => {
  if (!validId(categoryId)) {
    const error = new Error("A valid category is required.");
    error.statusCode = 400;
    throw error;
  }

  const category = await Category.findOne({ _id: categoryId, isActive: true });
  if (!category) {
    const error = new Error("Category not found or inactive.");
    error.statusCode = 400;
    throw error;
  }

  if (brandId) {
    if (!validId(brandId) || !(await Brand.findOne({ _id: brandId, isActive: true }))) {
      const error = new Error("Brand not found or inactive.");
      error.statusCode = 400;
      throw error;
    }
  }
};

const normalizeProductPayload = body => {
  const variants = Array.isArray(body.variants) ? body.variants.map(v => ({
    sku: String(v.sku || "").trim().toUpperCase(),
    size: String(v.size || "").trim(),
    color: String(v.color || "Default").trim() || "Default",
    stock: Number(v.stock),
    lowStockThreshold: v.lowStockThreshold === undefined ? 5 : Number(v.lowStockThreshold)
  })) : [];

  if (!variants.length) {
    const error = new Error("Add at least one size-colour variant.");
    error.statusCode = 400;
    throw error;
  }

  if (variants.some(v => !v.size || !Number.isInteger(v.stock) || v.stock < 0 ||
      !Number.isInteger(v.lowStockThreshold) || v.lowStockThreshold < 0)) {
    const error = new Error("Each variant needs size, colour, non-negative integer stock and low-stock threshold.");
    error.statusCode = 400;
    throw error;
  }

  const price = Number(body.price);
  const compareAtPrice = body.compareAtPrice === "" || body.compareAtPrice == null
    ? null : Number(body.compareAtPrice);

  if (!Number.isFinite(price) || price < 0 ||
      (compareAtPrice !== null && (!Number.isFinite(compareAtPrice) || compareAtPrice < 0))) {
    const error = new Error("Price and compare-at price must be valid non-negative numbers.");
    error.statusCode = 400;
    throw error;
  }

  const status = body.status || "draft";
  if (!["draft", "active", "archived"].includes(status)) {
    const error = new Error("Status must be draft, active or archived.");
    error.statusCode = 400;
    throw error;
  }

  const gender = body.gender || "Unisex";
  if (!["Men", "Women", "Unisex"].includes(gender)) {
    const error = new Error("Gender must be Men, Women or Unisex.");
    error.statusCode = 400;
    throw error;
  }

  return {
    name: String(body.name || "").trim(),
    slug: slugify(body.slug || body.name),
    description: body.description || "",
    price,
    compareAtPrice,
    category: body.category,
    brand: body.brand || null,
    gender,
    images: Array.isArray(body.images) ? body.images : [],
    variants,
    status,
    featured: body.featured === true || body.featured === "true",
    tags: Array.isArray(body.tags) ? body.tags.map(String) : []
  };
};

const populateProduct = query => query
  .populate("category", "name slug")
  .populate("brand", "name slug");

export const listProducts = asyncHandler(async (req, res) => {
  const isAdmin = Boolean(req.admin);
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const filter = {};

  if (!isAdmin) filter.status = "active";
  else if (req.query.status) filter.status = req.query.status;

  if (req.query.category) {
    if (!validId(req.query.category)) return res.status(400).json({ success: false, message: "Invalid category ID." });
    filter.category = req.query.category;
  }
  if (req.query.brand) {
    if (!validId(req.query.brand)) return res.status(400).json({ success: false, message: "Invalid brand ID." });
    filter.brand = req.query.brand;
  }
  if (req.query.featured === "true") filter.featured = true;
  if (req.query.featured === "false") filter.featured = false;

  if (req.query.minPrice !== undefined || req.query.maxPrice !== undefined) {
    filter.price = {};
    if (req.query.minPrice !== undefined) filter.price.$gte = Number(req.query.minPrice);
    if (req.query.maxPrice !== undefined) filter.price.$lte = Number(req.query.maxPrice);
    if (Object.values(filter.price).some(value => !Number.isFinite(value) || value < 0)) {
      return res.status(400).json({ success: false, message: "Price filters must be valid non-negative numbers." });
    }
  }

  if (req.query.search?.trim()) filter.$text = { $search: req.query.search.trim().slice(0, 80) };

  const sortOptions = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    price_asc: { price: 1 },
    price_desc: { price: -1 },
    name_asc: { name: 1 },
    name_desc: { name: -1 }
  };
  const sort = sortOptions[req.query.sort] || { createdAt: -1 };

  const [products, total] = await Promise.all([
    populateProduct(Product.find(filter).sort(sort).skip((page - 1) * limit).limit(limit)),
    Product.countDocuments(filter)
  ]);

  res.json({
    success: true,
    data: products,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  });
});

export const getProductBySlug = asyncHandler(async (req, res) => {
  const filter = { slug: req.params.slug };
  if (!req.admin) filter.status = "active";
  const product = await populateProduct(Product.findOne(filter));
  if (!product) return res.status(404).json({ success: false, message: "Product not found." });
  res.json({ success: true, data: product });
});

export const createProduct = asyncHandler(async (req, res) => {
  const payload = normalizeProductPayload(req.body);
  if (!payload.name || !payload.slug) {
    return res.status(400).json({ success: false, message: "Product name is required." });
  }

  await validateReferences(payload.category, payload.brand);
  await assertUniqueVariantSkus(payload.variants);

  const product = await Product.create({
    ...payload,
    createdBy: req.admin.id,
    updatedBy: req.admin.id
  });

  const result = await populateProduct(Product.findById(product._id));
  res.status(201).json({ success: true, message: "Product created.", data: result });
});

export const updateProduct = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid product ID." });

  const existing = await Product.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: "Product not found." });

  const payload = normalizeProductPayload(req.body);
  if (!payload.name || !payload.slug) {
    return res.status(400).json({ success: false, message: "Product name is required." });
  }

  await validateReferences(payload.category, payload.brand);
  await assertUniqueVariantSkus(payload.variants, existing._id);

  Object.assign(existing, payload, { updatedBy: req.admin.id });
  await existing.save();

  const result = await populateProduct(Product.findById(existing._id));
  res.json({ success: true, message: "Product updated.", data: result });
});

export const setProductStatus = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid product ID." });
  const status = req.body.status;
  if (!["draft", "active", "archived"].includes(status)) {
    return res.status(400).json({ success: false, message: "Status must be draft, active or archived." });
  }

  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { $set: { status, updatedBy: req.admin.id } },
    { new: true, runValidators: true }
  );
  if (!product) return res.status(404).json({ success: false, message: "Product not found." });

  const result = await populateProduct(Product.findById(product._id));
  res.json({ success: true, message: `Product ${status === "active" ? "unarchived" : status}.`, data: result });
});

export const deleteProduct = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid product ID." });
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ success: false, message: "Product not found." });
  await Product.deleteOne({ _id: product._id });
  const cleanup = await Promise.allSettled((product.images || []).filter(image => image.publicId).map(image => deleteCloudinaryImage(image.publicId)));
  res.json({ success: true, message: "Product deleted.", data: { id: product._id }, cloudinaryCleanupFailed: cleanup.some(result => result.status === "rejected") });
});
