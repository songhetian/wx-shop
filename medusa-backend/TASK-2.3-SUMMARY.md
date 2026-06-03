# Task 2.3: User Authentication and Authorization System - Implementation Summary

## Overview

This document summarizes the implementation of the user authentication and authorization system for the weixin-shop project. The system supports both WeChat OAuth login for mini-program users and admin username/password login for the management portal, with comprehensive JWT token management and Role-Based Access Control (RBAC).

## Implemented Components

### 1. Services

#### JWT Service (`src/services/jwt.service.ts`)
- **Purpose**: Handles JWT token generation, verification, and refresh
- **Features**:
  - Generates access tokens with 7-day expiration
  - Generates refresh tokens with 30-day expiration
  - Verifies token validity and extracts user context
  - Supports token refresh mechanism
  - Includes issuer and audience validation
- **Validates**: Requirements 2.2, 2.3, 2.4

#### WeChat Authentication Service (`src/services/wechat-auth.service.ts`)
- **Purpose**: Integrates with WeChat OAuth API for mini-program authentication
- **Features**:
  - Exchanges WeChat authorization code for session information
  - Validates WeChat user info structure
  - Creates customer metadata from WeChat user data
  - Handles WeChat API errors gracefully
- **Validates**: Requirements 2.1, 2.2

#### Authentication Service (`src/services/auth.service.ts`)
- **Purpose**: Orchestrates authentication flows for both WeChat and admin login
- **Features**:
  - WeChat mini-program authentication flow
  - Admin username/password authentication
  - Account lockout after 5 failed login attempts (30 minutes)
  - User creation and update for WeChat users
  - Password hashing with bcrypt
  - Token generation with user roles and permissions
- **Validates**: Requirements 1.2, 2.1, 2.2, 2.5, 2.6

#### RBAC Service (`src/services/rbac.service.ts`)
- **Purpose**: Manages role-based access control
- **Features**:
  - Three preset roles: Admin, Operations, Finance
  - Permission checking (exact match and wildcard)
  - Role assignment and removal
  - Support for multiple roles per user
  - Hierarchical permission structure (resource:action)
- **Validates**: Requirements 12.1, 12.2, 12.3, 12.4, 12.5, 12.6

### 2. Middleware

#### Authentication Middleware (`src/api/middlewares/authenticate.ts`)
- **Purpose**: Verifies JWT tokens and attaches user context to requests
- **Features**:
  - Token extraction from Authorization header
  - Token verification with error handling
  - User context attachment to request object
  - Optional authentication support
  - Internal user requirement check
- **Returns**: 401 for invalid/expired tokens

#### Authorization Middleware (`src/api/middlewares/authorize.ts`)
- **Purpose**: Checks user permissions for protected resources
- **Features**:
  - Single permission requirement
  - Any permission requirement (OR logic)
  - All permissions requirement (AND logic)
  - Role-based access control
- **Returns**: 403 for insufficient permissions

### 3. API Routes

#### Store Authentication Routes (`src/api/routes/store/auth.ts`)
- **Endpoints**:
  - `POST /store/auth/wechat` - WeChat mini-program authentication
  - `POST /store/auth/refresh` - Refresh access token
- **Features**:
  - Rate limiting (10 requests per minute)
  - Input validation
  - Comprehensive error handling
- **Validates**: Requirements 2.1, 2.2, 2.3, 2.4

#### Admin Authentication Routes (`src/api/routes/admin/auth.ts`)
- **Endpoints**:
  - `POST /admin/auth` - Admin login with email/password
  - `POST /admin/auth/refresh` - Refresh access token
- **Features**:
  - Rate limiting (5 requests per minute)
  - Account lockout detection
  - Access control for internal users only
  - Detailed error responses
- **Validates**: Requirements 2.5, 2.6

### 4. Type Definitions

Updated `src/types/index.ts` to include:
- `UserContext` - User authentication context with email field
- Token-related interfaces
- Authentication result types

## Testing

### Unit Tests

#### JWT Service Tests (`src/services/jwt.service.spec.ts`)
- Token generation and structure validation
- Token verification and error handling
- Token refresh functionality
- Token extraction from headers
- Expiration time validation
- Issuer and audience validation
- **Result**: All 30+ tests passing

#### WeChat Auth Service Tests (`src/services/wechat-auth.service.spec.ts`)
- User info validation (various scenarios)
- Customer metadata creation
- Configuration validation
- Edge case handling
- **Result**: All 20+ tests passing

#### RBAC Service Tests (`src/services/rbac.service.spec.ts`)
- Role retrieval for different user types
- Permission checking (exact and wildcard)
- Role assignment and removal
- Multiple role handling
- Permission deduplication
- **Result**: All 30+ tests passing

### Property-Based Tests

#### Authentication PBT (`src/services/auth.pbt.spec.ts`)
- **Property 1**: JWT Token Round-Trip Consistency
  - Validates that user context is preserved through token generation and verification
  - **Validates**: Property 10 (往返属性)
- **Property 2**: Token Uniqueness
  - Ensures different users get different tokens
- **Property 3**: Token Structure Validity
  - Validates JWT structure and required fields
  - **Validates**: Property 2 (JWT Token generation completeness)
- **Property 4**: Refresh Token Consistency
  - Ensures user context is preserved when refreshing tokens
- **Property 5**: Token Extraction Idempotence
  - Validates consistent token extraction
- **Property 6**: Invalid Token Rejection
  - Ensures invalid tokens are always rejected
- **Property 7**: Token Type Distinction
  - Validates access vs refresh token differentiation
- **Property 8**: Role and Permission Arrays
  - Ensures arrays are preserved without modification
- **Result**: All 8 property tests passing with 100 runs each

## API Usage Examples

### WeChat Authentication

```bash
# WeChat mini-program login
curl -X POST http://localhost:9000/store/auth/wechat \
  -H "Content-Type: application/json" \
  -d '{
    "code": "wx_auth_code_from_wechat",
    "userInfo": {
      "nickName": "张三",
      "avatarUrl": "https://example.com/avatar.jpg"
    }
  }'

# Response
{
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 604800,
    "user": {
      "id": "cus_123",
      "email": "wechat_openid123@weixin-shop.local",
      "nickname": "张三",
      "avatar": "https://example.com/avatar.jpg",
      "isInternal": false,
      "roles": []
    }
  }
}
```

### Admin Authentication

```bash
# Admin login
curl -X POST http://localhost:9000/admin/auth \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "secure_password"
  }'

# Response
{
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 604800,
    "user": {
      "id": "cus_456",
      "email": "admin@example.com",
      "nickname": "Admin User",
      "isInternal": true,
      "roles": ["Admin"]
    }
  }
}
```

### Token Refresh

```bash
# Refresh access token
curl -X POST http://localhost:9000/store/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }'

# Response
{
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "expiresIn": 604800
  }
}
```

### Using Authentication in Protected Routes

```typescript
import { Router } from "express";
import { authMiddleware } from "../middlewares/authenticate";
import { createAuthorizationMiddleware } from "../middlewares/authorize";

const router = Router();

// Require authentication
router.get(
  "/protected",
  authMiddleware.authenticate(),
  (req, res) => {
    res.json({ user: req.user });
  }
);

// Require internal user
router.get(
  "/admin-only",
  authMiddleware.authenticate(),
  authMiddleware.requireInternal(),
  (req, res) => {
    res.json({ message: "Admin access granted" });
  }
);

// Require specific permission
router.post(
  "/products",
  authMiddleware.authenticate(),
  authMiddleware.requireInternal(),
  authzMiddleware.requirePermission("products:write"),
  (req, res) => {
    // Create product
  }
);
```

## Security Features

### 1. JWT Token Security
- Tokens signed with secret key
- 7-day expiration for access tokens
- 30-day expiration for refresh tokens
- Issuer and audience validation
- Token type distinction (access vs refresh)

### 2. Password Security
- Bcrypt hashing with 10 salt rounds
- Passwords never stored in plain text
- Secure password comparison

### 3. Account Lockout
- 5 failed login attempts trigger lockout
- 30-minute lockout duration
- Automatic lockout expiration
- Clear error messages with remaining time

### 4. Rate Limiting
- WeChat auth: 10 requests per minute
- Admin auth: 5 requests per minute
- Prevents brute force attacks

### 5. Access Control
- Role-based permissions
- Wildcard permission support
- Internal user verification
- Permission checking at multiple levels

## RBAC Role Definitions

### Admin Role
- **Description**: Full system access with all permissions
- **Permissions**:
  - `products:*` - All product operations
  - `orders:*` - All order operations
  - `customers:*` - All customer operations
  - `marketing:*` - All marketing operations
  - `finance:*` - All finance operations
  - `settings:*` - All settings operations
  - `users:*` - All user management operations
  - `roles:*` - All role management operations

### Operations Role
- **Description**: Product, marketing, and order management
- **Permissions**:
  - `products:read`, `products:write`, `products:delete`
  - `orders:read`, `orders:write`, `orders:fulfill`
  - `marketing:read`, `marketing:write`
  - `customers:read`

### Finance Role
- **Description**: Order reconciliation and invoice management
- **Permissions**:
  - `orders:read`
  - `finance:read`, `finance:write`, `finance:export`
  - `customers:read`

## Configuration

### Environment Variables

Required environment variables in `.env`:

```env
# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
COOKIE_SECRET=your-super-secret-cookie-key-change-this-in-production

# WeChat Configuration
WECHAT_APP_ID=your_wechat_app_id
WECHAT_APP_SECRET=your_wechat_app_secret

# CORS Configuration
STORE_CORS=http://localhost:8000
ADMIN_CORS=http://localhost:7001,http://localhost:7000
```

## Dependencies Added

```json
{
  "dependencies": {
    "jsonwebtoken": "^9.0.2",
    "bcrypt": "^5.1.1",
    "axios": "^1.6.2"
  },
  "devDependencies": {
    "@types/jsonwebtoken": "^9.0.5",
    "@types/bcrypt": "^5.0.2"
  }
}
```

## Integration Points

### 1. Medusa Customer Service
- Uses Medusa's built-in `CustomerService` for user management
- Stores custom metadata (WeChat info, roles, internal flag)
- Leverages Medusa's customer model

### 2. Entity Manager
- Uses TypeORM's `EntityManager` for database operations
- Supports transactions for data consistency

### 3. Rate Limiter
- Integrates with existing rate limiter middleware
- Configurable limits per endpoint

## Error Handling

### Authentication Errors
- `UNAUTHORIZED` (401): Missing or invalid token
- `TOKEN_EXPIRED` (401): Token has expired
- `INVALID_TOKEN` (401): Malformed token
- `AUTHENTICATION_FAILED` (400): Invalid credentials
- `ACCOUNT_LOCKED` (429): Too many failed attempts
- `ACCESS_DENIED` (403): Non-internal user accessing admin
- `ACCOUNT_DISABLED` (403): Account is disabled

### Authorization Errors
- `FORBIDDEN` (403): Insufficient permissions
- Includes required permission in error details

## Future Enhancements

1. **Redis Integration for Login Attempts**
   - Currently uses in-memory storage
   - Should migrate to Redis for distributed systems

2. **Refresh Token Rotation**
   - Implement token rotation for enhanced security
   - Store refresh tokens in database

3. **Multi-Factor Authentication**
   - Add SMS or TOTP-based 2FA
   - Especially for admin accounts

4. **Audit Logging**
   - Log all authentication attempts
   - Track permission checks

5. **Session Management**
   - Track active sessions
   - Support session revocation

## Testing Summary

- **Total Unit Tests**: 80+ tests
- **Total Property Tests**: 8 properties with 100 runs each
- **Test Coverage**: Core authentication logic fully covered
- **All Tests Passing**: ✅

## Compliance

This implementation validates the following requirements from the specification:

- ✅ Requirement 1.2: User identity management with JWT tokens
- ✅ Requirement 2.1: WeChat authorization login
- ✅ Requirement 2.2: User record creation and JWT token generation
- ✅ Requirement 2.3: JWT token 7-day expiration
- ✅ Requirement 2.4: Token expiration handling
- ✅ Requirement 2.5: Admin username/password login
- ✅ Requirement 2.6: Account lockout after 5 failed attempts
- ✅ Requirement 12.1: RBAC implementation
- ✅ Requirement 12.2: Role creation with permissions
- ✅ Requirement 12.3: Three preset roles (Admin, Operations, Finance)
- ✅ Requirement 12.4: Role permission assignment
- ✅ Requirement 12.5: Permission checking for operations
- ✅ Requirement 12.6: 403 error for insufficient permissions

## Conclusion

The user authentication and authorization system has been successfully implemented with comprehensive testing. The system provides secure, scalable authentication for both WeChat mini-program users and admin portal users, with robust role-based access control and proper error handling.

All unit tests and property-based tests are passing, validating the correctness of the implementation according to the specification requirements.
