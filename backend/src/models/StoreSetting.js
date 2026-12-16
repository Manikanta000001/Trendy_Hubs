import mongoose from "mongoose";

const storeSettingSchema = new mongoose.Schema(
  {
    key: { type: String, default: "main", unique: true, immutable: true },
    storeName: { type: String, trim: true, maxlength: 120, default: "Trendy Hubs" },
    supportEmail: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
    supportPhone: { type: String, trim: true, maxlength: 30, default: "" },
    address: { type: String, trim: true, maxlength: 300, default: "" },
    logoText: { type: String, trim: true, maxlength: 120, default: "TRENDY HUBS" },
    whatsappNumber: { type: String, trim: true, maxlength: 30, default: "" },
    whatsappAutoConfirm: { type: Boolean, default: false },
    whatsappGreeting: { type: String, trim: true, maxlength: 500, default: "" },
    currency: { type: String, enum: ["INR"], default: "INR" },
    currencySymbol: { type: String, trim: true, default: "₹" },
    taxRate: { type: Number, min: 0, max: 100, default: 0 },
    taxInclusive: { type: Boolean, default: true },
    freeShippingThreshold: { type: Number, min: 0, default: 2499 },
    flatShippingRate: { type: Number, min: 0, default: 149 },
    codEnabled: { type: Boolean, default: false },
    allowCancellationWindowHours: { type: Number, min: 0, default: 2 },
    lowStockDefaultThreshold: { type: Number, min: 0, default: 5 },
    maintenanceMode: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model("StoreSetting", storeSettingSchema);
