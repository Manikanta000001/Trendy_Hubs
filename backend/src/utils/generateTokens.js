
import jwt from "jsonwebtoken";

export const generateAccessToken = (admin) => {
  return jwt.sign(
    {
      id: admin._id.toString(),
      username: admin.username,
      role: admin.role
    },
    process.env.JWT_ACCESS_SECRET,
    {
      expiresIn: process.env.ACCESS_TOKEN_EXPIRES || "15m"
    }
  );
};

export const generateRefreshToken = (admin) => {
  return jwt.sign(
    {
      id: admin._id.toString(),
      tokenType: "refresh"
    },
    process.env.JWT_REFRESH_SECRET,
    {
      expiresIn: process.env.REFRESH_TOKEN_EXPIRES || "7d"
    }
  );
};
