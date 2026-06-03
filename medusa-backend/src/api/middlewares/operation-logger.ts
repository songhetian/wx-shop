/**
 * Operation Logger Middleware
 * 
 * Records all admin user operations to the operation_log table.
 * Captures operator information, operation details, IP address, and request metadata.
 * 
 * **Validates: Requirement 15.3**
 */

import { Request, Response, NextFunction } from "express";
import { OperationAction, OperationResource } from "../../models/operation-log";

export interface OperationLoggerOptions {
  enabled?: boolean;
  excludePaths?: string[];
  sanitizeFields?: string[];
}

/**
 * Extract IP address from request
 */
function getIpAddress(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (forwarded) {
    const ips = (forwarded as string).split(",");
    return ips[0].trim();
  }
  return req.ip || req.socket.remoteAddress || "unknown";
}

/**
 * Sanitize request body by removing sensitive fields
 */
function sanitizeRequestBody(
  body: any,
  sensitiveFields: string[] = ["password", "token", "secret", "api_key"]
): any {
  if (!body || typeof body !== "object") {
    return body;
  }

  const sanitized = { ...body };
  for (const field of sensitiveFields) {
    if (field in sanitized) {
      sanitized[field] = "***REDACTED***";
    }
  }

  return sanitized;
}

/**
 * Determine operation action from HTTP method and path
 */
function determineAction(method: string, path: string): OperationAction {
  const lowerPath = path.toLowerCase();

  if (lowerPath.includes("/login") || lowerPath.includes("/auth")) {
    return OperationAction.LOGIN;
  }
  if (lowerPath.includes("/logout")) {
    return OperationAction.LOGOUT;
  }
  if (lowerPath.includes("/batch-delete")) {
    return OperationAction.BATCH_DELETE;
  }
  if (lowerPath.includes("/batch-update") || lowerPath.includes("/batch")) {
    return OperationAction.BATCH_UPDATE;
  }
  if (lowerPath.includes("/export")) {
    return OperationAction.EXPORT;
  }
  if (lowerPath.includes("/import")) {
    return OperationAction.IMPORT;
  }

  switch (method.toUpperCase()) {
    case "POST":
      return OperationAction.CREATE;
    case "PUT":
    case "PATCH":
      return OperationAction.UPDATE;
    case "DELETE":
      return OperationAction.DELETE;
    default:
      return OperationAction.OTHER;
  }
}

/**
 * Determine resource type from path
 */
function determineResource(path: string): OperationResource {
  const lowerPath = path.toLowerCase();

  if (lowerPath.includes("/product")) return OperationResource.PRODUCT;
  if (lowerPath.includes("/order")) return OperationResource.ORDER;
  if (lowerPath.includes("/customer")) return OperationResource.CUSTOMER;
  if (lowerPath.includes("/coupon")) return OperationResource.COUPON;
  if (lowerPath.includes("/promotion")) return OperationResource.PROMOTION;
  if (lowerPath.includes("/shipping")) return OperationResource.SHIPPING_PROVIDER;
  if (lowerPath.includes("/return")) return OperationResource.RETURN;
  if (lowerPath.includes("/user")) return OperationResource.USER;
  if (lowerPath.includes("/role")) return OperationResource.ROLE;
  if (lowerPath.includes("/permission")) return OperationResource.PERMISSION;
  if (lowerPath.includes("/setting")) return OperationResource.SETTING;
  if (lowerPath.includes("/file")) return OperationResource.FILE;
  if (lowerPath.includes("/auth")) return OperationResource.AUTH;

  return OperationResource.OTHER;
}

/**
 * Generate operation description
 */
function generateDescription(
  action: OperationAction,
  resource: OperationResource,
  path: string,
  body?: any
): string {
  const actionMap: Record<OperationAction, string> = {
    [OperationAction.CREATE]: "创建",
    [OperationAction.UPDATE]: "更新",
    [OperationAction.DELETE]: "删除",
    [OperationAction.BATCH_UPDATE]: "批量更新",
    [OperationAction.BATCH_DELETE]: "批量删除",
    [OperationAction.EXPORT]: "导出",
    [OperationAction.IMPORT]: "导入",
    [OperationAction.LOGIN]: "登录",
    [OperationAction.LOGOUT]: "登出",
    [OperationAction.OTHER]: "操作",
  };

  const resourceMap: Record<OperationResource, string> = {
    [OperationResource.PRODUCT]: "商品",
    [OperationResource.ORDER]: "订单",
    [OperationResource.CUSTOMER]: "客户",
    [OperationResource.COUPON]: "优惠券",
    [OperationResource.PROMOTION]: "促销活动",
    [OperationResource.SHIPPING_PROVIDER]: "物流服务商",
    [OperationResource.RETURN]: "售后",
    [OperationResource.USER]: "用户",
    [OperationResource.ROLE]: "角色",
    [OperationResource.PERMISSION]: "权限",
    [OperationResource.SETTING]: "系统设置",
    [OperationResource.FILE]: "文件",
    [OperationResource.AUTH]: "认证",
    [OperationResource.OTHER]: "资源",
  };

  let description = `${actionMap[action]}${resourceMap[resource]}`;

  // Add more details if available
  if (body) {
    if (body.title) {
      description += `: ${body.title}`;
    } else if (body.name) {
      description += `: ${body.name}`;
    } else if (body.email) {
      description += `: ${body.email}`;
    }
  }

  return description;
}

/**
 * Operation logger middleware
 * 
 * Records admin operations to the database.
 * Should be applied to admin routes only.
 */
export const operationLogger = (options: OperationLoggerOptions = {}) => {
  const {
    enabled = true,
    excludePaths = ["/admin/auth/session", "/admin/operation-logs"],
    sanitizeFields = ["password", "token", "secret", "api_key"],
  } = options;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // Skip if disabled or in test environment
    if (!enabled || process.env.NODE_ENV === "test") {
      next();
      return;
    }

    // Skip excluded paths
    if (excludePaths.some((path) => req.path.includes(path))) {
      next();
      return;
    }

    // Skip GET requests (read operations)
    if (req.method === "GET") {
      next();
      return;
    }

    // Skip if no user is authenticated
    if (!req.user || !req.user.id) {
      next();
      return;
    }

    const startTime = Date.now();

    // Store original res.json to intercept response
    const originalJson = res.json.bind(res);

    res.json = function (body: any): Response {
      const duration = Date.now() - startTime;
      const statusCode = res.statusCode;
      const success = statusCode >= 200 && statusCode < 400;

      // Log operation asynchronously (don't block response)
      setImmediate(async () => {
        try {
          const operationLogService = req.scope.resolve("operationLogService");

          const action = determineAction(req.method, req.path);
          const resource = determineResource(req.path);
          const description = generateDescription(
            action,
            resource,
            req.path,
            req.body
          );

          await operationLogService.createLog({
            operator_id: req.user?.id || 'unknown',
            operator_name: req.user?.email || req.user?.id || 'unknown',
            action,
            resource,
            resource_id: req.params.id || null,
            description,
            method: req.method,
            path: req.path,
            ip_address: getIpAddress(req),
            user_agent: req.headers["user-agent"] || null,
            request_body: sanitizeRequestBody(req.body, sanitizeFields),
            status_code: statusCode,
            success,
            error_message: success ? null : body?.error?.message || null,
            duration_ms: duration,
            metadata: {
              query: req.query,
              params: req.params,
            },
          });
        } catch (error: unknown) {
          // Log error but don't fail the request
          console.error("Failed to log operation:", error);
        }
      });

      return originalJson(body);
    };

    next();
  };
};
