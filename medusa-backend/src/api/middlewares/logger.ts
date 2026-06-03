/**
 * Request Logger Middleware
 * 
 * Logs incoming HTTP requests for debugging and monitoring.
 */

import { Request, Response, NextFunction } from "express";

export interface LoggerOptions {
  enabled?: boolean;
  logLevel?: "info" | "debug" | "warn" | "error";
}

/**
 * Request logger middleware
 * 
 * Logs request method, URL, status code, and response time.
 */
export const requestLogger = (options: LoggerOptions = {}) => {
  const { enabled = true, logLevel = "info" } = options;

  return (req: Request, res: Response, next: NextFunction): void => {
    if (!enabled || process.env.NODE_ENV === "test") {
      next();
      return;
    }

    const startTime = Date.now();

    // Log request
    console.log(`[${logLevel.toUpperCase()}] ${req.method} ${req.url}`);

    // Log response when finished
    res.on("finish", () => {
      const duration = Date.now() - startTime;
      const statusCode = res.statusCode;
      const statusColor = getStatusColor(statusCode);

      console.log(
        `[${logLevel.toUpperCase()}] ${req.method} ${req.url} ${statusColor}${statusCode}\x1b[0m ${duration}ms`
      );
    });

    next();
  };
};

/**
 * Get ANSI color code based on HTTP status code
 */
function getStatusColor(statusCode: number): string {
  if (statusCode >= 500) return "\x1b[31m"; // Red
  if (statusCode >= 400) return "\x1b[33m"; // Yellow
  if (statusCode >= 300) return "\x1b[36m"; // Cyan
  if (statusCode >= 200) return "\x1b[32m"; // Green
  return "\x1b[0m"; // Reset
}
