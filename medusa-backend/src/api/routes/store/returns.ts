/**
 * Store Return Routes
 * 
 * API endpoints for customer after-sales return/refund requests.
 */

import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import ReturnService from "../../../services/return.service";
import { ReturnType, ReturnReason } from "../../../models/return";

const router = Router();

/**
 * POST /store/returns
 * Submit after-sales application
 * 需求: 10.1
 */
router.post("/", authenticate(), async (req, res) => {
  try {
    const returnService: ReturnService = req.scope.resolve("returnService");

    // Validate required fields
    if (!req.body.order_id) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "order_id is required",
        },
      });
    }

    if (!req.body.return_type) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "return_type is required",
        },
      });
    }

    if (!req.body.reason) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "reason is required",
        },
      });
    }

    if (!req.body.refund_amount || req.body.refund_amount <= 0) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "refund_amount must be greater than 0",
        },
      });
    }

    if (!req.body.items || !Array.isArray(req.body.items) || req.body.items.length === 0) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "items array is required and must not be empty",
        },
      });
    }

    // For return_and_refund, require shipping info (需求 10.2)
    if (req.body.return_type === ReturnType.RETURN_AND_REFUND) {
      if (!req.body.return_shipping_provider_id) {
        return res.status(400).json({
          error: {
            code: "BAD_REQUEST",
            message: "return_shipping_provider_id is required for return and refund",
          },
        });
      }

      if (!req.body.return_tracking_number) {
        return res.status(400).json({
          error: {
            code: "BAD_REQUEST",
            message: "return_tracking_number is required for return and refund",
          },
        });
      }
    }

    const returnRequest = await returnService.createReturn({
      order_id: req.body.order_id,
      customer_id: req.user?.customer_id || "",
      return_type: req.body.return_type,
      reason: req.body.reason,
      description: req.body.description,
      evidence_images: req.body.evidence_images,
      refund_amount: req.body.refund_amount,
      items: req.body.items,
      return_shipping_provider_id: req.body.return_shipping_provider_id,
      return_tracking_number: req.body.return_tracking_number,
      metadata: {
        wechat_openid: (req.user as any)?.wechat_openid,
        device_id: req.body.device_id,
        ip_address: req.ip,
      },
    });

    res.status(201).json({
      data: {
        return: returnRequest,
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
});

/**
 * GET /store/returns
 * List customer's return requests
 */
router.get("/", authenticate(), async (req, res) => {
  try {
    const returnService: ReturnService = req.scope.resolve("returnService");

    const options = {
      limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
      offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
    };

    const result = await returnService.listReturns(
      { customer_id: req.user?.customer_id || "" },
      options
    );

    res.json({
      data: {
        returns: result.returns,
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
 * GET /store/returns/:id
 * Get a single return request
 */
router.get("/:id", authenticate(), async (req, res) => {
  try {
    const returnService: ReturnService = req.scope.resolve("returnService");

    const returnRequest = await returnService.getReturn(req.params.id);

    // Verify ownership
    if (returnRequest.customer_id !== req.user?.customer_id) {
      return res.status(403).json({
        error: {
          code: "FORBIDDEN",
          message: "You do not have permission to view this return",
        },
      });
    }

    res.json({
      data: {
        return: returnRequest,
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
});

/**
 * POST /store/returns/:id/cancel
 * Cancel pending return request
 * 需求: 10.7
 */
router.post("/:id/cancel", authenticate(), async (req, res) => {
  try {
    const returnService: ReturnService = req.scope.resolve("returnService");

    const returnRequest = await returnService.cancelReturn(
      req.params.id,
      req.user?.customer_id || ""
    );

    res.json({
      data: {
        return: returnRequest,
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
});

/**
 * GET /store/orders/:id/returns
 * Get returns for a specific order
 */
router.get("/orders/:id/returns", authenticate(), async (req, res) => {
  try {
    const returnService: ReturnService = req.scope.resolve("returnService");

    const returns = await returnService.getReturnsByOrder(req.params.id);

    // Filter to only show returns belonging to the customer
    const customerReturns = returns.filter(
      (ret) => ret.customer_id === req.user?.customer_id
    );

    res.json({
      data: {
        returns: customerReturns,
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

export default router;
