/**
 * Admin User Management Routes
 * 
 * Provides endpoints for creating and managing admin user accounts.
 * 
 * **Validates: Requirements 12.7**
 */

import { Router } from "express";
import { RbacEnhancedService } from "../../../services/rbac-enhanced.service";

const router = Router();

export default (app: Router) => {
  app.use("/users", router);

  /**
   * POST /admin/users
   * Create a new admin user
   */
  router.post("/", async (req, res) => {
    try {
      const { email, password, first_name, last_name, role_ids } = req.body;

      if (!email || !password || !Array.isArray(role_ids) || role_ids.length === 0) {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "email, password, and role_ids are required",
          },
        });
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "Invalid email format",
          },
        });
      }

      // Validate password strength
      if (password.length < 8) {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "Password must be at least 8 characters long",
          },
        });
      }

      const rbacService = new RbacEnhancedService(req.scope.resolve("manager"));
      const adminUser = await rbacService.createAdminUser({
        email,
        password,
        firstName: first_name,
        lastName: last_name,
        roleIds: role_ids,
      });

      // Remove password hash from response
      const { password_hash, ...userWithoutPassword } = adminUser;

      res.status(201).json({
        data: { user: userWithoutPassword },
      });
    } catch (error: unknown) {
      if ((error as Error).message.includes("already exists")) {
        res.status(409).json({
          error: {
            code: "CONFLICT",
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
   * GET /admin/users/:id
   * Get admin user by ID
   */
  router.get("/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const rbacService = new RbacEnhancedService(req.scope.resolve("manager"));
      const adminUser = await rbacService.getAdminUserById(id);

      if (!adminUser) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Admin user not found",
          },
        });
      }

      // Remove password hash from response
      const { password_hash, ...userWithoutPassword } = adminUser;

      res.json({
        data: { user: userWithoutPassword },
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
   * POST /admin/users/:id/roles
   * Assign roles to admin user
   */
  router.post("/:id/roles", async (req, res) => {
    try {
      const { id } = req.params;
      const { role_ids } = req.body;

      if (!Array.isArray(role_ids) || role_ids.length === 0) {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "role_ids must be a non-empty array",
          },
        });
      }

      const rbacService = new RbacEnhancedService(req.scope.resolve("manager"));
      const adminUser = await rbacService.assignRolesToAdminUser(id, role_ids);

      // Remove password hash from response
      const { password_hash, ...userWithoutPassword } = adminUser;

      res.json({
        data: { user: userWithoutPassword },
      });
    } catch (error: unknown) {
      if ((error as Error).message === "Admin user not found") {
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

  return router;
};
