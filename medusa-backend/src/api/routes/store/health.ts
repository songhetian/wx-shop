/**
 * Health Check Route
 * 
 * Provides a simple health check endpoint to verify service availability.
 */

import { Router } from "express";

export default (): Router => {
  const router = Router();

  /**
   * GET /store/health
   * 
   * Returns the health status of the service.
   */
  router.get("/health", async (req, res) => {
    res.status(200).json({
      status: "ok",
      timestamp: new Date().toISOString(),
      service: "medusa-backend",
      version: "1.0.0",
    });
  });

  return router;
};
