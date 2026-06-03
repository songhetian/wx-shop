# Authentication & Authorization Developer Guide

## Quick Start

### 1. WeChat Mini-Program Authentication

```typescript
// In your mini-program
wx.login({
  success: (res) => {
    if (res.code) {
      // Get user info
      wx.getUserProfile({
        desc: 'Login to shop',
        success: (userRes) => {
          // Call backend
          fetch('http://localhost:9000/store/auth/wechat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              code: res.code,
              userInfo: {
                nickName: userRes.userInfo.nickName,
                avatarUrl: userRes.userInfo.avatarUrl
              }
            })
          })
          .then(res => res.json())
          .then(data => {
            // Store tokens
            wx.setStorageSync('accessToken', data.data.accessToken);
            wx.setStorageSync('refreshToken', data.data.refreshToken);
          });
        }
      });
    }
  }
});
```

### 2. Admin Portal Authentication

```typescript
// In your admin portal
async function login(email: string, password: string) {
  const response = await fetch('http://localhost:9000/admin/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });

  const data = await response.json();

  if (response.ok) {
    // Store tokens
    localStorage.setItem('accessToken', data.data.accessToken);
    localStorage.setItem('refreshToken', data.data.refreshToken);
    return data.data.user;
  } else {
    throw new Error(data.error.message);
  }
}
```

### 3. Making Authenticated Requests

```typescript
// Add token to requests
async function fetchProtectedResource() {
  const token = localStorage.getItem('accessToken');

  const response = await fetch('http://localhost:9000/admin/products', {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  });

  if (response.status === 401) {
    // Token expired, refresh it
    await refreshToken();
    // Retry request
    return fetchProtectedResource();
  }

  return response.json();
}
```

### 4. Token Refresh

```typescript
async function refreshToken() {
  const refreshToken = localStorage.getItem('refreshToken');

  const response = await fetch('http://localhost:9000/admin/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken })
  });

  const data = await response.json();

  if (response.ok) {
    localStorage.setItem('accessToken', data.data.accessToken);
    localStorage.setItem('refreshToken', data.data.refreshToken);
  } else {
    // Refresh failed, redirect to login
    window.location.href = '/login';
  }
}
```

## Protecting Routes

### Basic Authentication

```typescript
import { Router } from "express";
import { authMiddleware } from "../middlewares/authenticate";

const router = Router();

// Require authentication
router.get(
  "/profile",
  authMiddleware.authenticate(),
  (req, res) => {
    res.json({ user: req.user });
  }
);
```

### Internal User Only

```typescript
// Require internal user (admin portal)
router.get(
  "/admin/dashboard",
  authMiddleware.authenticate(),
  authMiddleware.requireInternal(),
  (req, res) => {
    res.json({ message: "Welcome to admin dashboard" });
  }
);
```

### Permission-Based Access

```typescript
import { createAuthorizationMiddleware } from "../middlewares/authorize";

// Get RBAC service from container
const rbacService = container.resolve("rbacService");
const authzMiddleware = createAuthorizationMiddleware(rbacService);

// Require specific permission
router.post(
  "/admin/products",
  authMiddleware.authenticate(),
  authMiddleware.requireInternal(),
  authzMiddleware.requirePermission("products:write"),
  async (req, res) => {
    // Create product
  }
);

// Require any of multiple permissions
router.get(
  "/admin/reports",
  authMiddleware.authenticate(),
  authMiddleware.requireInternal(),
  authzMiddleware.requireAnyPermission(["finance:read", "orders:read"]),
  async (req, res) => {
    // View reports
  }
);

// Require all permissions
router.post(
  "/admin/bulk-operations",
  authMiddleware.authenticate(),
  authMiddleware.requireInternal(),
  authzMiddleware.requireAllPermissions(["products:write", "orders:write"]),
  async (req, res) => {
    // Perform bulk operation
  }
);
```

### Optional Authentication

```typescript
// Attach user if authenticated, but don't require it
router.get(
  "/products",
  authMiddleware.optionalAuth(),
  async (req, res) => {
    // req.user will be present if authenticated
    const isInternal = req.user?.isInternal || false;

    // Filter products based on user type
    const products = await getProducts(isInternal);
    res.json({ products });
  }
);
```

## Working with User Context

```typescript
// Access user context in route handlers
router.get("/me", authMiddleware.authenticate(), (req, res) => {
  const user = req.user;

  res.json({
    userId: user.userId,
    email: user.email,
    isInternal: user.isInternal,
    roles: user.roles,
    permissions: user.permissions
  });
});

// Check permissions programmatically
router.post("/custom-action", authMiddleware.authenticate(), async (req, res) => {
  const rbacService = container.resolve("rbacService");

  const canPerformAction = await rbacService.hasPermission(
    req.user.userId,
    "custom:action"
  );

  if (!canPerformAction) {
    return res.status(403).json({
      error: {
        code: "FORBIDDEN",
        message: "You don't have permission to perform this action"
      }
    });
  }

  // Perform action
});
```

## Managing Roles

### Assign Role to User

```typescript
const rbacService = container.resolve("rbacService");

// Assign Admin role
await rbacService.assignRole("user_123", "Admin");

// Assign multiple roles
await rbacService.assignRole("user_123", "Operations");
await rbacService.assignRole("user_123", "Finance");
```

### Remove Role from User

```typescript
await rbacService.removeRole("user_123", "Operations");
```

### Check User Roles

```typescript
const roles = await rbacService.getUserRoles("user_123");
console.log(roles.map(r => r.name)); // ["Admin", "Finance"]
```

### Check User Permissions

```typescript
const permissions = await rbacService.getUserPermissions("user_123");
console.log(permissions.map(p => p.name));
// ["products:*", "orders:*", "customers:*", ...]
```

## Creating Admin Users

```typescript
import { AuthService } from "../services/auth.service";

// Hash password
const passwordHash = await AuthService.hashPassword("secure_password");

// Create admin user
const customer = await customerService.create({
  email: "admin@example.com",
  metadata: {
    is_internal: true,
    status: "active",
    password_hash: passwordHash,
    roles: ["Admin"],
    nickname: "Admin User"
  }
});
```

## Error Handling

### Handle Authentication Errors

```typescript
try {
  const result = await authService.adminLogin(email, password);
  // Success
} catch (error) {
  if (error.message.includes("Account is locked")) {
    // Show lockout message with remaining time
    showError(error.message);
  } else if (error.message.includes("Access denied")) {
    // User is not internal
    showError("You don't have access to the admin portal");
  } else if (error.message.includes("Account is disabled")) {
    // Account disabled
    showError("Your account has been disabled");
  } else {
    // Invalid credentials
    showError("Invalid email or password");
  }
}
```

### Handle Token Errors

```typescript
async function makeRequest(url: string) {
  try {
    const response = await fetch(url, {
      headers: {
        'Authorization': `Bearer ${getAccessToken()}`
      }
    });

    if (response.status === 401) {
      const error = await response.json();

      if (error.error.code === 'TOKEN_EXPIRED') {
        // Refresh token
        await refreshToken();
        return makeRequest(url); // Retry
      } else {
        // Invalid token, redirect to login
        redirectToLogin();
      }
    }

    return response.json();
  } catch (error) {
    console.error('Request failed:', error);
    throw error;
  }
}
```

## Testing Authentication

### Unit Test Example

```typescript
import { JwtService } from "../services/jwt.service";

describe("Authentication", () => {
  it("should authenticate user with valid token", () => {
    const jwtService = new JwtService();

    const userContext = {
      userId: "user_123",
      email: "test@example.com",
      isInternal: false,
      roles: [],
      permissions: []
    };

    const { accessToken } = jwtService.generateTokenPair(userContext);
    const decoded = jwtService.verifyToken(accessToken);

    expect(decoded.userId).toBe(userContext.userId);
  });
});
```

### Integration Test Example

```typescript
import request from "supertest";
import { app } from "../app";

describe("POST /admin/auth", () => {
  it("should login admin user", async () => {
    const response = await request(app)
      .post("/admin/auth")
      .send({
        email: "admin@example.com",
        password: "password123"
      });

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveProperty("accessToken");
    expect(response.body.data.user.isInternal).toBe(true);
  });

  it("should reject invalid credentials", async () => {
    const response = await request(app)
      .post("/admin/auth")
      .send({
        email: "admin@example.com",
        password: "wrong_password"
      });

    expect(response.status).toBe(401);
  });
});
```

## Best Practices

### 1. Token Storage

**Mini-Program:**
```typescript
// Use wx.setStorageSync for tokens
wx.setStorageSync('accessToken', token);

// Clear on logout
wx.removeStorageSync('accessToken');
wx.removeStorageSync('refreshToken');
```

**Web Admin:**
```typescript
// Use localStorage for tokens
localStorage.setItem('accessToken', token);

// Clear on logout
localStorage.removeItem('accessToken');
localStorage.removeItem('refreshToken');
```

### 2. Automatic Token Refresh

```typescript
// Axios interceptor example
axios.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;

    if (error.response.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const { data } = await axios.post('/admin/auth/refresh', {
          refreshToken: localStorage.getItem('refreshToken')
        });

        localStorage.setItem('accessToken', data.data.accessToken);
        localStorage.setItem('refreshToken', data.data.refreshToken);

        originalRequest.headers['Authorization'] = `Bearer ${data.data.accessToken}`;
        return axios(originalRequest);
      } catch (refreshError) {
        // Refresh failed, redirect to login
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);
```

### 3. Secure Password Requirements

```typescript
function validatePassword(password: string): boolean {
  // Minimum 8 characters
  if (password.length < 8) return false;

  // At least one uppercase letter
  if (!/[A-Z]/.test(password)) return false;

  // At least one lowercase letter
  if (!/[a-z]/.test(password)) return false;

  // At least one number
  if (!/[0-9]/.test(password)) return false;

  return true;
}
```

### 4. Rate Limiting Awareness

```typescript
// Handle rate limit errors
if (response.status === 429) {
  const retryAfter = response.headers.get('Retry-After');
  showError(`Too many requests. Please try again in ${retryAfter} seconds.`);
}
```

## Troubleshooting

### Token Expired Immediately

**Problem**: Token expires right after generation.

**Solution**: Check server time synchronization. JWT expiration is based on server time.

### WeChat Auth Fails

**Problem**: WeChat authentication returns error.

**Solution**: 
1. Verify `WECHAT_APP_ID` and `WECHAT_APP_SECRET` in `.env`
2. Check WeChat authorization code is valid (expires after 5 minutes)
3. Ensure mini-program is properly configured in WeChat backend

### Account Locked

**Problem**: Admin account is locked after failed attempts.

**Solution**: Wait 30 minutes for automatic unlock, or clear login attempts programmatically.

### Permission Denied

**Problem**: User gets 403 error despite having role.

**Solution**: 
1. Check user's roles are properly assigned
2. Verify role has required permission
3. Check permission string format (resource:action)

## Security Checklist

- ✅ Use HTTPS in production
- ✅ Store JWT_SECRET securely (never commit to git)
- ✅ Implement token refresh before expiration
- ✅ Clear tokens on logout
- ✅ Validate all user inputs
- ✅ Use rate limiting on auth endpoints
- ✅ Hash passwords with bcrypt
- ✅ Implement account lockout
- ✅ Log authentication attempts
- ✅ Use secure password requirements
- ✅ Implement CORS properly
- ✅ Validate token issuer and audience

## Additional Resources

- [JWT.io](https://jwt.io/) - JWT debugger
- [WeChat Mini-Program Auth Docs](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/login.html)
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
