import mongoose from "mongoose";

const brandSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, trim: true, lowercase: true },
  description: { type: String, trim: true, default: "" },
  origin: { type: String, trim: true, default: "" },
  logo: {
    url: { type: String, trim: true, default: "" },
    publicId: { type: String, trim: true, default: "" }
  },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

brandSchema.index({ slug: 1 }, { unique: true });

export default mongoose.model("Brand", brandSchema);
