import mongoose from "mongoose";

export function validateObjectId(paramName = "id") {
  return (req, res, next) => {
    const value = req.params?.[paramName];
    if (!mongoose.isValidObjectId(value)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${paramName}.`,
      });
    }
    next();
  };
}
