
import jwt from "jsonwebtoken";
import Admin from "../models/Admin.js";

export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(
      token,
      process.env.JWT_ACCESS_SECRET
    );

    if (decoded.tokenType) {
      return res.status(401).json({
        success: false,
        message: "Invalid access token"
      });
    }

    const admin = await Admin.findById(decoded.id);

    if (!admin || !admin.isActive) {
      return res.status(401).json({
        success: false,
        message: "Admin account unavailable"
      });
    }

    req.admin = {
      id: admin._id.toString(),
      username: admin.username,
      role: admin.role
    };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message:
        error.name === "TokenExpiredError"
          ? "Access token expired"
          : "Invalid authentication token"
    });
  }
};
