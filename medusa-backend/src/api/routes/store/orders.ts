/**
 * Store Order Routes
 * 
 * API endpoints for order management in the store (mini-program).
 * Implements order listing, details, and status tracking.
 */

import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import OrderService from "../../../services/order.service";
import FulfillmentService from "../../../services/fulfillment.service";
import { UserContext } from "../../../types";
import { OrderStatus } from "../../../models/order";

const router = Router();

/**
 * GET /store/orders
 * List orders for current user
 */
router.get("/", authenticate(), async (req, res) => {
  try {
    const orderService: OrderService = req.scope.resolve("orderService");
    const userContext = req.user as any;

    const filters = {
      customer_id: userContext.userId,
      status: req.query.status
        ? (req.query.status as string).split(",").map((s) => s as OrderStatus)
        : undefined,
    };

    const options = {
      limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
      offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
    };

    const result = await orderService.listOrders(filters, options);

    res.json({
      data: {
        orders: result.orders,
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
});

/**
 * GET /store/orders/:id
 * Get order details
 */
router.get("/:id", authenticate(), async (req, res) => {
  try {
    const orderService: OrderService = req.scope.resolve("orderService");
    const userContext = req.user as any;

    const order = await orderService.getOrder(req.params.id, userContext);

    res.json({
      data: {
        order,
      },
    });
  } catch (error: unknown) {
    const statusCode = (error as Error).message.includes("not found")
      ? 404
      : (error as Error).message.includes("Unauthorized")
      ? 403
      : 500;

    res.status(statusCode).json({
      error: {
        code:
          statusCode === 404
            ? "NOT_FOUND"
            : statusCode === 403
            ? "FORBIDDEN"
            : "INTERNAL_SERVER_ERROR",
        message: (error as Error).message,
      },
    });
  }
});

/**
 * POST /store/orders/:id/cancel
 * Cancel order
 */
router.post("/:id/cancel", authenticate(), async (req, res) => {
  try {
    const orderService: OrderService = req.scope.resolve("orderService");
    const userContext = req.user as any;

    const { reason } = req.body;

    const order = await orderService.cancelOrder(
      req.params.id,
      reason || "User cancelled",
      userContext
    );

    res.json({
      data: {
        order,
      },
    });
  } catch (error: unknown) {
    const statusCode = (error as Error).message.includes("not found")
      ? 404
      : (error as Error).message.includes("Unauthorized")
      ? 403
      : (error as Error).message.includes("Invalid status transition")
      ? 400
      : 500;

    res.status(statusCode).json({
      error: {
        code:
          statusCode === 404
            ? "NOT_FOUND"
            : statusCode === 403
            ? "FORBIDDEN"
            : statusCode === 400
            ? "BAD_REQUEST"
            : "INTERNAL_SERVER_ERROR",
        message: (error as Error).message,
      },
    });
  }
});

/**
 * GET /store/orders/:id/tracking
 * Get order logistics tracking information
 */
router.get("/:id/tracking", authenticate(), async (req, res) => {
  try {
    const orderService: OrderService = req.scope.resolve("orderService");
    const fulfillmentService: FulfillmentService =
      req.scope.resolve("fulfillmentService");
    const userContext = req.user as any;

    // Verify order belongs to user
    const order = await orderService.getOrder(req.params.id, userContext);

    // Get fulfillments for the order
    const fulfillments = await fulfillmentService.getFulfillmentsByOrder(
      order.id
    );

    if (fulfillments.length === 0) {
      return res.json({
        data: {
          order_id: order.id,
          fulfillments: [],
          message: "Order has not been shipped yet",
        },
      });
    }

    // Query latest tracking information for each fulfillment
    const trackingData = await Promise.all(
      fulfillments.map(async (fulfillment) => {
        try {
          const updated = await fulfillmentService.queryTracking(
            fulfillment.id
          );
          return {
            fulfillment_id: updated.id,
            tracking_number: updated.tracking_number,
            shipping_provider: updated.shipping_provider,
            fulfillment_status: updated.fulfillment_status,
            shipped_at: updated.shipped_at,
            delivered_at: updated.delivered_at,
            estimated_delivery_at: updated.estimated_delivery_at,
            tracking_info: updated.tracking_info,
          };
        } catch (error: unknown) {
          // If tracking query fails, return existing data
          return {
            fulfillment_id: fulfillment.id,
            tracking_number: fulfillment.tracking_number,
            shipping_provider: fulfillment.shipping_provider,
            fulfillment_status: fulfillment.fulfillment_status,
            shipped_at: fulfillment.shipped_at,
            delivered_at: fulfillment.delivered_at,
            estimated_delivery_at: fulfillment.estimated_delivery_at,
            tracking_info: fulfillment.tracking_info,
            error: "Failed to query latest tracking information",
          };
        }
      })
    );

    res.json({
      data: {
        order_id: order.id,
        fulfillments: trackingData,
      },
    });
  } catch (error: unknown) {
    const statusCode = (error as Error).message.includes("not found")
      ? 404
      : (error as Error).message.includes("Unauthorized")
      ? 403
      : 500;

    res.status(statusCode).json({
      error: {
        code:
          statusCode === 404
            ? "NOT_FOUND"
            : statusCode === 403
            ? "FORBIDDEN"
            : "INTERNAL_SERVER_ERROR",
        message: (error as Error).message,
      },
    });
  }
});

export default router;
