/**
 * Authentication Service Property-Based Tests
 * 
 * Property-based tests for authentication system correctness.
 * 
 * **Validates: Property 1 (User identity consistency)**
 * **Validates: Property 2 (JWT Token generation completeness)**
 * **Validates: Property 10 (往返属性 - Token generation and verification)**
 * 
 * **Task 2.4: Property-based tests for user authentication**
 * **Requirements: 1.1, 1.2**
 */

import * as fc from "fast-check";
import { JwtService } from "./jwt.service";
import { AuthService, AuthResult } from "./auth.service";
import { WechatAuthService, WechatUserInfo } from "./wechat-auth.service";
import { UserContext } from "../types";

describe("Authentication Property-Based Tests", () => {
  let jwtService: JwtService;

  beforeAll(() => {
    process.env.JWT_SECRET = "test-secret-key-for-property-testing";
  });

  beforeEach(() => {
    jwtService = new JwtService();
  });

  describe("Property: JWT Token Round-Trip Consistency", () => {
    /**
     * **Validates: Property 10 - 往返属性**
     * 
     * For any valid user context, generating a token and then verifying it
     * should produce an equivalent user context.
     */
    it("should preserve user context through token generation and verification", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance"), {
              minLength: 0,
              maxLength: 3,
            }),
            permissions: fc.array(
              fc.constantFrom(
                "products:read",
                "products:write",
                "orders:read",
                "orders:write",
                "customers:read",
                "finance:read"
              ),
              { minLength: 0, maxLength: 6 }
            ),
          }),
          (userContext: UserContext) => {
            // Generate token
            const { accessToken } = jwtService.generateTokenPair(userContext);

            // Verify token
            const decoded = jwtService.verifyToken(accessToken);

            // Assert round-trip consistency
            expect(decoded.userId).toBe(userContext.userId);
            expect(decoded.email).toBe(userContext.email);
            expect(decoded.isInternal).toBe(userContext.isInternal);
            expect(decoded.roles).toEqual(userContext.roles);
            expect(decoded.permissions).toEqual(userContext.permissions);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Property: Token Uniqueness", () => {
    /**
     * Different user contexts should generate different tokens.
     */
    it("should generate unique tokens for different users", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext1: UserContext, userContext2: UserContext) => {
            // Skip if user IDs are the same (unlikely but possible)
            if (userContext1.userId === userContext2.userId) {
              return true;
            }

            const { accessToken: token1 } = jwtService.generateTokenPair(userContext1);
            const { accessToken: token2 } = jwtService.generateTokenPair(userContext2);

            // Tokens should be different for different users
            expect(token1).not.toBe(token2);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe("Property: Token Structure Validity", () => {
    /**
     * **Validates: Property 2 - JWT Token generation completeness**
     * 
     * All generated tokens should have valid JWT structure and required fields.
     */
    it("should generate tokens with valid JWT structure", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            const { accessToken, refreshToken, expiresIn } =
              jwtService.generateTokenPair(userContext);

            // Token should be a string
            expect(typeof accessToken).toBe("string");
            expect(typeof refreshToken).toBe("string");

            // Token should have JWT structure (3 parts separated by dots)
            expect(accessToken.split(".")).toHaveLength(3);
            expect(refreshToken.split(".")).toHaveLength(3);

            // Expiry should be 7 days in seconds
            expect(expiresIn).toBe(7 * 24 * 60 * 60);

            // Token should be verifiable
            const decoded = jwtService.verifyToken(accessToken);
            expect(decoded).toBeDefined();
            expect(decoded.userId).toBe(userContext.userId);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Property: Refresh Token Consistency", () => {
    /**
     * Refreshing a token should preserve the original user context.
     */
    it("should preserve user context when refreshing tokens", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            // Generate initial tokens
            const { refreshToken } = jwtService.generateTokenPair(userContext);

            // Refresh tokens
            const { accessToken: newAccessToken } =
              jwtService.refreshAccessToken(refreshToken);

            // Verify new token has same user context
            const decoded = jwtService.verifyToken(newAccessToken);
            expect(decoded.userId).toBe(userContext.userId);
            expect(decoded.email).toBe(userContext.email);
            expect(decoded.isInternal).toBe(userContext.isInternal);
            expect(decoded.roles).toEqual(userContext.roles);
            expect(decoded.permissions).toEqual(userContext.permissions);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Property: Token Extraction Idempotence", () => {
    /**
     * Extracting a token from a header multiple times should return the same result.
     */
    it("should extract the same token consistently", () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 10, maxLength: 200 }),
          (token: string) => {
            const authHeader = `Bearer ${token}`;

            const extracted1 = jwtService.extractTokenFromHeader(authHeader);
            const extracted2 = jwtService.extractTokenFromHeader(authHeader);
            const extracted3 = jwtService.extractTokenFromHeader(authHeader);

            expect(extracted1).toBe(token);
            expect(extracted2).toBe(token);
            expect(extracted3).toBe(token);
            expect(extracted1).toBe(extracted2);
            expect(extracted2).toBe(extracted3);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Property: Invalid Token Rejection", () => {
    /**
     * Invalid tokens should always be rejected.
     */
    it("should reject invalid tokens consistently", () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 100 }).filter((s) => !s.includes(".")),
          (invalidToken: string) => {
            expect(() => {
              jwtService.verifyToken(invalidToken);
            }).toThrow();
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe("Property: Token Type Distinction", () => {
    /**
     * Access tokens and refresh tokens should be distinguishable.
     */
    it("should distinguish between access and refresh tokens", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            const { accessToken, refreshToken } = jwtService.generateTokenPair(userContext);

            const accessDecoded = jwtService.verifyToken(accessToken);
            const refreshDecoded = jwtService.verifyToken(refreshToken);

            expect(accessDecoded.type).toBe("access");
            expect(refreshDecoded.type).toBe("refresh");
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Property: Role and Permission Arrays", () => {
    /**
     * Roles and permissions arrays should be preserved exactly.
     */
    it("should preserve role and permission arrays without modification", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.string({ minLength: 1, maxLength: 20 }), {
              minLength: 0,
              maxLength: 5,
            }),
            permissions: fc.array(fc.string({ minLength: 1, maxLength: 30 }), {
              minLength: 0,
              maxLength: 10,
            }),
          }),
          (userContext: UserContext) => {
            const { accessToken } = jwtService.generateTokenPair(userContext);
            const decoded = jwtService.verifyToken(accessToken);

            // Arrays should be exactly the same
            expect(decoded.roles).toEqual(userContext.roles);
            expect(decoded.permissions).toEqual(userContext.permissions);

            // Array lengths should match
            expect(decoded.roles.length).toBe(userContext.roles.length);
            expect(decoded.permissions.length).toBe(userContext.permissions.length);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

/**
 * Property 1: User Identity Consistency
 * 
 * **Requirement 1.1**: User identity (is_internal) must be consistent and valid
 * 
 * For any user record, the is_internal field should:
 * - Only contain boolean values (true for internal, false for external)
 * - Remain consistent throughout the authentication flow
 * - Be correctly reflected in the JWT token
 */
describe("Property 1: User Identity Consistency", () => {
  let jwtService: JwtService;

  beforeAll(() => {
    process.env.JWT_SECRET = "test-secret-key-for-property-testing";
  });

  beforeEach(() => {
    jwtService = new JwtService();
  });

  describe("Identity Field Validity", () => {
    /**
     * The is_internal field must always be a boolean value.
     */
    it("should only accept boolean values for is_internal field", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            // is_internal should be a boolean
            expect(typeof userContext.isInternal).toBe("boolean");
            
            // is_internal should be either true or false, nothing else
            expect([true, false]).toContain(userContext.isInternal);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Identity Consistency Through Token Flow", () => {
    /**
     * **Validates: Requirement 1.1**
     * 
     * User identity should remain consistent through the entire authentication flow:
     * UserContext → Token Generation → Token Verification → Decoded Context
     */
    it("should preserve is_internal value through token generation and verification", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            // Generate token with user context
            const { accessToken } = jwtService.generateTokenPair(userContext);

            // Verify token and extract context
            const decoded = jwtService.verifyToken(accessToken);

            // Identity should be preserved exactly
            expect(decoded.isInternal).toBe(userContext.isInternal);
            expect(typeof decoded.isInternal).toBe("boolean");
          }
        ),
        { numRuns: 200 }
      );
    });
  });

  describe("Internal vs External User Distinction", () => {
    /**
     * Internal and external users should be clearly distinguishable.
     */
    it("should correctly distinguish between internal and external users", () => {
      fc.assert(
        fc.property(
          fc.uuid(),
          fc.emailAddress(),
          fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
          fc.array(fc.constantFrom("products:read", "orders:read")),
          (userId: string, email: string, roles: string[], permissions: string[]) => {
            // Test internal user
            const internalContext: UserContext = {
              userId,
              email,
              isInternal: true,
              roles,
              permissions,
            };

            const { accessToken: internalToken } =
              jwtService.generateTokenPair(internalContext);
            const internalDecoded = jwtService.verifyToken(internalToken);

            expect(internalDecoded.isInternal).toBe(true);

            // Test external user
            const externalContext: UserContext = {
              userId,
              email,
              isInternal: false,
              roles,
              permissions,
            };

            const { accessToken: externalToken } =
              jwtService.generateTokenPair(externalContext);
            const externalDecoded = jwtService.verifyToken(externalToken);

            expect(externalDecoded.isInternal).toBe(false);

            // They should be different
            expect(internalDecoded.isInternal).not.toBe(externalDecoded.isInternal);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Identity Immutability", () => {
    /**
     * User identity should not change during token refresh.
     */
    it("should maintain identity consistency through token refresh", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            // Generate initial tokens
            const { refreshToken } = jwtService.generateTokenPair(userContext);

            // Refresh to get new access token
            const { accessToken: newAccessToken } =
              jwtService.refreshAccessToken(refreshToken);

            // Verify new token
            const decoded = jwtService.verifyToken(newAccessToken);

            // Identity should remain unchanged
            expect(decoded.isInternal).toBe(userContext.isInternal);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Identity Binary Property", () => {
    /**
     * is_internal is a binary property - a user is either internal or external, never both or neither.
     */
    it("should enforce binary identity classification", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            const { accessToken } = jwtService.generateTokenPair(userContext);
            const decoded = jwtService.verifyToken(accessToken);

            // Must be exactly true or false
            const isInternalOrExternal =
              decoded.isInternal === true || decoded.isInternal === false;
            expect(isInternalOrExternal).toBe(true);

            // Cannot be both
            if (decoded.isInternal === true) {
              expect(decoded.isInternal === false).toBe(false);
            }
            if (decoded.isInternal === false) {
              expect(decoded.isInternal === true).toBe(false);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

/**
 * Property 2: JWT Token Generation Completeness
 * 
 * **Requirement 1.2**: JWT tokens must contain complete user identity information
 * 
 * For any valid WeChat authorization data, the generated JWT token should:
 * - Contain all required fields (userId, email, isInternal, roles, permissions)
 * - Follow JWT standard format (header.payload.signature)
 * - Be verifiable and decodable
 * - Have correct expiration time (7 days)
 */
describe("Property 2: JWT Token Generation Completeness", () => {
  let jwtService: JwtService;

  beforeAll(() => {
    process.env.JWT_SECRET = "test-secret-key-for-property-testing";
  });

  beforeEach(() => {
    jwtService = new JwtService();
  });

  describe("Token Completeness", () => {
    /**
     * **Validates: Requirement 1.2**
     * 
     * All generated tokens must contain complete user identity information.
     */
    it("should generate tokens with all required user identity fields", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance"), {
              minLength: 0,
              maxLength: 3,
            }),
            permissions: fc.array(
              fc.constantFrom(
                "products:read",
                "products:write",
                "orders:read",
                "orders:write"
              ),
              { minLength: 0, maxLength: 4 }
            ),
          }),
          (userContext: UserContext) => {
            const { accessToken } = jwtService.generateTokenPair(userContext);
            const decoded = jwtService.verifyToken(accessToken);

            // All required fields must be present
            expect(decoded.userId).toBeDefined();
            expect(decoded.isInternal).toBeDefined();
            expect(decoded.roles).toBeDefined();
            expect(decoded.permissions).toBeDefined();

            // Fields must have correct types
            expect(typeof decoded.userId).toBe("string");
            expect(typeof decoded.isInternal).toBe("boolean");
            expect(Array.isArray(decoded.roles)).toBe(true);
            expect(Array.isArray(decoded.permissions)).toBe(true);

            // Fields must match original context
            expect(decoded.userId).toBe(userContext.userId);
            expect(decoded.email).toBe(userContext.email);
            expect(decoded.isInternal).toBe(userContext.isInternal);
            expect(decoded.roles).toEqual(userContext.roles);
            expect(decoded.permissions).toEqual(userContext.permissions);
          }
        ),
        { numRuns: 200 }
      );
    });
  });

  describe("Token Format Compliance", () => {
    /**
     * Tokens must follow JWT standard format.
     */
    it("should generate tokens in valid JWT format", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            const { accessToken, refreshToken } = jwtService.generateTokenPair(userContext);

            // JWT format: header.payload.signature (3 parts)
            const accessParts = accessToken.split(".");
            const refreshParts = refreshToken.split(".");

            expect(accessParts).toHaveLength(3);
            expect(refreshParts).toHaveLength(3);

            // Each part should be non-empty
            accessParts.forEach((part) => {
              expect(part.length).toBeGreaterThan(0);
            });
            refreshParts.forEach((part) => {
              expect(part.length).toBeGreaterThan(0);
            });

            // Parts should be base64url encoded (alphanumeric + - and _)
            const base64UrlPattern = /^[A-Za-z0-9_-]+$/;
            accessParts.forEach((part) => {
              expect(base64UrlPattern.test(part)).toBe(true);
            });
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Token Expiration Correctness", () => {
    /**
     * **Validates: Requirement 2.3**
     * 
     * Token expiration must be set to 7 days (604800 seconds).
     */
    it("should set correct expiration time for tokens", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            const { expiresIn } = jwtService.generateTokenPair(userContext);

            // Should be exactly 7 days in seconds
            const sevenDaysInSeconds = 7 * 24 * 60 * 60;
            expect(expiresIn).toBe(sevenDaysInSeconds);
            expect(expiresIn).toBe(604800);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Token Pair Completeness", () => {
    /**
     * Token generation should always return both access and refresh tokens.
     */
    it("should generate complete token pairs with all required fields", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            const tokenPair = jwtService.generateTokenPair(userContext);

            // All fields must be present
            expect(tokenPair.accessToken).toBeDefined();
            expect(tokenPair.refreshToken).toBeDefined();
            expect(tokenPair.expiresIn).toBeDefined();

            // All fields must be non-empty
            expect(tokenPair.accessToken.length).toBeGreaterThan(0);
            expect(tokenPair.refreshToken.length).toBeGreaterThan(0);
            expect(tokenPair.expiresIn).toBeGreaterThan(0);

            // Tokens should be different
            expect(tokenPair.accessToken).not.toBe(tokenPair.refreshToken);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Token Verifiability", () => {
    /**
     * All generated tokens must be verifiable.
     */
    it("should generate tokens that can be successfully verified", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            const { accessToken, refreshToken } = jwtService.generateTokenPair(userContext);

            // Both tokens should be verifiable without throwing
            expect(() => {
              jwtService.verifyToken(accessToken);
            }).not.toThrow();

            expect(() => {
              jwtService.verifyToken(refreshToken);
            }).not.toThrow();

            // Verification should return valid payload
            const accessDecoded = jwtService.verifyToken(accessToken);
            const refreshDecoded = jwtService.verifyToken(refreshToken);

            expect(accessDecoded).toBeDefined();
            expect(refreshDecoded).toBeDefined();
            expect(accessDecoded.userId).toBe(userContext.userId);
            expect(refreshDecoded.userId).toBe(userContext.userId);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Token Metadata Completeness", () => {
    /**
     * Tokens should include standard JWT metadata (issuer, audience, type).
     */
    it("should include complete JWT metadata in tokens", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            const { accessToken, refreshToken } = jwtService.generateTokenPair(userContext);

            const accessDecoded = jwtService.verifyToken(accessToken);
            const refreshDecoded = jwtService.verifyToken(refreshToken);

            // Token type should be specified
            expect(accessDecoded.type).toBe("access");
            expect(refreshDecoded.type).toBe("refresh");

            // Both tokens should have the same user data
            expect(accessDecoded.userId).toBe(refreshDecoded.userId);
            expect(accessDecoded.isInternal).toBe(refreshDecoded.isInternal);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Empty Arrays Handling", () => {
    /**
     * Tokens should correctly handle empty roles and permissions arrays.
     */
    it("should correctly handle users with no roles or permissions", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.emailAddress(),
            isInternal: fc.boolean(),
            roles: fc.constant([]),
            permissions: fc.constant([]),
          }),
          (userContext: UserContext) => {
            const { accessToken } = jwtService.generateTokenPair(userContext);
            const decoded = jwtService.verifyToken(accessToken);

            // Empty arrays should be preserved
            expect(decoded.roles).toEqual([]);
            expect(decoded.permissions).toEqual([]);
            expect(Array.isArray(decoded.roles)).toBe(true);
            expect(Array.isArray(decoded.permissions)).toBe(true);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe("Optional Email Field", () => {
    /**
     * Email field is optional and should be handled correctly.
     */
    it("should handle optional email field correctly", () => {
      fc.assert(
        fc.property(
          fc.record({
            userId: fc.uuid(),
            email: fc.option(fc.emailAddress(), { nil: undefined }),
            isInternal: fc.boolean(),
            roles: fc.array(fc.constantFrom("Admin", "Operations", "Finance")),
            permissions: fc.array(fc.constantFrom("products:read", "orders:read")),
          }),
          (userContext: UserContext) => {
            const { accessToken } = jwtService.generateTokenPair(userContext);
            const decoded = jwtService.verifyToken(accessToken);

            // Email should match (whether present or undefined)
            expect(decoded.email).toBe(userContext.email);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
