import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import Admin from "../models/Admin.js";
import StoreSetting from "../models/StoreSetting.js";
import { deleteCloudinaryImage } from "../services/cloudinaryImage.service.js";
import asyncHandler from "../utils/asyncHandler.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const getAdminProfile = asyncHandler(async (req, res) => {
  const adminId = req.admin?._id || req.user?._id || req.admin?.id || req.user?.id;
  if (!adminId || !mongoose.isValidObjectId(adminId)) {
    return res.status(401).json({ success: false, message: "Authenticated admin ID not found." });
  }

  const admin = await Admin.findById(adminId).select("username role isActive profileImage lastLogin createdAt updatedAt").lean();
  if (!admin) return res.status(404).json({ success: false, message: "Admin not found." });

  res.status(200).json({ success: true, data: admin });
});

export const updateAdminProfile = asyncHandler(async (req, res) => {
  const adminId = req.admin?._id || req.user?._id || req.admin?.id || req.user?.id;
  if (!adminId || !mongoose.isValidObjectId(adminId)) {
    return res.status(401).json({ success: false, message: "Authenticated admin ID not found." });
  }

  const updates = {};
  if (req.body.username !== undefined) {
    if (typeof req.body.username !== "string" || req.body.username.trim().length < 3 || req.body.username.trim().length > 40) {
      return res.status(400).json({ success: false, message: "username must be 3–40 characters." });
    }
    updates.username = req.body.username.trim();
  }

  let nextProfileImage;
  if (req.body.profileImage !== undefined) {
    const image = req.body.profileImage;
    if (!image || typeof image !== "object" || Array.isArray(image)) {
      return res.status(400).json({ success: false, message: "profileImage must be an image object." });
    }
    const url = typeof image.url === "string" ? image.url.trim() : "";
    if (url) {
      try {
        const parsedUrl = new URL(url);
        if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error("Invalid protocol");
      } catch {
        return res.status(400).json({ success: false, message: "profileImage.url must be a valid HTTP or HTTPS URL." });
      }
    }
    if (image.publicId !== undefined && (typeof image.publicId !== "string" || image.publicId.length > 255)) {
      return res.status(400).json({ success: false, message: "profileImage.publicId must be at most 255 characters." });
    }
    if (image.alt !== undefined && (typeof image.alt !== "string" || image.alt.length > 200)) {
      return res.status(400).json({ success: false, message: "profileImage.alt must be at most 200 characters." });
    }
    nextProfileImage = {
      url,
      publicId: url ? String(image.publicId || "").trim() : "",
      alt: url ? String(image.alt || "").trim() : "",
    };
    updates.profileImage = nextProfileImage;
  }

  if (!Object.keys(updates).length) {
    return res.status(400).json({ success: false, message: "Provide a username or profile image to update." });
  }

  try {
    const previousAdmin = nextProfileImage ? await Admin.findById(adminId).select("profileImage").lean() : null;
    const admin = await Admin.findByIdAndUpdate(adminId, updates, {
      new: true,
      runValidators: true,
    }).select("username role isActive profileImage lastLogin createdAt updatedAt");

    if (!admin) return res.status(404).json({ success: false, message: "Admin not found." });
    const previousPublicId = previousAdmin?.profileImage?.publicId;
    if (previousPublicId && previousPublicId !== admin.profileImage?.publicId) {
      try { await deleteCloudinaryImage(previousPublicId); } catch { /* Profile update remains saved if old image cleanup fails. */ }
    }
    res.status(200).json({ success: true, message: "Profile updated successfully.", data: admin });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "That username is already in use." });
    }
    throw error;
  }
});

export const changeAdminPassword = asyncHandler(async (req, res) => {
  const adminId = req.admin?._id || req.user?._id || req.admin?.id || req.user?.id;
  const { currentPassword, newPassword } = req.body;

  if (!adminId || !mongoose.isValidObjectId(adminId)) {
    return res.status(401).json({ success: false, message: "Authenticated admin ID not found." });
  }
  if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
    return res.status(400).json({ success: false, message: "currentPassword and newPassword are required." });
  }
  if (!currentPassword || newPassword.length < 8 || newPassword.length > 72) {
    return res.status(400).json({ success: false, message: "newPassword must be 8–72 characters." });
  }

  const admin = await Admin.findById(adminId).select("+password +refreshTokenHash");
  if (!admin) return res.status(404).json({ success: false, message: "Admin not found." });

  const matches = await bcrypt.compare(currentPassword, admin.password);
  if (!matches) return res.status(400).json({ success: false, message: "Current password is incorrect." });

  admin.password = await bcrypt.hash(newPassword, 12);
  admin.refreshTokenHash = null;
  await admin.save();

  res.status(200).json({
    success: true,
    message: "Password changed successfully. Please sign in again.",
  });
});

export const getStoreSettings = asyncHandler(async (req, res) => {
  let settings = await StoreSetting.findOne({ key: "main" }).lean();
  if (!settings) {
    settings = await StoreSetting.create({ key: "main" });
    settings = settings.toObject();
  }

  res.status(200).json({ success: true, data: settings });
});

export const updateStoreSettings = asyncHandler(async (req, res) => {
  const allowed = [
    "storeName",
    "supportEmail",
    "supportPhone",
    "address", "logoText", "whatsappNumber", "whatsappAutoConfirm", "whatsappGreeting",
    "currencySymbol", "taxRate", "taxInclusive", "freeShippingThreshold", "flatShippingRate",
    "codEnabled", "allowCancellationWindowHours",
    "currency",
    "lowStockDefaultThreshold",
    "maintenanceMode",
  ];
  const updates = {};

  for (const field of allowed) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }

  if (!Object.keys(updates).length) {
    return res.status(400).json({ success: false, message: "No supported settings were provided." });
  }

  if (updates.storeName !== undefined &&
      (typeof updates.storeName !== "string" || !updates.storeName.trim() || updates.storeName.length > 120)) {
    return res.status(400).json({ success: false, message: "storeName is required and must be at most 120 characters." });
  }

  if (updates.supportEmail && !emailPattern.test(updates.supportEmail)) {
    return res.status(400).json({ success: false, message: "supportEmail must be a valid email address." });
  }

  if (updates.currency !== undefined && updates.currency !== "INR") {
    return res.status(400).json({ success: false, message: "Only INR is currently supported." });
  }

  if (updates.lowStockDefaultThreshold !== undefined) {
    const threshold = Number(updates.lowStockDefaultThreshold);
    if (!Number.isInteger(threshold) || threshold < 0 || threshold > 1000000) {
      return res.status(400).json({ success: false, message: "lowStockDefaultThreshold must be a non-negative integer." });
    }
    updates.lowStockDefaultThreshold = threshold;
  }

  if (updates.maintenanceMode !== undefined && typeof updates.maintenanceMode !== "boolean") {
    return res.status(400).json({ success: false, message: "maintenanceMode must be a boolean." });
  }

  for (const field of ["whatsappAutoConfirm", "taxInclusive", "codEnabled"]) {
    if (updates[field] !== undefined && typeof updates[field] !== "boolean") {
      return res.status(400).json({ success: false, message: `${field} must be a boolean.` });
    }
  }
  for (const field of ["taxRate", "freeShippingThreshold", "flatShippingRate", "allowCancellationWindowHours"]) {
    if (updates[field] !== undefined) {
      const number = Number(updates[field]);
      if (!Number.isFinite(number) || number < 0 || (field === "taxRate" && number > 100)) {
        return res.status(400).json({ success: false, message: `${field} must be a valid non-negative number.` });
      }
      updates[field] = number;
    }
  }

  if (updates.storeName !== undefined) updates.storeName = updates.storeName.trim();
  if (updates.supportEmail !== undefined) updates.supportEmail = updates.supportEmail.trim().toLowerCase();
  if (updates.supportPhone !== undefined) updates.supportPhone = String(updates.supportPhone).trim();
  for (const field of ["address", "logoText", "whatsappNumber", "whatsappGreeting", "currencySymbol"]) {
    if (updates[field] !== undefined) updates[field] = String(updates[field]).trim();
  }

  const settings = await StoreSetting.findOneAndUpdate(
    { key: "main" },
    { $set: updates, $setOnInsert: { key: "main" } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );

  res.status(200).json({ success: true, message: "Store settings updated successfully.", data: settings });
});
