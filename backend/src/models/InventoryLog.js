import mongoose from "mongoose";

const inventoryLogSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    sku: { type: String, required: true, trim: true, index: true },
    size: { type: String, default: "" },
    color: { type: String, default: "" },
    action: {
      type: String,
      enum: ["increase", "decrease", "set"],
      required: true,
    },
    reason: {
      type: String,
      enum: ["restock", "damaged", "correction", "return", "initial_stock", "other"],
      required: true,
    },
    quantity: { type: Number, required: true, min: 0 },
    delta: { type: Number, required: true },
    before: { type: Number, required: true, min: 0 },
    after: { type: Number, required: true, min: 0 },
    note: { type: String, trim: true, maxlength: 500, default: "" },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

inventoryLogSchema.index({ createdAt: -1 });
inventoryLogSchema.index({ product: 1, createdAt: -1 });

export default mongoose.model("InventoryLog", inventoryLogSchema);
