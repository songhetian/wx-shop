/**
 * Store Authentication Routes
 * 
 * Handles WeChat mini-program authentication and JWT token generation.
 * 
 * **Validates: Requirements 2.1, 2.2, 2.3, 2.4**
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
   * POST /store/auth/wechat
   * 
   * WeChat mini-program authentication endpoint.
   * Accepts WeChat authorization code and user info, returns JWT token.
   * 
   * Request body:
   * {
   *   "code": "wx_auth_code",
   *   "userInfo": {
   *     "nickName": "用户昵称",
   *     "avatarUrl": "头像URL"
   *   }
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
   *       "nickname": "用户昵称",
   *       "avatar": "头像URL",
   *       "isInternal": false
   *     }
   *   }
   * }
   */
  router.post(
    "/wechat",
    rateLimiter({ maxRequests: 10, windowMs: 60000 }), // 10 requests per minute
    async (req, res) => {
      try {
        const { code, userInfo } = req.body;

        if (!code) {
          return res.status(400).json({
            error: {
              code: "INVALID_REQUEST",
              message: "WeChat authorization code is required",
            },
          });
        }

        if (!userInfo) {
          return res.status(400).json({
            error: {
              code: "INVALID_REQUEST",
              message: "User info is required",
            },
          });
        }

        const result = await authService.wechatAuth(code, userInfo);

        res.status(200).json({
          data: result,
        });
      } catch (error: unknown) {
        console.error("WeChat auth error:", error);
        res.status(400).json({
          error: {
            code: "AUTHENTICATION_FAILED",
            message: (error as Error).message || "WeChat authentication failed",
          },
        });
      }
    }
  );

  /**
   * POST /store/auth/refresh
   * 
   * Refresh JWT token using refresh token.
   * 
   * Request body:
   * {
   *   "refreshToken": "refresh_token"
   * }
   * 
   * Response:
   * {
   *   "data": {
   *     "accessToken": "new_jwt_token",
   *     "refreshToken": "new_refresh_token",
   *     "expiresIn": 604800
   *   }
   * }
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
