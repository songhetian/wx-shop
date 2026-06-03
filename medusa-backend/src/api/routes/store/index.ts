/**
 * Store API Routes
 * 
 * Customer-facing API routes for the mini-program frontend.
 * Includes authentication, products, cart, orders, etc.
 */

import { Router } from "express";
import cors from "cors";
import { parseCorsOrigins } from "medusa-core-utils";
import authRoutes from "./auth";
import healthRoutes from "./health";
import productRoutes from "./products";
import cartRoutes from "./carts";
import orderRoutes from "./orders";
import paymentRoutes from "./payments";
import couponRoutes from "./coupons";
import promotionRoutes from "./promotions";
import returnRoutes from "./returns";

export default (rootDirectory: string, options: any): Router => {
  const router = Router();

  const storeCorsOptions = {
    origin: parseCorsOrigins(process.env.STORE_CORS || ""),
    credentials: true,
  };

  // Apply CORS middleware
  router.use(cors(storeCorsOptions));

  // Health check endpoint
  router.use("/store", healthRoutes());

  // Authentication routes (WeChat login)
  router.use("/store/auth", authRoutes(rootDirectory, options));

  // Product routes
  router.use("/store/products", productRoutes);

  // Cart routes
  router.use("/store/carts", cartRoutes);

  // Order routes
  router.use("/store/orders", orderRoutes);

  // Payment routes
  router.use("/store/payments", paymentRoutes);

  // Coupon routes
  router.use("/store/coupons", couponRoutes);

  // Promotion routes
  router.use("/store/promotions", promotionRoutes);

  // Return routes
  router.use("/store/returns", returnRoutes);

  return router;
};
