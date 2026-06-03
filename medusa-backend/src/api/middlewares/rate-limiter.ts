/**
 * Rate Limiter Middleware
 * 
 * Implements rate limiting to protect against abuse and DDoS attacks.
 * Uses Redis for distributed rate limiting across multiple instances.
 */

import { Request, Response, NextFunction } from "express";

export interface RateLimiterOptions {
  windowMs?: number; // Time window in milliseconds
  maxRequests?: number; // Maximum requests per window
  message?: string; // Error message when limit exceeded
  skipSuccessfulRequests?: boolean;
  skipFailedRequests?: boolean;
}

/**
 * Rate limiter middleware (placeholder)
 * 
 * Full implementation with Redis will be added in Task 16.3.
 * For now, this is a simple in-memory implementation.
 */
export const rateLimiter = (options: RateLimiterOptions = {}) => {
  const {
    windowMs = 60000, // 1 minute
    maxRequests = 60,
    message = "请求过于频繁，请稍后再试",
  } = options;

  // Simple in-memory store (will be replaced with Redis)
  const requests = new Map<string, number[]>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = getClientKey(req);
    const now = Date.now();
    const windowStart = now - windowMs;

    // Get existing requests for this client
    let clientRequests = requests.get(key) || [];

    // Remove old requests outside the window
    clientRequests = clientRequests.filter((time) => time > windowStart);

    // Check if limit exceeded
    if (clientRequests.length >= maxRequests) {
      res.status(429).json({
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message,
          retryAfter: Math.ceil((clientRequests[0] + windowMs - now) / 1000),
        },
      });
      return;
    }

    // Add current request
    clientRequests.push(now);
    requests.set(key, clientRequests);

    // Set rate limit headers
    res.setHeader("X-RateLimit-Limit", maxRequests.toString());
    res.setHeader(
      "X-RateLimit-Remaining",
      (maxRequests - clientRequests.length).toString()
    );
    res.setHeader(
      "X-RateLimit-Reset",
      new Date(now + windowMs).toISOString()
    );

    next();
  };
};

/**
 * Get unique client identifier for rate limiting
 */
function getClientKey(req: Request): string {
  // Use IP address as key (can be enhanced with user ID later)
  return (
    req.ip ||
    req.headers["x-forwarded-for"]?.toString() ||
    req.socket.remoteAddress ||
    "unknown"
  );
}
