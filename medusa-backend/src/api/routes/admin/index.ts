/**
 * Admin API Routes
 * 
 * Management API routes for the admin portal.
 * Includes product management, order management, user management, etc.
 */

import { Router } from "express";
import cors from "cors";
import { parseCorsOrigins } from "medusa-core-utils";
import { operationLogger } from "../../middlewares/operation-logger";
import authRoutes from "./auth";
import productRoutes from "./products";
import couponRoutes from "./coupons";
import promotionRoutes from "./promotions";
import shippingProviderRoutes from "./shipping-providers";
import fulfillmentRoutes from "./fulfillments";
import returnRoutes from "./returns";
import customerRoutes from "./customers";
import roleRoutes from "./roles";
import userRoutes from "./users";
import notificationRoutes from "./notifications";
import analyticsRoutes from "./analytics";
import settingsRoutes from "./settings";
import operationLogsRoutes from "./operation-logs";

export default (rootDirectory: string, options: any): Router => {
  const router = Router();

  const adminCorsOptions = {
    origin: parseCorsOrigins(process.env.ADMIN_CORS || ""),
    credentials: true,
  };

  // Apply CORS middleware
  router.use(cors(adminCorsOptions));

  // Apply operation logger middleware to all admin routes
  // This will record all POST, PUT, PATCH, DELETE operations
  router.use(operationLogger({
    enabled: process.env.OPERATION_LOG_ENABLED !== "false",
    excludePaths: ["/admin/auth/session", "/admin/operation-logs"],
  }));

  // Admin authentication routes
  router.use("/admin/auth", authRoutes(rootDirectory, options));

  // Admin product routes
  router.use("/admin/products", productRoutes);

  // Admin coupon routes
  router.use("/admin/coupons", couponRoutes);

  // Admin promotion routes
  router.use("/admin/promotions", promotionRoutes);

  // Admin shipping provider routes
  router.use("/admin/shipping-providers", shippingProviderRoutes);

  // Admin fulfillment routes
  router.use("/admin/fulfillments", fulfillmentRoutes);

  // Admin return routes
  router.use("/admin/returns", returnRoutes);

  // Admin customer management routes
  router.use("/admin/customers", customerRoutes);

  // Admin role management routes
  router.use("/admin/roles", roleRoutes);

  // Admin user management routes
  router.use("/admin/users", userRoutes);

  // Admin notification routes
  router.use("/admin/notifications", notificationRoutes);

  // Admin analytics routes
  router.use("/admin/analytics", analyticsRoutes);

  // Admin settings routes
  router.use("/admin/settings", settingsRoutes);

  // Admin operation logs routes
  router.use("/admin/operation-logs", operationLogsRoutes);

  // Admin routes will be added here as we implement features
  // router.use("/admin/orders", orderRoutes());

  return router;
};
