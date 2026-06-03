/**
 * Admin Shipping Provider Routes
 * 
 * API endpoints for managing shipping providers (logistics companies).
 */

import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import { authorize } from "../../middlewares/authorize";
import ShippingProviderService from "../../../services/shipping-provider.service";
import ShippingTemplateService from "../../../services/shipping-template.service";
import { ShippingProviderStatus } from "../../../models/shipping-provider";
import { BillingMethod, TemplateStatus } from "../../../models/shipping-template";

const router = Router();

/**
 * GET /admin/shipping-providers
 * List shipping providers
 */
router.get(
  "/",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const shippingProviderService: ShippingProviderService =
        req.scope.resolve("shippingProviderService");

      const filters = {
        status: req.query.status as ShippingProviderStatus,
        code: req.query.code as string,
        q: req.query.q as string,
      };

      const options = {
        limit: req.query.limit ? parseInt(req.query.limit as string) : 50,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
      };

      const result = await shippingProviderService.listProviders(
        filters,
        options
      );

      res.json({
        data: {
          providers: result.providers,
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
 * GET /admin/shipping-providers/:id
 * Get a single shipping provider
 */
router.get(
  "/:id",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const shippingProviderService: ShippingProviderService =
        req.scope.resolve("shippingProviderService");

      const provider = await shippingProviderService.getProvider(
        req.params.id
      );

      res.json({
        data: {
          provider,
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
 * POST /admin/shipping-providers
 * Create a new shipping provider
 */
router.post(
  "/",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const shippingProviderService: ShippingProviderService =
        req.scope.resolve("shippingProviderService");

      const provider = await shippingProviderService.createProvider(req.body);

      res.status(201).json({
        data: {
          provider,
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
 * PUT /admin/shipping-providers/:id
 * Update a shipping provider
 */
router.put(
  "/:id",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const shippingProviderService: ShippingProviderService =
        req.scope.resolve("shippingProviderService");

      const provider = await shippingProviderService.updateProvider(
        req.params.id,
        req.body
      );

      res.json({
        data: {
          provider,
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
 * DELETE /admin/shipping-providers/:id
 * Delete a shipping provider
 */
router.delete(
  "/:id",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const shippingProviderService: ShippingProviderService =
        req.scope.resolve("shippingProviderService");

      await shippingProviderService.deleteProvider(req.params.id);

      res.status(204).send();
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
 * POST /admin/shipping-providers/:id/enable
 * Enable a shipping provider
 */
router.post(
  "/:id/enable",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const shippingProviderService: ShippingProviderService =
        req.scope.resolve("shippingProviderService");

      const provider = await shippingProviderService.enableProvider(
        req.params.id
      );

      res.json({
        data: {
          provider,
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
 * POST /admin/shipping-providers/:id/disable
 * Disable a shipping provider
 */
router.post(
  "/:id/disable",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const shippingProviderService: ShippingProviderService =
        req.scope.resolve("shippingProviderService");

      const provider = await shippingProviderService.disableProvider(
        req.params.id
      );

      res.json({
        data: {
          provider,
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
 * Shipping Template Routes
 */

/**
 * GET /admin/shipping-providers/templates
 * List shipping templates
 */
router.get(
  "/templates",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const shippingTemplateService: ShippingTemplateService =
        req.scope.resolve("shippingTemplateService");

      const filters = {
        status: req.query.status as TemplateStatus,
        billing_method: req.query.billing_method as BillingMethod,
        q: req.query.q as string,
      };

      const options = {
        limit: req.query.limit ? parseInt(req.query.limit as string) : 50,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
      };

      const result = await shippingTemplateService.listTemplates(
        filters,
        options
      );

      res.json({
        data: {
          templates: result.templates,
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
 * GET /admin/shipping-providers/templates/:id
 * Get a single shipping template
 */
router.get(
  "/templates/:id",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const shippingTemplateService: ShippingTemplateService =
        req.scope.resolve("shippingTemplateService");

      const template = await shippingTemplateService.getTemplate(
        req.params.id
      );

      res.json({
        data: {
          template,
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
 * POST /admin/shipping-providers/templates
 * Create a new shipping template
 */
router.post(
  "/templates",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const shippingTemplateService: ShippingTemplateService =
        req.scope.resolve("shippingTemplateService");

      const template = await shippingTemplateService.createTemplate(req.body);

      res.status(201).json({
        data: {
          template,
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
 * PUT /admin/shipping-providers/templates/:id
 * Update a shipping template
 */
router.put(
  "/templates/:id",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const shippingTemplateService: ShippingTemplateService =
        req.scope.resolve("shippingTemplateService");

      const template = await shippingTemplateService.updateTemplate(
        req.params.id,
        req.body
      );

      res.json({
        data: {
          template,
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
 * DELETE /admin/shipping-providers/templates/:id
 * Delete a shipping template
 */
router.delete(
  "/templates/:id",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const shippingTemplateService: ShippingTemplateService =
        req.scope.resolve("shippingTemplateService");

      await shippingTemplateService.deleteTemplate(req.params.id);

      res.status(204).send();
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
 * POST /admin/shipping-providers/templates/calculate
 * Calculate shipping fee
 */
router.post(
  "/templates/calculate",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const shippingTemplateService: ShippingTemplateService =
        req.scope.resolve("shippingTemplateService");

      const result = await shippingTemplateService.calculateShippingFee(
        req.body
      );

      res.json({
        data: result,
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

export default router;
