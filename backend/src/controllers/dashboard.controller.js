import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Brand from "../models/Brand.js";
import Admin from "../models/Admin.js";
import InventoryLog from "../models/InventoryLog.js";
import Banner from "../models/Banner.js";
import asyncHandler from "../utils/asyncHandler.js";

export const getDashboardOverview = asyncHandler(async (req, res) => {
  const [
    totalProducts,
    activeProducts,
    draftProducts,
    archivedProducts,
    totalCategories,
    totalBrands,
    totalAdmins,
    activeBanners,
    inventorySummary,
    recentInventoryActivity,
    lowStockRows,
    recentProducts,
  ] = await Promise.all([
    Product.countDocuments({}),
    Product.countDocuments({ status: "active" }),
    Product.countDocuments({ status: "draft" }),
    Product.countDocuments({ status: "archived" }),
    Category.countDocuments({}),
    Brand.countDocuments({}),
    Admin.countDocuments({ isActive: true }),
    Banner.countDocuments({ isActive: true }),
    Product.aggregate([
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
    ]),
    InventoryLog.find({})
      .populate("product", "name slug")
      .populate("performedBy", "username")
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    Product.aggregate([
      { $match: { status: "active" } },
      { $unwind: "$variants" },
      { $match: { $expr: { $lte: ["$variants.stock", "$variants.lowStockThreshold"] } } },
      {
        $project: {
          _id: 0,
          productId: "$_id",
          productName: "$name",
          sku: "$variants.sku",
          size: "$variants.size",
          color: "$variants.color",
          stock: "$variants.stock",
          lowStockThreshold: "$variants.lowStockThreshold",
          isOutOfStock: { $eq: ["$variants.stock", 0] },
        },
      },
      { $sort: { stock: 1, productName: 1 } },
      { $limit: 10 },
    ]),
    Product.find({}).select("name slug status price images createdAt")
      .sort({ createdAt: -1 }).limit(5).lean(),
  ]);

  res.status(200).json({
    success: true,
    data: {
      catalog: {
        totalProducts,
        activeProducts,
        draftProducts,
        archivedProducts,
        totalCategories,
        totalBrands,
      },
      team: { activeAdmins: totalAdmins },
      content: { activeBanners },
      inventory: inventorySummary[0] || {
        totalVariants: 0,
        totalUnits: 0,
        lowStockVariants: 0,
        outOfStockVariants: 0,
      },
      alerts: { lowStockVariants: lowStockRows },
      recentInventoryActivity,
      recentProducts,
      generatedAt: new Date(),
    },
  });
});

export const getCatalogAnalytics = asyncHandler(async (req, res) => {
  const [productsByStatus, productsByCategory, topStockProducts] = await Promise.all([
    Product.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Product.aggregate([
      { $match: { status: "active" } },
      {
        $group: {
          _id: "$category",
          productCount: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "_id",
          foreignField: "_id",
          as: "category",
        },
      },
      { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          categoryId: "$category._id",
          categoryName: { $ifNull: ["$category.name", "Uncategorized"] },
          productCount: 1,
        },
      },
      { $sort: { productCount: -1 } },
    ]),
    Product.aggregate([
      { $match: { status: "active" } },
      { $unwind: "$variants" },
      {
        $group: {
          _id: "$_id",
          productName: { $first: "$name" },
          totalStock: { $sum: "$variants.stock" },
          variantCount: { $sum: 1 },
        },
      },
      { $sort: { totalStock: -1 } },
      { $limit: 10 },
    ]),
  ]);

  res.status(200).json({
    success: true,
    data: { productsByStatus, productsByCategory, topStockProducts },
  });
});
