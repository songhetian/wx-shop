/**
 * Global Error Handler Middleware
 * 
 * Catches and processes all errors in the application,
 * providing consistent error responses.
 */

import { Request, Response, NextFunction } from "express";
import { MedusaError } from "medusa-core-utils";

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
  };
}

/**
 * Global error handler middleware
 * 
 * Processes different types of errors and returns appropriate HTTP responses.
 */
export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Log error for debugging
  console.error("[Error Handler]", {
    error: (error as Error).message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    timestamp: new Date().toISOString(),
  });

  // Handle Medusa errors
  if (error instanceof MedusaError) {
    const statusCode = getStatusCodeFromMedusaError(error);
    res.status(statusCode).json({
      error: {
        code: error.type,
        message: (error as Error).message,
        details: (error as any).code,
      },
    });
    return;
  }

  // Handle validation errors
  if (error.name === "ValidationError") {
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: (error as Error).message,
      },
    });
    return;
  }

  // Handle database errors
  if (error.name === "QueryFailedError") {
    res.status(500).json({
      error: {
        code: "DATABASE_ERROR",
        message: "数据库操作失败",
      },
    });
    return;
  }

  // Handle unknown errors
  res.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "服务器内部错误",
    },
  });
};

/**
 * Get HTTP status code from Medusa error type
 */
function getStatusCodeFromMedusaError(error: MedusaError): number {
  switch (error.type) {
    case MedusaError.Types.NOT_FOUND:
      return 404;
    case MedusaError.Types.INVALID_DATA:
    case MedusaError.Types.INVALID_ARGUMENT:
      return 400;
    case MedusaError.Types.UNAUTHORIZED:
      return 401;
    case MedusaError.Types.NOT_ALLOWED:
      return 403;
    case MedusaError.Types.DUPLICATE_ERROR:
      return 409;
    default:
      return 500;
  }
}
