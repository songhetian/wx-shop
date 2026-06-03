/**
 * Authorization Middleware
 * 
 * Checks user permissions for protected resources.
 * Returns 403 for insufficient permissions.
 * 
 * **Validates: Requirements 12.5, 12.6**
 */

import { Request, Response, NextFunction } from "express";
import { RbacService } from "../../services/rbac.service";

export class AuthorizationMiddleware {
  private readonly rbacService: RbacService;

  constructor(rbacService: RbacService) {
    this.rbacService = rbacService;
  }

  /**
   * Require specific permission
   */
  requirePermission(permission: string) {
    return async (req: Request, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required",
          },
        });
      }

      const hasPermission = await this.rbacService.hasPermission(
        req.user.userId || req.user.id,
        permission
      );

      if (!hasPermission) {
        return res.status(403).json({
          error: {
            code: "FORBIDDEN",
            message: "You do not have permission to perform this action",
            details: {
              required: permission,
            },
          },
        });
      }

      next();
    };
  }

  /**
   * Require any of the specified permissions
   */
  requireAnyPermission(permissions: string[]) {
    return async (req: Request, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required",
          },
        });
      }

      const hasPermission = await this.rbacService.hasAnyPermission(
        req.user.userId || req.user.id,
        permissions
      );

      if (!hasPermission) {
        return res.status(403).json({
          error: {
            code: "FORBIDDEN",
            message: "You do not have permission to perform this action",
            details: {
              required: permissions,
            },
          },
        });
      }

      next();
    };
  }

  /**
   * Require all of the specified permissions
   */
  requireAllPermissions(permissions: string[]) {
    return async (req: Request, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required",
          },
        });
      }

      const hasPermissions = await this.rbacService.hasAllPermissions(
        req.user.userId || req.user.id,
        permissions
      );

      if (!hasPermissions) {
        return res.status(403).json({
          error: {
            code: "FORBIDDEN",
            message: "You do not have permission to perform this action",
            details: {
              required: permissions,
            },
          },
        });
      }

      next();
    };
  }

  /**
   * Require specific role
   */
  requireRole(roleName: string) {
    return async (req: Request, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required",
          },
        });
      }

      const user = req.user as any;
      if (!user.roles || !user.roles.includes(roleName)) {
        return res.status(403).json({
          error: {
            code: "FORBIDDEN",
            message: "You do not have the required role to perform this action",
            details: {
              required: roleName,
            },
          },
        });
      }

      next();
    };
  }
}

// Factory function to create authorization middleware with RBAC service
export function createAuthorizationMiddleware(rbacService: RbacService): AuthorizationMiddleware {
  return new AuthorizationMiddleware(rbacService);
}

// Export convenience function (requires RBAC service to be injected)
export const authorize = (permission: string | string[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const rbacService = req.scope.resolve("rbacService") as RbacService;
    const middleware = new AuthorizationMiddleware(rbacService);
    
    if (Array.isArray(permission)) {
      return middleware.requireAnyPermission(permission)(req, res, next);
    } else {
      return middleware.requirePermission(permission)(req, res, next);
    }
  };
};
