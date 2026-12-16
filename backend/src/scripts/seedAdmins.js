
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import Admin from "../models/Admin.js";

const admins = [
  {
    username: "Mani",
    password: process.env.MANI_ADMIN_PASSWORD,
    role: "super_admin"
  },
  {
    username: "Admin",
    password: process.env.ADMIN_PASSWORD,
    role: "admin"
  }
];

const seedAdmins = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing");
    }

    for (const account of admins) {
      if (typeof account.password !== "string" || account.password.length < 8 || account.password.length > 72) {
        throw new Error(`A valid 8–72 character password must be provided for ${account.username} using its environment variable.`);
      }
    }

    await mongoose.connect(process.env.MONGODB_URI);

    const seedRecords = await Promise.all(admins.map(async (account) => ({
      username: account.username,
      password: await bcrypt.hash(account.password, 12),
      role: account.role,
      isActive: true,
      refreshTokenHash: null
    })));

    const seededAdmins = await Promise.all(seedRecords.map((record) =>
      Admin.findOneAndUpdate(
        { username: record.username },
        { $set: record },
        { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true }
      )
    ));
    await Admin.deleteMany({ _id: { $nin: seededAdmins.map(({ _id }) => _id) } });

    console.log("Admin seeding completed. Existing admin accounts were replaced with Mani and Admin.");
  } catch (error) {
    console.error("Admin seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedAdmins();
