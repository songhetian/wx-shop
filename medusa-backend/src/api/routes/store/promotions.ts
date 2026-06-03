import { Router } from "express";
import PromotionService from "../../../services/promotion.service";

const router = Router();

export default (app: Router) => {
  app.use("/store/promotions", router);

  /**
   * Get active promotions
   * GET /store/promotions
   * 
   * Returns all currently active promotions that customers can benefit from
   */
  router.get("/", async (req, res) => {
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
          message: "Failed to list promotions",
        },
      });
    }
  });

  /**
   * Get a specific promotion by ID
   * GET /store/promotions/:id
   */
  router.get("/:id", async (req, res) => {
    try {
      const promotionService: PromotionService =
        req.scope.resolve("promotionService");

      const promotion = await promotionService.retrieve(req.params.id);

      // Only return if active
      if (!promotion.is_active) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Promotion not found or inactive",
          },
        });
      }

      const now = new Date();
      if (
        (promotion.valid_from && now < promotion.valid_from) ||
        (promotion.valid_until && now > promotion.valid_until)
      ) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Promotion not found or inactive",
          },
        });
      }

      res.json({
        promotion,
      });
    } catch (error: unknown) {
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Promotion not found",
        },
      });
    }
  });

  return router;
};
