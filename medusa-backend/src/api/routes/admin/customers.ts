/**
 * Admin Customer Management Routes
 * 
 * Provides endpoints for customer listing, filtering, bulk operations,
 * and identity management.
 * 
 * **Validates: Requirements 11.1, 11.2, 11.3, 11.4, 11.5**
 */

import { Router } from "express";
import { CustomerManagementService } from "../../../services/customer-management.service";

const router = Router();

export default (app: Router) => {
  app.use("/customers", router);

  /**
   * GET /admin/customers
   * List customers with filtering and pagination
   */
  router.get("/", async (req, res) => {
    try {
      const {
        identity,
        registered_from,
        registered_to,
        spending_min,
        spending_max,
        status,
        search,
        offset = 0,
        limit = 20,
      } = req.query;

      const customerService = new CustomerManagementService(req.scope.resolve("manager"));

      const filters: any = {};
      if (identity) filters.identity = identity;
      if (status) filters.status = status;
      if (search) filters.search = search;
      if (registered_from) filters.registeredFrom = new Date(registered_from as string);
      if (registered_to) filters.registeredTo = new Date(registered_to as string);
      if (spending_min) filters.spendingMin = parseInt(spending_min as string);
      if (spending_max) filters.spendingMax = parseInt(spending_max as string);

      const result = await customerService.listCustomers(
        filters,
        parseInt(offset as string),
        parseInt(limit as string)
      );

      res.json({
        data: result,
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
   * GET /admin/customers/:id
   * Get customer details with order and return history
   */
  router.get("/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const customerService = new CustomerManagementService(req.scope.resolve("manager"));

      const customer = await customerService.getCustomerDetails(id);

      res.json({
        data: { customer },
      });
    } catch (error: unknown) {
      if ((error as Error).message === "Customer not found") {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: (error as Error).message,
          },
        });
      } else {
        res.status(500).json({
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: (error as Error).message,
          },
        });
      }
    }
  });

  /**
   * POST /admin/customers/bulk-import
   * Bulk import internal employee phone numbers
   */
  router.post("/bulk-import", async (req, res) => {
    try {
      const { phone_numbers } = req.body;

      if (!Array.isArray(phone_numbers) || phone_numbers.length === 0) {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "phone_numbers must be a non-empty array",
          },
        });
      }

      const customerService = new CustomerManagementService(req.scope.resolve("manager"));
      const result = await customerService.bulkImportInternalEmployees(phone_numbers);

      res.json({
        data: result,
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
   * PUT /admin/customers/:id/identity
   * Set customer identity (internal/external)
   */
  router.put("/:id/identity", async (req, res) => {
    try {
      const { id } = req.params;
      const { is_internal } = req.body;

      if (typeof is_internal !== "boolean") {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "is_internal must be a boolean",
          },
        });
      }

      const customerService = new CustomerManagementService(req.scope.resolve("manager"));
      await customerService.setCustomerIdentity(id, is_internal);

      res.json({
        data: {
          message: "Customer identity updated successfully",
        },
      });
    } catch (error: unknown) {
      if ((error as Error).message === "Customer not found") {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: (error as Error).message,
          },
        });
      } else {
        res.status(500).json({
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: (error as Error).message,
          },
        });
      }
    }
  });

  /**
   * POST /admin/customers/bulk-identity
   * Bulk set customer identities
   */
  router.post("/bulk-identity", async (req, res) => {
    try {
      const { customer_ids, is_internal } = req.body;

      if (!Array.isArray(customer_ids) || customer_ids.length === 0) {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "customer_ids must be a non-empty array",
          },
        });
      }

      if (typeof is_internal !== "boolean") {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "is_internal must be a boolean",
          },
        });
      }

      const customerService = new CustomerManagementService(req.scope.resolve("manager"));
      await customerService.bulkSetCustomerIdentity(customer_ids, is_internal);

      res.json({
        data: {
          message: "Customer identities updated successfully",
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
   * PUT /admin/customers/:id/status
   * Set customer status (enable/disable)
   */
  router.put("/:id/status", async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!["active", "disabled"].includes(status)) {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "status must be 'active' or 'disabled'",
          },
        });
      }

      const customerService = new CustomerManagementService(req.scope.resolve("manager"));
      await customerService.setCustomerStatus(id, status);

      res.json({
        data: {
          message: "Customer status updated successfully",
        },
      });
    } catch (error: unknown) {
      if ((error as Error).message === "Customer not found") {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: (error as Error).message,
          },
        });
      } else {
        res.status(500).json({
          error: {
            code: "INTERNAL_SERVER_ERROR",
            message: (error as Error).message,
          },
        });
      }
    }
  });

  /**
   * POST /admin/customers/bulk-status
   * Bulk set customer status
   */
  router.post("/bulk-status", async (req, res) => {
    try {
      const { customer_ids, status } = req.body;

      if (!Array.isArray(customer_ids) || customer_ids.length === 0) {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "customer_ids must be a non-empty array",
          },
        });
      }

      if (!["active", "disabled"].includes(status)) {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "status must be 'active' or 'disabled'",
          },
        });
      }

      const customerService = new CustomerManagementService(req.scope.resolve("manager"));
      await customerService.bulkSetCustomerStatus(customer_ids, status);

      res.json({
        data: {
          message: "Customer statuses updated successfully",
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

  return router;
};
