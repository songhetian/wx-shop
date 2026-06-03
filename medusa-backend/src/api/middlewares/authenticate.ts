/**
 * Authentication Middleware
 * 
 * Verifies JWT tokens and attaches user context to requests.
 * Returns 401 for invalid or expired tokens.
 * 
 * **Validates: Requirements 2.4, 17.6**
 */

import { Request, Response, NextFunction } from "express";
import { JwtService } from "../../services/jwt.service";
import { UserContext } from "../../types/express";

export class AuthenticationMiddleware {
  private readonly jwtService: JwtService;

  constructor() {
    this.jwtService = new JwtService();
  }

  /**
   * Authenticate request using JWT token
   */
  authenticate() {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
          return res.status(401).json({
            error: {
              code: "UNAUTHORIZED",
              message: "Authorization header is required",
            },
          });
        }

        const token = this.jwtService.extractTokenFromHeader(authHeader);

        if (!token) {
          return res.status(401).json({
            error: {
              code: "UNAUTHORIZED",
              message: "Invalid authorization header format",
            },
          });
        }

        const userContext = this.jwtService.verifyToken(token);

        // Check if customer is disabled (Requirement 11.5)
        if (userContext.userId) {
          const manager = req.scope.resolve("manager");
          const customerRepo = manager.getRepository("Customer");
          const customer = await customerRepo.findOne({
            where: { id: userContext.userId },
          });

          if (customer && customer.metadata?.status === "disabled") {
            return res.status(403).json({
              error: {
                code: "ACCOUNT_DISABLED",
                message: "Your account has been disabled. Please contact support.",
              },
            });
          }
        }

        // Attach user context to request (using type assertion to bypass Medusa's type)
        (req as any).user = userContext;

        next();
      } catch (error: unknown) {
        const err = error as Error;
        if (err.message === "Token has expired") {
          return res.status(401).json({
            error: {
              code: "TOKEN_EXPIRED",
              message: "Token has expired. Please refresh your token.",
            },
          });
        }

        if (err.message === "Invalid token") {
          return res.status(401).json({
            error: {
              code: "INVALID_TOKEN",
              message: "Invalid authentication token",
            },
          });
        }

        return res.status(401).json({
          error: {
            code: "AUTHENTICATION_FAILED",
            message: "Authentication failed",
          },
        });
      }
    };
  }

  /**
   * Require internal user (admin portal access)
   */
  requireInternal() {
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
      if (!user.isInternal) {
        return res.status(403).json({
          error: {
            code: "FORBIDDEN",
            message: "Access denied. Admin portal is for internal users only.",
          },
        });
      }

      next();
    };
  }

  /**
   * Optional authentication (attach user if token present, but don't require it)
   */
  optionalAuth() {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
          return next();
        }

        const token = this.jwtService.extractTokenFromHeader(authHeader);

        if (!token) {
          return next();
        }

        const userContext = this.jwtService.verifyToken(token);
        (req as any).user = userContext;

        next();
      } catch (error: unknown) {
        // Ignore authentication errors for optional auth
        next();
      }
    };
  }
}

// Export singleton instance
export const authMiddleware = new AuthenticationMiddleware();

// Export convenience functions
export const authenticate = () => authMiddleware.authenticate();
export const requireInternal = () => authMiddleware.requireInternal();
export const optionalAuth = () => authMiddleware.optionalAuth();
