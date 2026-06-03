/**
 * Admin Operation Logs Routes
 * 
 * Provides endpoints for viewing and exporting operation logs:
 * - List operation logs with filters
 * - Get operation log statistics
 * - Export logs to CSV
 * 
 * **Validates: Requirements 15.3, 15.4**
 */

import { Router } from "express";
import OperationLogService from "../../../services/operation-log.service";
import { OperationAction, OperationResource } from "../../../models/operation-log";

const router = Router();

// Helper function to get error message
const getErrorMessage = (error: unknown): string => {
  return error instanceof Error ? (error as Error).message : "Unknown error";
};

export default (app: Router) => {
  app.use("/operation-logs", router);

  /**
   * GET /admin/operation-logs
   * List operation logs with filters and pagination
   * 
   * Query parameters:
   * - operator_id: Filter by operator user ID (optional)
   * - action: Filter by action type (optional, can be comma-separated)
   * - resource: Filter by resource type (optional, can be comma-separated)
   * - ip_address: Filter by IP address (optional)
   * - success: Filter by success status (true/false) (optional)
   * - start_date: Filter by start date (ISO string) (optional)
   * - end_date: Filter by end date (ISO string) (optional)
   * - limit: Number of results (default: 50, max: 100)
   * - offset: Offset for pagination (default: 0)
   * 
   * Returns:
   * - logs: Array of operation logs
   * - count: Total count of logs matching filters
   * 
   * **Validates: Requirement 15.4**
   */
  router.get("/", async (req, res) => {
    try {
      const {
        operator_id,
        action,
        resource,
        ip_address,
        success,
        start_date,
        end_date,
        limit = "50",
        offset = "0",
      } = req.query;

      // Validate and parse limit
      const limitNum = parseInt(limit as string);
      if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
        return res.status(400).json({
          error: {
            code: "INVALID_PARAMETER",
            message: "Limit must be between 1 and 100",
          },
        });
      }

      // Validate and parse offset
      const offsetNum = parseInt(offset as string);
      if (isNaN(offsetNum) || offsetNum < 0) {
        return res.status(400).json({
          error: {
            code: "INVALID_PARAMETER",
            message: "Offset must be a non-negative number",
          },
        });
      }

      // Build filters
      const filters: any = {};

      if (operator_id) {
        filters.operator_id = operator_id as string;
      }

      if (action) {
        const actions = (action as string).split(",");
        // Validate actions
        for (const a of actions) {
          if (!Object.values(OperationAction).includes(a as OperationAction)) {
            return res.status(400).json({
              error: {
                code: "INVALID_PARAMETER",
                message: `Invalid action: ${a}. Must be one of: ${Object.values(
                  OperationAction
                ).join(", ")}`,
              },
            });
          }
        }
        filters.action = actions.length === 1 ? actions[0] : actions;
      }

      if (resource) {
        const resources = (resource as string).split(",");
        // Validate resources
        for (const r of resources) {
          if (!Object.values(OperationResource).includes(r as OperationResource)) {
            return res.status(400).json({
              error: {
                code: "INVALID_PARAMETER",
                message: `Invalid resource: ${r}. Must be one of: ${Object.values(
                  OperationResource
                ).join(", ")}`,
              },
            });
          }
        }
        filters.resource = resources.length === 1 ? resources[0] : resources;
      }

      if (ip_address) {
        filters.ip_address = ip_address as string;
      }

      if (success !== undefined) {
        filters.success = success === "true";
      }

      if (start_date) {
        filters.start_date = new Date(start_date as string);
        if (isNaN(filters.start_date.getTime())) {
          return res.status(400).json({
            error: {
              code: "INVALID_PARAMETER",
              message: "Invalid start_date format",
            },
          });
        }
      }

      if (end_date) {
        filters.end_date = new Date(end_date as string);
        if (isNaN(filters.end_date.getTime())) {
          return res.status(400).json({
            error: {
              code: "INVALID_PARAMETER",
              message: "Invalid end_date format",
            },
          });
        }
      }

      const operationLogService: OperationLogService = req.scope.resolve(
        "operationLogService"
      );

      const result = await operationLogService.listLogs(
        filters,
        limitNum,
        offsetNum
      );

      res.json({
        data: {
          logs: result.logs,
        },
        meta: {
          count: result.count,
          limit: limitNum,
          offset: offsetNum,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: getErrorMessage(error),
        },
      });
    }
  });

  /**
   * GET /admin/operation-logs/statistics
   * Get operation log statistics
   * 
   * Query parameters:
   * - start_date: Filter by start date (ISO string) (optional)
   * - end_date: Filter by end date (ISO string) (optional)
   * 
   * Returns:
   * - total_count: Total number of logs
   * - success_count: Number of successful operations
   * - failure_count: Number of failed operations
   * - by_action: Statistics grouped by action type
   * - by_resource: Statistics grouped by resource type
   * - by_operator: Top 10 operators by operation count
   * 
   * **Validates: Requirement 15.4**
   */
  router.get("/statistics", async (req, res) => {
    try {
      const { start_date, end_date } = req.query;

      const filters: any = {};

      if (start_date) {
        filters.start_date = new Date(start_date as string);
        if (isNaN(filters.start_date.getTime())) {
          return res.status(400).json({
            error: {
              code: "INVALID_PARAMETER",
              message: "Invalid start_date format",
            },
          });
        }
      }

      if (end_date) {
        filters.end_date = new Date(end_date as string);
        if (isNaN(filters.end_date.getTime())) {
          return res.status(400).json({
            error: {
              code: "INVALID_PARAMETER",
              message: "Invalid end_date format",
            },
          });
        }
      }

      const operationLogService: OperationLogService = req.scope.resolve(
        "operationLogService"
      );

      const statistics = await operationLogService.getStatistics(filters);

      res.json({
        data: {
          statistics,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: getErrorMessage(error),
        },
      });
    }
  });

  /**
   * GET /admin/operation-logs/export
   * Export operation logs to CSV
   * 
   * Query parameters:
   * - operator_id: Filter by operator user ID (optional)
   * - action: Filter by action type (optional, can be comma-separated)
   * - resource: Filter by resource type (optional, can be comma-separated)
   * - ip_address: Filter by IP address (optional)
   * - success: Filter by success status (true/false) (optional)
   * - start_date: Filter by start date (ISO string) (optional)
   * - end_date: Filter by end date (ISO string) (optional)
   * 
   * Returns:
   * - CSV file download
   * 
   * **Validates: Requirement 15.4**
   */
  router.get("/export", async (req, res) => {
    try {
      const {
        operator_id,
        action,
        resource,
        ip_address,
        success,
        start_date,
        end_date,
      } = req.query;

      // Build filters (same as list endpoint)
      const filters: any = {};

      if (operator_id) {
        filters.operator_id = operator_id as string;
      }

      if (action) {
        const actions = (action as string).split(",");
        filters.action = actions.length === 1 ? actions[0] : actions;
      }

      if (resource) {
        const resources = (resource as string).split(",");
        filters.resource = resources.length === 1 ? resources[0] : resources;
      }

      if (ip_address) {
        filters.ip_address = ip_address as string;
      }

      if (success !== undefined) {
        filters.success = success === "true";
      }

      if (start_date) {
        filters.start_date = new Date(start_date as string);
      }

      if (end_date) {
        filters.end_date = new Date(end_date as string);
      }

      const operationLogService: OperationLogService = req.scope.resolve(
        "operationLogService"
      );

      const csv = await operationLogService.exportToCSV(filters);

      // Set headers for CSV download
      const filename = `operation-logs-${new Date().toISOString().split("T")[0]}.csv`;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      
      // Add BOM for Excel UTF-8 support
      res.write("\uFEFF");
      res.end(csv);
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: getErrorMessage(error),
        },
      });
    }
  });

  /**
   * GET /admin/operation-logs/:id
   * Get a single operation log by ID
   * 
   * Path parameters:
   * - id: Operation log ID
   * 
   * Returns:
   * - log: Operation log object
   * 
   * **Validates: Requirement 15.4**
   */
  router.get("/:id", async (req, res) => {
    try {
      const { id } = req.params;

      const operationLogService: OperationLogService = req.scope.resolve(
        "operationLogService"
      );

      const log = await operationLogService.getLog(id);

      if (!log) {
        return res.status(404).json({
          error: {
            code: "LOG_NOT_FOUND",
            message: `Operation log with ID "${id}" not found`,
          },
        });
      }

      res.json({
        data: {
          log,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: getErrorMessage(error),
        },
      });
    }
  });

  return router;
};
