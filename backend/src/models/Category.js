import mongoose from "mongoose";

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  slug: { type: String, required: true, trim: true, lowercase: true },
  description: { type: String, trim: true, default: "" },
  subcategories: { type: [String], default: [] },
  image: {
    url: { type: String, trim: true, default: "" },
    publicId: { type: String, trim: true, default: "" }
  },
  isActive: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 0, min: 0 }
}, { timestamps: true });

categorySchema.index({ slug: 1 }, { unique: true });
categorySchema.index({ isActive: 1, sortOrder: 1 });

export default mongoose.model("Category", categorySchema);
