
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Admin from "../models/Admin.js";

import {
  generateAccessToken,
  generateRefreshToken
} from "../utils/generateTokens.js";

import {
  setRefreshCookie,
  clearRefreshCookie
} from "../utils/authCookie.js";

export const login = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Username and password are required"
      });
    }

    const admin = await Admin.findOne({
      username: username.trim()
    }).select("+password +refreshTokenHash");

    if (!admin || !admin.isActive) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password"
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      admin.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid username or password"
      });
    }

    const accessToken = generateAccessToken(admin);
    const refreshToken = generateRefreshToken(admin);

    admin.refreshTokenHash = await bcrypt.hash(refreshToken, 12);
    admin.lastLogin = new Date();

    await admin.save();

    setRefreshCookie(res, refreshToken);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      accessToken,
      admin: {
        id: admin._id,
        username: admin.username,
        role: admin.role
      }
    });
  } catch (error) {
    next(error);
  }
};

export const refresh = async (req, res, next) => {
  try {
    const token = req.cookies.th_refresh;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Refresh token missing"
      });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_REFRESH_SECRET
    );

    if (decoded.tokenType !== "refresh") {
      throw new Error("Invalid refresh token");
    }

    const admin = await Admin.findById(decoded.id)
      .select("+refreshTokenHash");

    if (!admin || !admin.isActive || !admin.refreshTokenHash) {
      throw new Error("Refresh session unavailable");
    }

    const matches = await bcrypt.compare(
      token,
      admin.refreshTokenHash
    );

    if (!matches) {
      throw new Error("Refresh token mismatch");
    }

    const newAccessToken = generateAccessToken(admin);
    const newRefreshToken = generateRefreshToken(admin);

    admin.refreshTokenHash = await bcrypt.hash(
      newRefreshToken,
      12
    );

    await admin.save();

    setRefreshCookie(res, newRefreshToken);

    return res.status(200).json({
      success: true,
      accessToken: newAccessToken
    });
  } catch (error) {
    clearRefreshCookie(res);

    return res.status(401).json({
      success: false,
      message: "Session expired. Please log in again."
    });
  }
};

export const logout = async (req, res, next) => {
  try {
    const token = req.cookies.th_refresh;

    if (token) {
      try {
        const decoded = jwt.verify(
          token,
          process.env.JWT_REFRESH_SECRET
        );

        const admin = await Admin.findById(decoded.id)
          .select("+refreshTokenHash");

        if (admin) {
          admin.refreshTokenHash = null;
          await admin.save();
        }
      } catch {
        // Clear an expired or invalid refresh cookie as well.
      }
    }

    clearRefreshCookie(res);

    return res.status(200).json({
      success: true,
      message: "Logged out successfully"
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res) => {
  const admin = await Admin.findById(req.admin.id)
    .select("username role isActive lastLogin createdAt");

  return res.status(200).json({
    success: true,
    admin
  });
};
