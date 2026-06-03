/**
 * Admin Authentication Routes
 * 
 * Handles admin portal authentication with username/password.
 * Implements account lockout after 5 failed attempts.
 * 
 * **Validates: Requirements 2.5, 2.6**
 */

import { Router } from "express";
import { AuthService } from "../../../services/auth.service";
import { RbacService } from "../../../services/rbac.service";
import { rateLimiter } from "../../middlewares/rate-limiter";

export default (rootDirectory: string, options: any): Router => {
  const router = Router();

  // Get services from container
  const customerService = options.container.resolve("customerService");
  const manager = options.container.resolve("manager");
  const rbacService = new RbacService(manager);
  const authService = new AuthService(customerService, rbacService, manager);

  /**
   * POST /admin/auth
   * 
   * Admin login with email and password.
   * Returns JWT token with role and permission information.
   * 
   * Request body:
   * {
   *   "email": "admin@example.com",
   *   "password": "password123"
   * }
   * 
   * Response:
   * {
   *   "data": {
   *     "accessToken": "jwt_token",
   *     "refreshToken": "refresh_token",
   *     "expiresIn": 604800,
   *     "user": {
   *       "id": "user_id",
   *       "email": "admin@example.com",
   *       "nickname": "Admin User",
   *       "isInternal": true,
   *       "roles": ["Admin"]
   *     }
   *   }
   * }
   */
  router.post(
    "/",
    rateLimiter({ maxRequests: 5, windowMs: 60000 }), // 5 requests per minute
    async (req, res) => {
      try {
        const { email, password } = req.body;

        if (!email || !password) {
          return res.status(400).json({
            error: {
              code: "INVALID_REQUEST",
              message: "Email and password are required",
            },
          });
        }

        const result = await authService.adminLogin(email, password);

        res.status(200).json({
          data: result,
        });
      } catch (error: unknown) {
        console.error("Admin login error:", error);

        // Check if it's an account lockout error
        if ((error as Error).message.includes("Account is locked")) {
          return res.status(429).json({
            error: {
              code: "ACCOUNT_LOCKED",
              message: (error as Error).message,
            },
          });
        }

        // Check if it's an access denied error
        if ((error as Error).message.includes("Access denied")) {
          return res.status(403).json({
            error: {
              code: "ACCESS_DENIED",
              message: (error as Error).message,
            },
          });
        }

        // Check if account is disabled
        if ((error as Error).message.includes("Account is disabled")) {
          return res.status(403).json({
            error: {
              code: "ACCOUNT_DISABLED",
              message: (error as Error).message,
            },
          });
        }

        res.status(401).json({
          error: {
            code: "AUTHENTICATION_FAILED",
            message: (error as Error).message || "Invalid email or password",
          },
        });
      }
    }
  );

  /**
   * POST /admin/auth/refresh
   * 
   * Refresh JWT token using refresh token.
   */
  router.post("/refresh", async (req, res) => {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        return res.status(400).json({
          error: {
            code: "INVALID_REQUEST",
            message: "Refresh token is required",
          },
        });
      }

      const result = await authService.refreshToken(refreshToken);

      res.status(200).json({
        data: result,
      });
    } catch (error: unknown) {
      console.error("Token refresh error:", error);
      res.status(401).json({
        error: {
          code: "TOKEN_REFRESH_FAILED",
          message: (error as Error).message || "Failed to refresh token",
        },
      });
    }
  });

  return router;
};
