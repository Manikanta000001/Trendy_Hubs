import mongoose from "mongoose";

const imageSchema = new mongoose.Schema({
  url: { type: String, required: true, trim: true },
  publicId: { type: String, trim: true, default: "" },
  alt: { type: String, trim: true, default: "" },
  color: { type: String, trim: true, default: "" }
}, { _id: false });

const variantSchema = new mongoose.Schema({
  sku: { type: String, required: true, trim: true, uppercase: true },
  size: { type: String, required: true, trim: true },
  color: { type: String, required: true, trim: true },
  stock: { type: Number, required: true, min: 0, default: 0 },
  lowStockThreshold: { type: Number, min: 0, default: 5 }
}, { timestamps: true });

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 160 },
  slug: { type: String, required: true, trim: true, lowercase: true },
  description: { type: String, trim: true, default: "" },
  price: { type: Number, required: true, min: 0 },
  compareAtPrice: { type: Number, min: 0, default: null },
  category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
  brand: { type: mongoose.Schema.Types.ObjectId, ref: "Brand", default: null },
  gender: { type: String, enum: ["Men", "Women", "Unisex"], default: "Unisex", index: true },
  images: { type: [imageSchema], default: [] },
  variants: {
    type: [variantSchema],
    validate: {
      validator(variants) {
        const skus = variants.map(v => String(v.sku).trim().toUpperCase());
        return new Set(skus).size === skus.length;
      },
      message: "Variant SKUs must be unique within a product."
    }
  },
  status: { type: String, enum: ["draft", "active", "archived"], default: "draft" },
  featured: { type: Boolean, default: false },
  tags: { type: [String], default: [] },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null }
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

productSchema.index({ slug: 1 }, { unique: true });
productSchema.index({ name: "text", description: "text", tags: "text" });
productSchema.index({ category: 1, status: 1 });
productSchema.index({ brand: 1, status: 1 });
productSchema.index({ status: 1, featured: 1, createdAt: -1 });

productSchema.virtual("totalStock").get(function () {
  return (this.variants || []).reduce((sum, variant) => sum + variant.stock, 0);
});

productSchema.virtual("variantCount").get(function () {
  return (this.variants || []).length;
});

export default mongoose.model("Product", productSchema);
