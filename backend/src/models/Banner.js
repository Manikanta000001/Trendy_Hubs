import mongoose from "mongoose";

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subtitle: { type: String, trim: true, maxlength: 240, default: "" },
    image: {
      url: { type: String, required: true, trim: true },
      publicId: { type: String, trim: true, default: "" },
      alt: { type: String, trim: true, default: "" },
    },
    mobileImage: {
      url: { type: String, trim: true, default: "" },
      publicId: { type: String, trim: true, default: "" },
      alt: { type: String, trim: true, default: "" },
    },
    ctaText: { type: String, trim: true, maxlength: 40, default: "" },
    ctaLink: { type: String, trim: true, maxlength: 500, default: "" },
    position: {
      type: String,
      enum: ["hero", "secondary", "promotional"],
      default: "hero",
      index: true,
    },
    sortOrder: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
  },
  { timestamps: true }
);

bannerSchema.index({ isActive: 1, position: 1, sortOrder: 1 });

export default mongoose.model("Banner", bannerSchema);
