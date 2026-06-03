/**
 * Admin Role Management Routes
 * 
 * Provides endpoints for role CRUD operations, permission assignment,
 * and admin user management.
 * 
 * **Validates: Requirements 12.2, 12.3, 12.4, 12.7**
 */

import { Router } from "express";
import { RbacEnhancedService } from "../../../services/rbac-enhanced.service";

const router = Router();

export default (app: Router) => {
  app.use("/roles", router);

  /**
   * GET /admin/roles
   * Get all roles
   */
  router.get("/", async (req, res) => {
    try {
      const rbacService = new RbacEnhancedService(req.scope.resolve("manager"));
      const roles = await rbacService.getAllRoles();

      res.json({
        data: { roles },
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
   * GET /admin/roles/:id
   * Get role by ID
   */
  router.get("/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const rbacService = new RbacEnhancedService(req.scope.resolve("manager"));
      const role = await rbacService.getRoleById(id);

      if (!role) {
        return res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: "Role not found",
          },
        });
      }

      res.json({
        data: { role },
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
   * POST /admin/roles
   * Create a new role
   */
  router.post("/", async (req, res) => {
    try {
      const { name, description, permission_ids } = req.body;

      if (!name || !Array.isArray(permission_ids)) {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "name and permission_ids are required",
          },
        });
      }

      const rbacService = new RbacEnhancedService(req.scope.resolve("manager"));
      const role = await rbacService.createRole({
        name,
        description,
        permissionIds: permission_ids,
      });

      res.status(201).json({
        data: { role },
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
   * PUT /admin/roles/:id
   * Update a role
   */
  router.put("/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { name, description, permission_ids } = req.body;

      const rbacService = new RbacEnhancedService(req.scope.resolve("manager"));
      const role = await rbacService.updateRole(id, {
        name,
        description,
        permissionIds: permission_ids,
      });

      res.json({
        data: { role },
      });
    } catch (error: unknown) {
      if ((error as Error).message === "Role not found") {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: (error as Error).message,
          },
        });
      } else if ((error as Error).message.includes("Cannot modify")) {
        res.status(403).json({
          error: {
            code: "FORBIDDEN",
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
   * DELETE /admin/roles/:id
   * Delete a role
   */
  router.delete("/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const rbacService = new RbacEnhancedService(req.scope.resolve("manager"));
      await rbacService.deleteRole(id);

      res.json({
        data: {
          message: "Role deleted successfully",
        },
      });
    } catch (error: unknown) {
      if ((error as Error).message === "Role not found") {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: (error as Error).message,
          },
        });
      } else if ((error as Error).message.includes("Cannot delete")) {
        res.status(403).json({
          error: {
            code: "FORBIDDEN",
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
   * POST /admin/roles/:id/permissions
   * Assign permissions to a role
   */
  router.post("/:id/permissions", async (req, res) => {
    try {
      const { id } = req.params;
      const { permission_ids } = req.body;

      if (!Array.isArray(permission_ids)) {
        return res.status(400).json({
          error: {
            code: "INVALID_INPUT",
            message: "permission_ids must be an array",
          },
        });
      }

      const rbacService = new RbacEnhancedService(req.scope.resolve("manager"));
      const role = await rbacService.assignPermissions({
        roleId: id,
        permissionIds: permission_ids,
      });

      res.json({
        data: { role },
      });
    } catch (error: unknown) {
      if ((error as Error).message === "Role not found") {
        res.status(404).json({
          error: {
            code: "NOT_FOUND",
            message: (error as Error).message,
          },
        });
      } else if ((error as Error).message.includes("Cannot modify")) {
        res.status(403).json({
          error: {
            code: "FORBIDDEN",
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
   * GET /admin/roles/permissions
   * Get all available permissions
   */
  router.get("/permissions/all", async (req, res) => {
    try {
      const rbacService = new RbacEnhancedService(req.scope.resolve("manager"));
      const permissions = await rbacService.getAllPermissions();

      res.json({
        data: { permissions },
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
