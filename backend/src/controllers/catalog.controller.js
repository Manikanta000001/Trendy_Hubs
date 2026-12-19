import mongoose from "mongoose";
import Category from "../models/Category.js";
import Brand from "../models/Brand.js";
import Product from "../models/Product.js";
import asyncHandler from "../utils/asyncHandler.js";
import { slugify } from "../utils/slugify.js";
import { deleteCloudinaryImage } from "../services/cloudinaryImage.service.js";

const validId = id => mongoose.isValidObjectId(id);

const list = Model => asyncHandler(async (req, res) => {
  const filter = req.admin ? {} : { isActive: true };
  const data = await Model.find(filter).sort({ sortOrder: 1, name: 1 });
  res.json({ success: true, data });
});

const create = (Model, label) => asyncHandler(async (req, res) => {
  const name = String(req.body.name || "").trim();
  if (!name) return res.status(400).json({ success: false, message: `${label} name is required.` });

  const data = await Model.create({
    name,
    slug: slugify(req.body.slug || name),
    description: req.body.description || "",
    ...(label === "Category"
      ? { image: req.body.image || {}, sortOrder: Number(req.body.sortOrder) || 0, subcategories: Array.isArray(req.body.subcategories) ? req.body.subcategories : [] }
      : { logo: req.body.logo || {}, origin: String(req.body.origin || "").trim() })
  });

  res.status(201).json({ success: true, message: `${label} created.`, data });
});

const update = (Model, label) => asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, message: `Invalid ${label.toLowerCase()} ID.` });

  const payload = { ...req.body };
  if (payload.name) payload.name = String(payload.name).trim();
  if (payload.slug || payload.name) payload.slug = slugify(payload.slug || payload.name);
  delete payload._id;
  delete payload.__v;

  const data = await Model.findByIdAndUpdate(req.params.id, { $set: payload }, {
    new: true, runValidators: true
  });
  if (!data) return res.status(404).json({ success: false, message: `${label} not found.` });

  res.json({ success: true, message: `${label} updated.`, data });
});

const deactivate = (Model, label, referenceField) => asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, message: `Invalid ${label.toLowerCase()} ID.` });

  const inUse = await Product.exists({
    [referenceField]: req.params.id,
    status: { $ne: "archived" }
  });
  if (inUse) {
    return res.status(409).json({
      success: false,
      message: `Cannot deactivate this ${label.toLowerCase()} while draft or active products reference it.`
    });
  }

  const data = await Model.findByIdAndUpdate(req.params.id, { $set: { isActive: false } }, { new: true });
  if (!data) return res.status(404).json({ success: false, message: `${label} not found.` });

  res.json({ success: true, message: `${label} deactivated.`, data });
});

export const listCategories = list(Category);
export const createCategory = create(Category, "Category");
export const updateCategory = update(Category, "Category");
export const deactivateCategory = deactivate(Category, "Category", "category");

export const listBrands = list(Brand);
export const createBrand = create(Brand, "Brand");
export const updateBrand = update(Brand, "Brand");
export const deleteBrand = asyncHandler(async (req, res) => {
  if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid brand ID." });

  const brand = await Brand.findById(req.params.id);
  if (!brand) return res.status(404).json({ success: false, message: "Brand not found." });

  await Product.updateMany({ brand: brand._id }, { $set: { brand: null } });
  await brand.deleteOne();
  if (brand.logo?.publicId) {
    await deleteCloudinaryImage(brand.logo.publicId).catch(() => null);
  }

  res.json({ success: true, message: "Brand deleted." });
});
