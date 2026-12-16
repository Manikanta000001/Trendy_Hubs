
import express from "express";
import morgan from "morgan";
import cookieParser from "cookie-parser";

// Routes

import authRoutes from "./routes/auth.routes.js";
import productRoutes from "./routes/product.routes.js";
import catalogRoutes from "./routes/catalog.routes.js";
import inventoryRoutes from "./routes/inventory.routes.js";
import productImageRoutes from "./routes/productImage.routes.js";
import bannerRoutes from "./routes/banner.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import adminSettingsRoutes from "./routes/adminSettings.routes.js";
import assetUploadRoutes from "./routes/assetUpload.routes.js";

import { corsMiddleware, helmetMiddleware } from "./config/security.js";
import { apiLimiter } from "./middleware/rateLimiters.js";
import { sanitizeInput } from "./middleware/sanitizeInput.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";




const app = express();

app.disable("x-powered-by");
app.use(helmetMiddleware);
app.use(corsMiddleware);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(apiLimiter);
app.use(sanitizeInput);


app.use(cookieParser());

// Request logging
if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Trendy Hubs API is running",
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString()
  });
});

// App Routes 

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/products", productRoutes);
app.use("/api/v1", catalogRoutes);
app.use("/api/v1/inventory", inventoryRoutes);
app.use("/api/v1/products", productImageRoutes);
app.use("/api/v1/banners", bannerRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);
app.use("/api/v1/admin", adminSettingsRoutes);
app.use("/api/v1/uploads", assetUploadRoutes);

// Error handling

app.use(notFound);
app.use(errorHandler);


export default app;
