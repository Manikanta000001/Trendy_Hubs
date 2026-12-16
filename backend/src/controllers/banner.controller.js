import mongoose from "mongoose";
import Banner from "../models/Banner.js";
import asyncHandler from "../utils/asyncHandler.js";

const allowedPositions = ["hero", "secondary", "promotional"];

const validatePayload = (body, partial = false) => {
  const errors = [];
  if (!partial || body.title !== undefined) {
    if (typeof body.title !== "string" || !body.title.trim()) errors.push("title is required.");
  }
  if (!partial || body.image !== undefined) {
    if (!body.image || typeof body.image.url !== "string" || !body.image.url.trim()) {
      errors.push("image.url is required.");
    }
  }
  if (body.position !== undefined && !allowedPositions.includes(body.position)) {
    errors.push("position must be hero, secondary, or promotional.");
  }
  if (body.sortOrder !== undefined && (!Number.isInteger(Number(body.sortOrder)) || Number(body.sortOrder) < 0)) {
    errors.push("sortOrder must be a non-negative integer.");
  }
  if (body.startsAt && body.endsAt && new Date(body.endsAt) <= new Date(body.startsAt)) {
    errors.push("endsAt must be later than startsAt.");
  }
  return errors;
};

export const getPublicBanners = asyncHandler(async (req, res) => {
  const now = new Date();
  const banners = await Banner.find({
    isActive: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
    ],
  })
    .sort({ position: 1, sortOrder: 1, createdAt: -1 })
    .lean();

  res.status(200).json({ success: true, data: banners });
});

export const getAdminBanners = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = {};

  if (req.query.position && allowedPositions.includes(req.query.position)) {
    filter.position = req.query.position;
  }
  if (req.query.isActive === "true") filter.isActive = true;
  if (req.query.isActive === "false") filter.isActive = false;

  const [data, total] = await Promise.all([
    Banner.find(filter).sort({ position: 1, sortOrder: 1, createdAt: -1 })
      .skip((page - 1) * limit).limit(limit).lean(),
    Banner.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

export const createBanner = asyncHandler(async (req, res) => {
  const errors = validatePayload(req.body);
  if (errors.length) return res.status(400).json({ success: false, message: "Validation failed.", errors });

  const banner = await Banner.create({
    title: req.body.title.trim(),
    subtitle: req.body.subtitle || "",
    image: req.body.image,
    mobileImage: req.body.mobileImage || {},
    ctaText: req.body.ctaText || "",
    ctaLink: req.body.ctaLink || "",
    position: req.body.position || "hero",
    sortOrder: Number(req.body.sortOrder || 0),
    isActive: req.body.isActive ?? true,
    startsAt: req.body.startsAt || null,
    endsAt: req.body.endsAt || null,
  });

  res.status(201).json({ success: true, message: "Banner created successfully.", data: banner });
});

export const updateBanner = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid banner ID." });
  }

  const errors = validatePayload(req.body, true);
  if (errors.length) return res.status(400).json({ success: false, message: "Validation failed.", errors });

  const allowedFields = [
    "title", "subtitle", "image", "mobileImage", "ctaText", "ctaLink",
    "position", "sortOrder", "isActive", "startsAt", "endsAt",
  ];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }
  if (updates.sortOrder !== undefined) updates.sortOrder = Number(updates.sortOrder);

  const banner = await Banner.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  });

  if (!banner) return res.status(404).json({ success: false, message: "Banner not found." });

  res.status(200).json({ success: true, message: "Banner updated successfully.", data: banner });
});

export const deleteBanner = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid banner ID." });
  }

  const banner = await Banner.findByIdAndDelete(req.params.id);
  if (!banner) return res.status(404).json({ success: false, message: "Banner not found." });

  res.status(200).json({ success: true, message: "Banner deleted successfully." });
});

export const toggleBannerStatus = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid banner ID." });
  }

  const banner = await Banner.findById(req.params.id);
  if (!banner) return res.status(404).json({ success: false, message: "Banner not found." });

  banner.isActive = !banner.isActive;
  await banner.save();

  res.status(200).json({
    success: true,
    message: `Banner ${banner.isActive ? "activated" : "deactivated"} successfully.`,
    data: banner,
  });
});
