/**
 * Product Type Definitions
 * 
 * Types and interfaces for product management.
 */

import { ProductVisibility } from "../models/product";

/**
 * Product filters for querying
 */
export interface ProductFilters {
  visibility?: ProductVisibility[];
  category_id?: string[];
  status?: string[];
  q?: string; // search query
  is_featured?: boolean;
}

/**
 * Product creation DTO
 */
export interface CreateProductDto {
  title: string;
  subtitle?: string;
  description?: string;
  handle?: string;
  thumbnail?: string;
  images?: string[];
  variants: CreateProductVariantDto[];
  categories?: { id: string }[];
  visibility?: ProductVisibility;
  status?: "draft" | "proposed" | "published" | "rejected";
  metadata?: Record<string, any>;
  custom_metadata?: {
    tags?: string[];
    featured?: boolean;
    sort_order?: number;
    [key: string]: any;
  };
}

/**
 * Product variant creation DTO
 */
export interface CreateProductVariantDto {
  title: string;
  sku?: string;
  barcode?: string;
  ean?: string;
  upc?: string;
  inventory_quantity?: number;
  allow_backorder?: boolean;
  manage_inventory?: boolean;
  prices: {
    amount: number;
    currency_code: string;
  }[];
  options?: {
    option_id: string;
    value: string;
  }[];
  metadata?: Record<string, any>;
}

/**
 * Product update DTO
 */
export interface UpdateProductDto {
  title?: string;
  subtitle?: string;
  description?: string;
  handle?: string;
  thumbnail?: string;
  images?: string[];
  visibility?: ProductVisibility;
  status?: "draft" | "proposed" | "published" | "rejected";
  metadata?: Record<string, any>;
  custom_metadata?: {
    tags?: string[];
    featured?: boolean;
    sort_order?: number;
    [key: string]: any;
  };
}

/**
 * Batch operation types
 */
export enum BatchOperationType {
  PUBLISH = "publish",
  UNPUBLISH = "unpublish",
  UPDATE_PRICE = "update_price",
  UPDATE_INVENTORY = "update_inventory",
  DELETE = "delete",
}

/**
 * Batch operation request
 */
export interface BatchOperationRequest {
  operation: BatchOperationType;
  product_ids: string[];
  data?: {
    price?: number;
    inventory_quantity?: number;
    [key: string]: any;
  };
}

/**
 * Batch operation result
 */
export interface BatchOperationResult {
  success: number;
  failed: number;
  errors?: {
    product_id: string;
    error: string;
  }[];
}

/**
 * Product category filters
 */
export interface CategoryFilters {
  parent_category_id?: string;
  is_active?: boolean;
  q?: string;
}

/**
 * Product category creation DTO
 */
export interface CreateCategoryDto {
  name: string;
  description?: string;
  handle?: string;
  parent_category_id?: string;
  is_active?: boolean;
  sort_order?: number;
  icon_url?: string;
  metadata?: Record<string, any>;
  custom_metadata?: {
    description?: string;
    banner_url?: string;
    [key: string]: any;
  };
}

/**
 * Product category update DTO
 */
export interface UpdateCategoryDto {
  name?: string;
  description?: string;
  handle?: string;
  parent_category_id?: string;
  is_active?: boolean;
  sort_order?: number;
  icon_url?: string;
  metadata?: Record<string, any>;
  custom_metadata?: {
    description?: string;
    banner_url?: string;
    [key: string]: any;
  };
}
