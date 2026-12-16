import mongoose from "mongoose";
import Product from "../models/Product.js";
import InventoryLog from "../models/InventoryLog.js";
import asyncHandler from "../utils/asyncHandler.js";

const allowedReasons = new Set([
  "restock",
  "damaged",
  "correction",
  "return",
  "initial_stock",
  "other",
]);

const toPositiveInteger = (value) =>
  Number.isSafeInteger(Number(value)) && Number(value) > 0;

const getVariant = (product, variantId) =>
  product.variants.id(variantId);

export const adjustInventory = asyncHandler(async (req, res) => {
  const { productId, variantId, action, quantity, reason, note = "" } = req.body;

  if (!mongoose.isValidObjectId(productId) || !mongoose.isValidObjectId(variantId)) {
    return res.status(400).json({ success: false, message: "Valid productId and variantId are required." });
  }

  if (!["increase", "decrease", "set"].includes(action)) {
    return res.status(400).json({ success: false, message: "action must be increase, decrease, or set." });
  }

  const validQuantity =
    action === "set"
      ? Number.isSafeInteger(Number(quantity)) && Number(quantity) >= 0
      : toPositiveInteger(quantity);

  if (!validQuantity) {
    return res.status(400).json({
      success: false,
      message: action === "set" ? "quantity must be a non-negative integer." : "quantity must be a positive integer.",
    });
  }

  if (!allowedReasons.has(reason)) {
    return res.status(400).json({ success: false, message: "A valid inventory reason is required." });
  }

  if (typeof note !== "string" || note.length > 500) {
    return res.status(400).json({ success: false, message: "note must be 500 characters or fewer." });
  }

  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const product = await Product.findById(productId).session(session);

      if (!product) {
        const error = new Error("Product not found.");
        error.statusCode = 404;
        throw error;
      }

      const variant = getVariant(product, variantId);
      if (!variant) {
        const error = new Error("Variant not found for this product.");
        error.statusCode = 404;
        throw error;
      }

      const before = Number(variant.stock || 0);
      const requested = Number(quantity);
      let after = requested;

      if (action === "increase") after = before + requested;
      if (action === "decrease") after = before - requested;

      if (after < 0) {
        const error = new Error(`Insufficient stock. Available stock is ${before}.`);
        error.statusCode = 409;
        throw error;
      }

      const delta = after - before;

      // Conditional update prevents overwriting a concurrent stock change.
      const updateResult = await Product.updateOne(
        {
          _id: productId,
          variants: { $elemMatch: { _id: variantId, stock: before } },
        },
        { $set: { "variants.$.stock": after } },
        { session }
      );

      if (updateResult.modifiedCount !== 1) {
        const error = new Error("Stock changed during this request. Please retry.");
        error.statusCode = 409;
        throw error;
      }

      const log = await InventoryLog.create(
        [
          {
            product: product._id,
            variantId: variant._id,
            sku: variant.sku,
            size: variant.size,
            color: variant.color,
            action,
            reason,
            quantity: requested,
            delta,
            before,
            after,
            note: note.trim(),
            performedBy: req.admin.id,
          },
        ],
        { session }
      );

      result = {
        productId: product._id,
        productName: product.name,
        variantId: variant._id,
        sku: variant.sku,
        before,
        after,
        delta,
        logId: log[0]._id,
      };
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    throw error;
  } finally {
    await session.endSession();
  }

  return res.status(200).json({
    success: true,
    message: "Inventory updated successfully.",
    data: result,
  });
});

export const getInventorySummary = asyncHandler(async (req, res) => {
  const [summary] = await Product.aggregate([
    { $match: { status: "active" } },
    { $unwind: "$variants" },
    {
      $group: {
        _id: null,
        totalVariants: { $sum: 1 },
        totalUnits: { $sum: "$variants.stock" },
        lowStockVariants: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $gt: ["$variants.stock", 0] },
                  { $lte: ["$variants.stock", "$variants.lowStockThreshold"] },
                ],
              },
              1,
              0,
            ],
          },
        },
        outOfStockVariants: {
          $sum: { $cond: [{ $eq: ["$variants.stock", 0] }, 1, 0] },
        },
      },
    },
    { $project: { _id: 0, totalVariants: 1, totalUnits: 1, lowStockVariants: 1, outOfStockVariants: 1 } },
  ]);

  res.status(200).json({
    success: true,
    data: summary || {
      totalVariants: 0,
      totalUnits: 0,
      lowStockVariants: 0,
      outOfStockVariants: 0,
    },
  });
});

export const getLowStockVariants = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const skip = (page - 1) * limit;

  const rows = await Product.aggregate([
    { $match: { status: "active" } },
    { $unwind: "$variants" },
    {
      $match: {
        $expr: { $lte: ["$variants.stock", "$variants.lowStockThreshold"] },
      },
    },
    {
      $project: {
        _id: 0,
        productId: "$_id",
        productName: "$name",
        productSlug: "$slug",
        variantId: "$variants._id",
        sku: "$variants.sku",
        size: "$variants.size",
        color: "$variants.color",
        stock: "$variants.stock",
        lowStockThreshold: "$variants.lowStockThreshold",
        isOutOfStock: { $eq: ["$variants.stock", 0] },
      },
    },
    { $sort: { stock: 1, productName: 1 } },
    { $skip: skip },
    { $limit: limit },
  ]);

  const [countResult] = await Product.aggregate([
    { $match: { status: "active" } },
    { $unwind: "$variants" },
    { $match: { $expr: { $lte: ["$variants.stock", "$variants.lowStockThreshold"] } } },
    { $count: "total" },
  ]);

  res.status(200).json({
    success: true,
    data: rows,
    pagination: {
      page,
      limit,
      total: countResult?.total || 0,
      pages: Math.ceil((countResult?.total || 0) / limit),
    },
  });
});

export const getInventoryLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = {};

  if (req.query.productId) {
    if (!mongoose.isValidObjectId(req.query.productId)) {
      return res.status(400).json({ success: false, message: "Invalid productId." });
    }
    filter.product = req.query.productId;
  }

  if (req.query.sku) filter.sku = new RegExp(String(req.query.sku).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  if (req.query.reason) filter.reason = req.query.reason;
  if (req.query.action) filter.action = req.query.action;

  const [logs, total] = await Promise.all([
    InventoryLog.find(filter)
      .populate("product", "name slug")
      .populate("performedBy", "username role")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    InventoryLog.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: logs,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});
