import Product from "../models/Product.js";

export const assertUniqueVariantSkus = async (variants, excludeProductId = null) => {
  const skus = variants.map(v => String(v.sku || "").trim().toUpperCase());

  if (skus.some(sku => !sku)) {
    const error = new Error("Every variant must have a SKU.");
    error.statusCode = 400;
    throw error;
  }

  if (new Set(skus).size !== skus.length) {
    const error = new Error("Variant SKUs must be unique within the product.");
    error.statusCode = 409;
    throw error;
  }

  const query = { "variants.sku": { $in: skus } };
  if (excludeProductId) query._id = { $ne: excludeProductId };

  const conflict = await Product.findOne(query).select("name");
  if (conflict) {
    const error = new Error(`One or more variant SKUs already belong to "${conflict.name}".`);
    error.statusCode = 409;
    throw error;
  }
};
