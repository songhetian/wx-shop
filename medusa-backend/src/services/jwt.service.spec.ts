/**
 * JWT Service Unit Tests
 * 
 * Tests JWT token generation, verification, and refresh functionality.
 * 
 * **Validates: Requirements 2.2, 2.3, 2.4**
 */

import { JwtService } from "./jwt.service";
import { UserContext } from "../types";

describe("JwtService", () => {
  let jwtService: JwtService;
  let mockUserContext: UserContext;

  beforeAll(() => {
    // Set JWT_SECRET for testing
    process.env.JWT_SECRET = "test-secret-key-for-jwt-testing";
  });

  beforeEach(() => {
    jwtService = new JwtService();
    mockUserContext = {
      userId: "user_123",
      email: "test@example.com",
      isInternal: false,
      roles: ["customer"],
      permissions: ["products:read", "orders:write"],
    };
  });

  describe("generateTokenPair", () => {
    it("should generate access and refresh tokens", () => {
      const result = jwtService.generateTokenPair(mockUserContext);

      expect(result).toHaveProperty("accessToken");
      expect(result).toHaveProperty("refreshToken");
      expect(result).toHaveProperty("expiresIn");
      expect(typeof result.accessToken).toBe("string");
      expect(typeof result.refreshToken).toBe("string");
      expect(result.expiresIn).toBe(7 * 24 * 60 * 60); // 7 days in seconds
    });

    it("should generate different tokens for different users", () => {
      const result1 = jwtService.generateTokenPair(mockUserContext);
      const result2 = jwtService.generateTokenPair({
        ...mockUserContext,
        userId: "user_456",
      });

      expect(result1.accessToken).not.toBe(result2.accessToken);
      expect(result1.refreshToken).not.toBe(result2.refreshToken);
    });

    it("should include user context in token payload", () => {
      const result = jwtService.generateTokenPair(mockUserContext);
      const decoded = jwtService.verifyToken(result.accessToken);

      expect(decoded.userId).toBe(mockUserContext.userId);
      expect(decoded.email).toBe(mockUserContext.email);
      expect(decoded.isInternal).toBe(mockUserContext.isInternal);
      expect(decoded.roles).toEqual(mockUserContext.roles);
      expect(decoded.permissions).toEqual(mockUserContext.permissions);
    });
  });

  describe("verifyToken", () => {
    it("should verify valid access token", () => {
      const { accessToken } = jwtService.generateTokenPair(mockUserContext);
      const decoded = jwtService.verifyToken(accessToken);

      expect(decoded.userId).toBe(mockUserContext.userId);
      expect(decoded.type).toBe("access");
    });

    it("should verify valid refresh token", () => {
      const { refreshToken } = jwtService.generateTokenPair(mockUserContext);
      const decoded = jwtService.verifyToken(refreshToken);

      expect(decoded.userId).toBe(mockUserContext.userId);
      expect(decoded.type).toBe("refresh");
    });

    it("should throw error for invalid token", () => {
      expect(() => {
        jwtService.verifyToken("invalid.token.here");
      }).toThrow("Invalid token");
    });

    it("should throw error for malformed token", () => {
      expect(() => {
        jwtService.verifyToken("not-a-jwt-token");
      }).toThrow("Invalid token");
    });

    it("should throw error for empty token", () => {
      expect(() => {
        jwtService.verifyToken("");
      }).toThrow();
    });
  });

  describe("refreshAccessToken", () => {
    it("should generate new token pair from refresh token", () => {
      const { refreshToken } = jwtService.generateTokenPair(mockUserContext);
      const newTokens = jwtService.refreshAccessToken(refreshToken);

      expect(newTokens).toHaveProperty("accessToken");
      expect(newTokens).toHaveProperty("refreshToken");
      expect(newTokens).toHaveProperty("expiresIn");
    });

    it("should preserve user context in refreshed tokens", () => {
      const { refreshToken } = jwtService.generateTokenPair(mockUserContext);
      const newTokens = jwtService.refreshAccessToken(refreshToken);
      const decoded = jwtService.verifyToken(newTokens.accessToken);

      expect(decoded.userId).toBe(mockUserContext.userId);
      expect(decoded.email).toBe(mockUserContext.email);
      expect(decoded.isInternal).toBe(mockUserContext.isInternal);
      expect(decoded.roles).toEqual(mockUserContext.roles);
      expect(decoded.permissions).toEqual(mockUserContext.permissions);
    });

    it("should throw error when using access token for refresh", () => {
      const { accessToken } = jwtService.generateTokenPair(mockUserContext);

      expect(() => {
        jwtService.refreshAccessToken(accessToken);
      }).toThrow("Invalid refresh token");
    });

    it("should throw error for invalid refresh token", () => {
      expect(() => {
        jwtService.refreshAccessToken("invalid.token.here");
      }).toThrow("Invalid token");
    });
  });

  describe("extractTokenFromHeader", () => {
    it("should extract token from valid Bearer header", () => {
      const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test.token";
      const authHeader = `Bearer ${token}`;

      const extracted = jwtService.extractTokenFromHeader(authHeader);

      expect(extracted).toBe(token);
    });

    it("should return null for missing Bearer prefix", () => {
      const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test.token";

      const extracted = jwtService.extractTokenFromHeader(token);

      expect(extracted).toBeNull();
    });

    it("should return null for empty header", () => {
      const extracted = jwtService.extractTokenFromHeader("");

      expect(extracted).toBeNull();
    });

    it("should return null for undefined header", () => {
      const extracted = jwtService.extractTokenFromHeader(undefined as any);

      expect(extracted).toBeNull();
    });
  });

  describe("token expiration", () => {
    it("should set correct expiration time for access token", () => {
      const { accessToken } = jwtService.generateTokenPair(mockUserContext);
      const decoded = jwtService.verifyToken(accessToken);

      // Check that token has expiration
      expect(decoded).toHaveProperty("exp");
      expect(typeof decoded.exp).toBe("number");

      // Check that expiration is approximately 7 days from now
      const now = Math.floor(Date.now() / 1000);
      const sevenDays = 7 * 24 * 60 * 60;
      const expectedExp = now + sevenDays;

      // Allow 10 second tolerance
      expect(decoded.exp).toBeGreaterThan(expectedExp - 10);
      expect(decoded.exp).toBeLessThan(expectedExp + 10);
    });
  });

  describe("token issuer and audience", () => {
    it("should set correct issuer and audience", () => {
      const { accessToken } = jwtService.generateTokenPair(mockUserContext);
      const decoded = jwtService.verifyToken(accessToken);

      expect(decoded).toHaveProperty("iss", "weixin-shop");
      expect(decoded).toHaveProperty("aud", "weixin-shop-api");
    });
  });
});
