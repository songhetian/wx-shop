import { Router } from "express";
import { MedusaError } from "@medusajs/utils";
import PromotionService from "../../../services/promotion.service";

const router = Router();

export default (app: Router) => {
  app.use("/admin/promotions", router);

  /**
   * Create a new promotion
   * POST /admin/promotions
   */
  router.post("/", async (req, res) => {
    try {
      const promotionService: PromotionService =
        req.scope.resolve("promotionService");

      const promotion = await promotionService.create(req.body);

      res.status(201).json({
        promotion,
      });
    } catch (error: unknown) {
      if (error instanceof MedusaError) {
        res.status(400).json({
          error: {
            code: error.type,
            message: (error as Error).message,
          },
        });
      } else {
        res.status(500).json({
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to create promotion",
          },
        });
      }
    }
  });

  /**
   * List all promotions
   * GET /admin/promotions
   */
  router.get("/", async (req, res) => {
    try {
      const promotionService: PromotionService =
        req.scope.resolve("promotionService");

      const promotions = await promotionService.list(req.query);

      res.json({
        promotions,
        count: promotions.length,
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to list promotions",
        },
      });
    }
  });

  /**
   * Get active promotions
   * GET /admin/promotions/active
   */
  router.get("/active", async (req, res) => {
    try {
      const promotionService: PromotionService =
        req.scope.resolve("promotionService");

      const promotions = await promotionService.listActive();

      res.json({
        promotions,
        count: promotions.length,
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to list active promotions",
        },
      });
    }
  });

  /**
   * Get a promotion by ID
   * GET /admin/promotions/:id
   */
  router.get("/:id", async (req, res) => {
    try {
      const promotionService: PromotionService =
        req.scope.resolve("promotionService");

      const promotion = await promotionService.retrieve(req.params.id);

      res.json({
        promotion,
      });
    } catch (error: unknown) {
      if (error instanceof MedusaError) {
        res.status(404).json({
          error: {
            code: error.type,
            message: (error as Error).message,
          },
        });
      } else {
        res.status(500).json({
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to retrieve promotion",
          },
        });
      }
    }
  });

  /**
   * Update a promotion
   * PUT /admin/promotions/:id
   */
  router.put("/:id", async (req, res) => {
    try {
      const promotionService: PromotionService =
        req.scope.resolve("promotionService");

      const promotion = await promotionService.update(req.params.id, req.body);

      res.json({
        promotion,
      });
    } catch (error: unknown) {
      if (error instanceof MedusaError) {
        res.status(400).json({
          error: {
            code: error.type,
            message: (error as Error).message,
          },
        });
      } else {
        res.status(500).json({
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to update promotion",
          },
        });
      }
    }
  });

  /**
   * Delete a promotion
   * DELETE /admin/promotions/:id
   */
  router.delete("/:id", async (req, res) => {
    try {
      const promotionService: PromotionService =
        req.scope.resolve("promotionService");

      await promotionService.delete(req.params.id);

      res.status(204).send();
    } catch (error: unknown) {
      if (error instanceof MedusaError) {
        res.status(404).json({
          error: {
            code: error.type,
            message: (error as Error).message,
          },
        });
      } else {
        res.status(500).json({
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: "Failed to delete promotion",
          },
        });
      }
    }
  });

  return router;
};
