/**
 * JWT Service
 * 
 * Handles JWT token generation, verification, and refresh.
 * Implements 7-day token expiration and refresh token mechanism.
 * 
 * **Validates: Requirements 2.2, 2.3, 2.4**
 */

import jwt from "jsonwebtoken";
import { UserContext } from "../types";

export interface TokenPayload {
  userId: string;
  email?: string;
  isInternal: boolean;
  roles: string[];
  permissions: string[];
  type: "access" | "refresh";
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export class JwtService {
  private readonly jwtSecret: string;
  private readonly accessTokenExpiry = "7d"; // 7 days
  private readonly refreshTokenExpiry = "30d"; // 30 days

  constructor() {
    this.jwtSecret = process.env.JWT_SECRET || '';
    if (!this.jwtSecret) {
      throw new Error("JWT_SECRET is not configured");
    }
  }

  /**
   * Generate access and refresh token pair
   */
  generateTokenPair(userContext: UserContext): TokenPair {
    const accessToken = this.generateAccessToken(userContext);
    const refreshToken = this.generateRefreshToken(userContext);

    return {
      accessToken,
      refreshToken,
      expiresIn: 7 * 24 * 60 * 60, // 7 days in seconds
    };
  }

  /**
   * Generate access token
   */
  private generateAccessToken(userContext: UserContext): string {
    const payload: TokenPayload = {
      userId: userContext.userId,
      email: userContext.email,
      isInternal: userContext.isInternal,
      roles: userContext.roles,
      permissions: userContext.permissions,
      type: "access",
    };

    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.accessTokenExpiry,
      issuer: "weixin-shop",
      audience: "weixin-shop-api",
    });
  }

  /**
   * Generate refresh token
   */
  private generateRefreshToken(userContext: UserContext): string {
    const payload: TokenPayload = {
      userId: userContext.userId,
      email: userContext.email,
      isInternal: userContext.isInternal,
      roles: userContext.roles,
      permissions: userContext.permissions,
      type: "refresh",
    };

    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.refreshTokenExpiry,
      issuer: "weixin-shop",
      audience: "weixin-shop-api",
    });
  }

  /**
   * Verify and decode token
   */
  verifyToken(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, this.jwtSecret, {
        issuer: "weixin-shop",
        audience: "weixin-shop-api",
      }) as TokenPayload;

      return decoded;
    } catch (error: unknown) {
      const err = error as any;
      if (err.name === "TokenExpiredError") {
        throw new Error("Token has expired");
      }
      if (err.name === "JsonWebTokenError") {
        throw new Error("Invalid token");
      }
      throw error;
    }
  }

  /**
   * Refresh access token using refresh token
   */
  refreshAccessToken(refreshToken: string): TokenPair {
    const decoded = this.verifyToken(refreshToken);

    if (decoded.type !== "refresh") {
      throw new Error("Invalid refresh token");
    }

    const userContext: UserContext = {
      userId: decoded.userId,
      email: decoded.email,
      isInternal: decoded.isInternal,
      roles: decoded.roles,
      permissions: decoded.permissions,
    };

    return this.generateTokenPair(userContext);
  }

  /**
   * Extract token from Authorization header
   */
  extractTokenFromHeader(authHeader: string): string | null {
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return null;
    }

    return authHeader.substring(7);
  }
}

export default JwtService;
