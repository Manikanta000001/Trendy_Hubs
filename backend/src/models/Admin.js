
import mongoose from "mongoose";

const adminSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },

    profileImage: {
      url: { type: String, default: "", trim: true, maxlength: 2048 },
      publicId: { type: String, default: "", trim: true, maxlength: 255 },
      alt: { type: String, default: "", trim: true, maxlength: 200 }
    },

    password: {
      type: String,
      required: true,
      select: false
    },

    role: {
      type: String,
      enum: ["super_admin", "admin"],
      default: "admin",
      required: true
    },

    isActive: {
      type: Boolean,
      default: true
    },

    refreshTokenHash: {
      type: String,
      select: false,
      default: null
    },

    lastLogin: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

const Admin = mongoose.model("Admin", adminSchema);

export default Admin;
