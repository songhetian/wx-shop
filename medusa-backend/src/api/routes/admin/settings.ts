/**
 * Admin Settings Routes
 * 
 * Provides endpoints for system configuration management including:
 * - Basic information settings (customer service phone, about us, privacy policy, after-sales rules)
 * - Scheduled task configuration (timeout order closure, inventory warning, activity expiration)
 * - File management (view and delete uploaded files)
 * 
 * **Validates: Requirements 15.1, 15.2, 15.5**
 */

import { Router } from "express";
import { SettingsService } from "../../../services/settings.service";
import { SettingCategory } from "../../../models/system-setting";
import { FileType } from "../../../models/uploaded-file";

const router = Router();

// Helper function to get error message
const getErrorMessage = (error: unknown): string => {
  return error instanceof Error ? (error as Error).message : "Unknown error";
};

export default (app: Router) => {
  app.use("/settings", router);

  /**
   * GET /admin/settings
   * Get all system settings, optionally filtered by category
   * 
   * Query parameters:
   * - category: Setting category (basic_info, scheduled_task, file_management, system) - optional
   * 
   * Returns:
   * - settings: Array of system settings
   * 
   * **Validates: Requirement 15.1**
   */
  router.get("/", async (req, res) => {
    try {
      const { category } = req.query;

      const settingsService: SettingsService = req.scope.resolve("settingsService");

      // Validate category if provided
      if (category && !Object.values(SettingCategory).includes(category as SettingCategory)) {
        return res.status(400).json({
          error: {
            code: "INVALID_PARAMETER",
            message: `Category must be one of: ${Object.values(SettingCategory).join(", ")}`,
          },
        });
      }

      const settings = await settingsService.listSettings(category as SettingCategory);

      res.json({
        data: {
          settings,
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
   * GET /admin/settings/basic-info
   * Get basic information settings
   * 
   * Returns:
   * - customer_service_phone: Customer service phone number
   * - about_us: About us content
   * - privacy_policy: Privacy policy content
   * - after_sales_rules: After-sales rules content
   * 
   * **Validates: Requirement 15.1**
   */
  router.get("/basic-info", async (req, res) => {
    try {
      const settingsService: SettingsService = req.scope.resolve("settingsService");
      const basicInfo = await settingsService.getBasicInfo();

      res.json({
        data: {
          basic_info: basicInfo,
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
   * GET /admin/settings/scheduled-tasks
   * Get scheduled task configuration
   * 
   * Returns:
   * - order_timeout_minutes: Timeout for unpaid orders (minutes)
   * - inventory_warning_threshold: Inventory warning threshold
   * - activity_expiration_check_enabled: Whether activity expiration check is enabled
   * 
   * **Validates: Requirement 15.2**
   */
  router.get("/scheduled-tasks", async (req, res) => {
    try {
      const settingsService: SettingsService = req.scope.resolve("settingsService");
      const scheduledTaskConfig = await settingsService.getScheduledTaskConfig();

      res.json({
        data: {
          scheduled_task_config: scheduledTaskConfig,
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
   * GET /admin/settings/:key
   * Get a single setting by key
   * 
   * Path parameters:
   * - key: Setting key
   * 
   * Returns:
   * - setting: System setting object
   */
  router.get("/:key", async (req, res) => {
    try {
      const { key } = req.params;

      const settingsService: SettingsService = req.scope.resolve("settingsService");
      const setting = await settingsService.getSetting(key);

      if (!setting) {
        return res.status(404).json({
          error: {
            code: "SETTING_NOT_FOUND",
            message: `Setting with key "${key}" not found`,
          },
        });
      }

      res.json({
        data: {
          setting,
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
   * PUT /admin/settings/:key
   * Update a single setting
   * 
   * Path parameters:
   * - key: Setting key
   * 
   * Body:
   * - value: New setting value (required)
   * - label: Setting label (optional)
   * - description: Setting description (optional)
   * 
   * Returns:
   * - setting: Updated system setting object
   * 
   * **Validates: Requirements 15.1, 15.2**
   */
  router.put("/:key", async (req, res) => {
    try {
      const { key } = req.params;
      const { value, label, description } = req.body;

      if (value === undefined) {
        return res.status(400).json({
          error: {
            code: "MISSING_PARAMETER",
            message: "Value is required",
          },
        });
      }

      const settingsService: SettingsService = req.scope.resolve("settingsService");
      const setting = await settingsService.updateSetting(key, {
        value,
        label,
        description,
      });

      res.json({
        data: {
          setting,
        },
      });
    } catch (error: unknown) {
      if ((error as Error).message.includes("not found")) {
        return res.status(404).json({
          error: {
            code: "SETTING_NOT_FOUND",
            message: (error as Error).message,
          },
        });
      }

      if ((error as Error).message.includes("not editable")) {
        return res.status(403).json({
          error: {
            code: "SETTING_NOT_EDITABLE",
            message: (error as Error).message,
          },
        });
      }

      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  });

  /**
   * POST /admin/settings/batch-update
   * Batch update multiple settings
   * 
   * Body:
   * - updates: Array of { key: string, value: any }
   * 
   * Returns:
   * - settings: Array of updated system settings
   * 
   * **Validates: Requirements 15.1, 15.2**
   */
  router.post("/batch-update", async (req, res) => {
    try {
      const { updates } = req.body;

      if (!Array.isArray(updates) || updates.length === 0) {
        return res.status(400).json({
          error: {
            code: "INVALID_PARAMETER",
            message: "Updates must be a non-empty array",
          },
        });
      }

      // Validate each update has key and value
      for (const update of updates) {
        if (!update.key || update.value === undefined) {
          return res.status(400).json({
            error: {
              code: "INVALID_PARAMETER",
              message: "Each update must have key and value",
            },
          });
        }
      }

      const settingsService: SettingsService = req.scope.resolve("settingsService");
      const settings = await settingsService.batchUpdateSettings(updates);

      res.json({
        data: {
          settings,
        },
      });
    } catch (error: unknown) {
      if ((error as Error).message.includes("not found")) {
        return res.status(404).json({
          error: {
            code: "SETTING_NOT_FOUND",
            message: (error as Error).message,
          },
        });
      }

      if ((error as Error).message.includes("not editable")) {
        return res.status(403).json({
          error: {
            code: "SETTING_NOT_EDITABLE",
            message: (error as Error).message,
          },
        });
      }

      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  });

  /**
   * GET /admin/settings/files
   * List uploaded files with filters
   * 
   * Query parameters:
   * - file_type: File type filter (product_image, after_sales_evidence, etc.) - optional
   * - related_entity_type: Related entity type filter (product, return, etc.) - optional
   * - uploaded_by: User ID filter - optional
   * - created_after: Created after date (ISO string) - optional
   * - created_before: Created before date (ISO string) - optional
   * - limit: Number of results (default: 50, max: 100)
   * - offset: Offset for pagination (default: 0)
   * 
   * Returns:
   * - files: Array of uploaded files
   * - count: Total count of files matching filters
   * 
   * **Validates: Requirement 15.5**
   */
  router.get("/files/list", async (req, res) => {
    try {
      const {
        file_type,
        related_entity_type,
        uploaded_by,
        created_after,
        created_before,
        limit = "50",
        offset = "0",
      } = req.query;

      // Validate file_type if provided
      if (file_type && !Object.values(FileType).includes(file_type as FileType)) {
        return res.status(400).json({
          error: {
            code: "INVALID_PARAMETER",
            message: `File type must be one of: ${Object.values(FileType).join(", ")}`,
          },
        });
      }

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

      const filters: any = {};
      if (file_type) {
        filters.file_type = file_type as FileType;
      }
      if (related_entity_type) {
        filters.related_entity_type = related_entity_type as string;
      }
      if (uploaded_by) {
        filters.uploaded_by = uploaded_by as string;
      }
      if (created_after) {
        filters.created_after = new Date(created_after as string);
      }
      if (created_before) {
        filters.created_before = new Date(created_before as string);
      }

      const settingsService: SettingsService = req.scope.resolve("settingsService");
      const result = await settingsService.listFiles(filters, limitNum, offsetNum);

      res.json({
        data: {
          files: result.files,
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
          message: (error as Error).message,
        },
      });
    }
  });

  /**
   * GET /admin/settings/files/statistics
   * Get file statistics
   * 
   * Returns:
   * - total_count: Total number of files
   * - total_size: Total size of all files in bytes
   * - by_type: Statistics grouped by file type
   * 
   * **Validates: Requirement 15.5**
   */
  router.get("/files/statistics", async (req, res) => {
    try {
      const settingsService: SettingsService = req.scope.resolve("settingsService");
      const statistics = await settingsService.getFileStatistics();

      res.json({
        data: {
          statistics,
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
   * GET /admin/settings/files/:id
   * Get a single file by ID
   * 
   * Path parameters:
   * - id: File ID
   * 
   * Returns:
   * - file: Uploaded file object
   * 
   * **Validates: Requirement 15.5**
   */
  router.get("/files/:id", async (req, res) => {
    try {
      const { id } = req.params;

      const settingsService: SettingsService = req.scope.resolve("settingsService");
      const file = await settingsService.getFile(id);

      if (!file) {
        return res.status(404).json({
          error: {
            code: "FILE_NOT_FOUND",
            message: `File with ID "${id}" not found`,
          },
        });
      }

      res.json({
        data: {
          file,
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
   * DELETE /admin/settings/files/:id
   * Delete a file by ID
   * 
   * Path parameters:
   * - id: File ID
   * 
   * Returns:
   * - success: true
   * 
   * **Validates: Requirement 15.5**
   */
  router.delete("/files/:id", async (req, res) => {
    try {
      const { id } = req.params;

      const settingsService: SettingsService = req.scope.resolve("settingsService");
      await settingsService.deleteFile(id);

      res.json({
        data: {
          success: true,
        },
      });
    } catch (error: unknown) {
      if ((error as Error).message.includes("not found")) {
        return res.status(404).json({
          error: {
            code: "FILE_NOT_FOUND",
            message: (error as Error).message,
          },
        });
      }

      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  });

  /**
   * POST /admin/settings/files/batch-delete
   * Batch delete multiple files
   * 
   * Body:
   * - file_ids: Array of file IDs to delete
   * 
   * Returns:
   * - success: true
   * - deleted_count: Number of files deleted
   * 
   * **Validates: Requirement 15.5**
   */
  router.post("/files/batch-delete", async (req, res) => {
    try {
      const { file_ids } = req.body;

      if (!Array.isArray(file_ids) || file_ids.length === 0) {
        return res.status(400).json({
          error: {
            code: "INVALID_PARAMETER",
            message: "file_ids must be a non-empty array",
          },
        });
      }

      const settingsService: SettingsService = req.scope.resolve("settingsService");
      await settingsService.batchDeleteFiles(file_ids);

      res.json({
        data: {
          success: true,
          deleted_count: file_ids.length,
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
