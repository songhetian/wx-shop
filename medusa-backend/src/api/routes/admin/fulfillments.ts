/**
 * Admin Fulfillment Routes
 * 
 * API endpoints for order fulfillment and shipping management.
 */

import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import { authorize } from "../../middlewares/authorize";
import FulfillmentService from "../../../services/fulfillment.service";
import { FulfillmentStatus } from "../../../models/fulfillment";

const router = Router();

/**
 * POST /admin/orders/:id/fulfill
 * Create fulfillment (ship order)
 */
router.post(
  "/:id/fulfill",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const fulfillmentService: FulfillmentService =
        req.scope.resolve("fulfillmentService");

      const fulfillment = await fulfillmentService.createFulfillment({
        order_id: req.params.id,
        shipping_provider_id: req.body.shipping_provider_id,
        tracking_number: req.body.tracking_number,
        items: req.body.items,
        shipper_name: req.body.shipper_name,
        shipper_phone: req.body.shipper_phone,
        shipping_note: req.body.shipping_note,
      });

      res.status(201).json({
        data: {
          fulfillment,
        },
      });
    } catch (error: unknown) {
      res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * GET /admin/fulfillments
 * List fulfillments
 */
router.get(
  "/",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const fulfillmentService: FulfillmentService =
        req.scope.resolve("fulfillmentService");

      const filters = {
        order_id: req.query.order_id as string,
        shipping_provider_id: req.query.shipping_provider_id as string,
        fulfillment_status: req.query.fulfillment_status as FulfillmentStatus,
        tracking_number: req.query.tracking_number as string,
      };

      const options = {
        limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
      };

      const result = await fulfillmentService.listFulfillments(
        filters,
        options
      );

      res.json({
        data: {
          fulfillments: result.fulfillments,
        },
        meta: {
          count: result.count,
          offset: options.offset,
          limit: options.limit,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * GET /admin/fulfillments/:id
 * Get a single fulfillment
 */
router.get(
  "/:id",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const fulfillmentService: FulfillmentService =
        req.scope.resolve("fulfillmentService");

      const fulfillment = await fulfillmentService.getFulfillment(
        req.params.id
      );

      res.json({
        data: {
          fulfillment,
        },
      });
    } catch (error: unknown) {
      const statusCode = (error as Error).message.includes("not found") ? 404 : 500;
      res.status(statusCode).json({
        error: {
          code: statusCode === 404 ? "NOT_FOUND" : "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * PUT /admin/fulfillments/:id
 * Update fulfillment tracking information
 */
router.put(
  "/:id",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const fulfillmentService: FulfillmentService =
        req.scope.resolve("fulfillmentService");

      const fulfillment = await fulfillmentService.updateTracking(
        req.params.id,
        req.body
      );

      res.json({
        data: {
          fulfillment,
        },
      });
    } catch (error: unknown) {
      const statusCode = (error as Error).message.includes("not found") ? 404 : 400;
      res.status(statusCode).json({
        error: {
          code: statusCode === 404 ? "NOT_FOUND" : "BAD_REQUEST",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * POST /admin/fulfillments/:id/cancel
 * Cancel fulfillment
 */
router.post(
  "/:id/cancel",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const fulfillmentService: FulfillmentService =
        req.scope.resolve("fulfillmentService");

      const fulfillment = await fulfillmentService.cancelFulfillment(
        req.params.id
      );

      res.json({
        data: {
          fulfillment,
        },
      });
    } catch (error: unknown) {
      const statusCode = (error as Error).message.includes("not found") ? 404 : 400;
      res.status(statusCode).json({
        error: {
          code: statusCode === 404 ? "NOT_FOUND" : "BAD_REQUEST",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * POST /admin/fulfillments/:id/query-tracking
 * Query logistics tracking information from external API
 */
router.post(
  "/:id/query-tracking",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const fulfillmentService: FulfillmentService =
        req.scope.resolve("fulfillmentService");

      const fulfillment = await fulfillmentService.queryTracking(
        req.params.id
      );

      res.json({
        data: {
          fulfillment,
        },
      });
    } catch (error: unknown) {
      const statusCode = (error as Error).message.includes("not found") ? 404 : 400;
      res.status(statusCode).json({
        error: {
          code: statusCode === 404 ? "NOT_FOUND" : "BAD_REQUEST",
          message: (error as Error).message,
        },
      });
    }
  }
);

export default router;
