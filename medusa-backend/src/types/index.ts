/**
 * TypeScript Type Definitions
 * 
 * Common types and interfaces used across the application.
 */

/**
 * API Response wrapper
 */
export interface ApiResponse<T> {
  data: T;
  meta?: {
    count?: number;
    offset?: number;
    limit?: number;
  };
}

/**
 * API Error response
 */
export interface ApiError {
  code: string;
  message: string;
  details?: any;
}

/**
 * User context for authentication
 */
export interface UserContext {
  userId: string;
  email?: string;
  isInternal: boolean;
  roles: string[];
  permissions: string[];
}

/**
 * Pagination options
 */
export interface PaginationOptions {
  limit?: number;
  offset?: number;
}

/**
 * Sort options
 */
export interface SortOptions {
  field: string;
  order: "ASC" | "DESC";
}

/**
 * Filter options
 */
export interface FilterOptions {
  [key: string]: any;
}

/**
 * Query options combining pagination, sorting, and filtering
 */
export interface QueryOptions {
  pagination?: PaginationOptions;
  sort?: SortOptions;
  filters?: FilterOptions;
}

// Export product types
export * from "./product";
