/**
 * Custom API Routes
 * 
 * Custom endpoints that don't fit into store or admin categories.
 * Includes webhooks, integrations, and special features.
 */

import { Router } from "express";

export default (rootDirectory: string): Router => {
  const router = Router();

  // Custom routes will be added here as needed
  // router.use("/webhooks/wechat-payment", wechatPaymentWebhook());
  // router.use("/webhooks/logistics", logisticsWebhook());

  return router;
};
