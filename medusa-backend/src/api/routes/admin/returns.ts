/**
 * Admin Return Routes
 * 
 * API endpoints for managing after-sales return/refund requests.
 */

import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import { authorize } from "../../middlewares/authorize";
import ReturnService from "../../../services/return.service";
import { ReturnStatus, ReturnType } from "../../../models/return";

const router = Router();

/**
 * GET /admin/returns
 * List all return requests
 */
router.get(
  "/",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const returnService: ReturnService = req.scope.resolve("returnService");

      const filters = {
        order_id: req.query.order_id as string,
        customer_id: req.query.customer_id as string,
        status: req.query.status as ReturnStatus,
        return_type: req.query.return_type as ReturnType,
      };

      const options = {
        limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
      };

      const result = await returnService.listReturns(filters, options);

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
  }
);

/**
 * GET /admin/returns/:id
 * Get a single return request
 */
router.get(
  "/:id",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const returnService: ReturnService = req.scope.resolve("returnService");

      const returnRequest = await returnService.getReturn(req.params.id);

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
  }
);

/**
 * POST /admin/returns/:id/approve
 * Approve return request
 * 需求: 10.3
 */
router.post(
  "/:id/approve",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const returnService: ReturnService = req.scope.resolve("returnService");

      const returnRequest = await returnService.approveReturn(req.params.id, {
        admin_note: req.body.admin_note,
        approved_by: req.user?.userId || "unknown",
      });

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
  }
);

/**
 * POST /admin/returns/:id/reject
 * Reject return request
 * 需求: 10.3
 */
router.post(
  "/:id/reject",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const returnService: ReturnService = req.scope.resolve("returnService");

      if (!req.body.admin_note) {
        return res.status(400).json({
          error: {
            code: "BAD_REQUEST",
            message: "admin_note (rejection reason) is required",
          },
        });
      }

      const returnRequest = await returnService.rejectReturn(req.params.id, {
        admin_note: req.body.admin_note,
        rejected_by: req.user?.userId || "unknown",
      });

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
  }
);

/**
 * POST /admin/returns/:id/confirm-receipt
 * Confirm receipt of returned goods
 * 需求: 10.5
 */
router.post(
  "/:id/confirm-receipt",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const returnService: ReturnService = req.scope.resolve("returnService");

      const returnRequest = await returnService.confirmReceipt(req.params.id, {
        confirmed_by: req.user?.userId || "unknown",
        note: req.body.note,
      });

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
  }
);

/**
 * POST /admin/returns/:id/process-refund
 * Manually trigger refund processing
 * 需求: 10.5, 10.6
 */
router.post(
  "/:id/process-refund",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const returnService: ReturnService = req.scope.resolve("returnService");

      const returnRequest = await returnService.processRefund(req.params.id);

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
  }
);

/**
 * GET /admin/orders/:id/returns
 * Get returns for a specific order
 */
router.get(
  "/orders/:id/returns",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const returnService: ReturnService = req.scope.resolve("returnService");

      const returns = await returnService.getReturnsByOrder(req.params.id);

      res.json({
        data: {
          returns,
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
 * GET /admin/customers/:id/returns
 * Get returns for a specific customer
 */
router.get(
  "/customers/:id/returns",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const returnService: ReturnService = req.scope.resolve("returnService");

      const returns = await returnService.getReturnsByCustomer(req.params.id);

      res.json({
        data: {
          returns,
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

export default router;
