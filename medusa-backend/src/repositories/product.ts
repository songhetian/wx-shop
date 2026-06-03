/**
 * Product Repository
 * 
 * Custom repository for product queries with visibility filtering
 * and user context awareness.
 */

import { dataSource } from "@medusajs/medusa/dist/loaders/database";
import { Product } from "../models/product";
import { ProductVisibility } from "../models/product";
import { UserContext } from "../types";
import { ProductFilters } from "../types/product";

export const ProductRepository = dataSource.getRepository(Product).extend({
  /**
   * Find products by visibility based on user context
   */
  async findByVisibility(
    visibilities: ProductVisibility[],
    userContext: UserContext
  ): Promise<Product[]> {
    const qb = this.createQueryBuilder("product")
      .leftJoinAndSelect("product.variants", "variants")
      .leftJoinAndSelect("product.categories", "categories")
      .where("product.visibility IN (:...visibilities)", { visibilities })
      .andWhere("product.status = :status", { status: "published" });

    return qb.getMany();
  },

  /**
   * Find products with filters and user context
   */
  async findWithFilters(
    filters: ProductFilters,
    userContext: UserContext,
    options?: {
      limit?: number;
      offset?: number;
      sortBy?: string;
      sortOrder?: "ASC" | "DESC";
    }
  ): Promise<[Product[], number]> {
    const qb = this.createQueryBuilder("product")
      .leftJoinAndSelect("product.variants", "variants")
      .leftJoinAndSelect("product.categories", "categories");

    // Apply visibility filter based on user context
    if (userContext.isInternal) {
      // Internal users can see public and internal products
      qb.andWhere("product.visibility IN (:...visibilities)", {
        visibilities: [ProductVisibility.PUBLIC, ProductVisibility.INTERNAL],
      });
    } else {
      // External users can only see public products
      qb.andWhere("product.visibility = :visibility", {
        visibility: ProductVisibility.PUBLIC,
      });
    }

    // Apply additional filters
    if (filters.status && filters.status.length > 0) {
      qb.andWhere("product.status IN (:...statuses)", {
        statuses: filters.status,
      });
    }

    if (filters.category_id && filters.category_id.length > 0) {
      qb.andWhere("categories.id IN (:...categoryIds)", {
        categoryIds: filters.category_id,
      });
    }

    if (filters.q) {
      qb.andWhere(
        "(product.title LIKE :search OR product.description LIKE :search)",
        { search: `%${filters.q}%` }
      );
    }

    if (filters.is_featured !== undefined) {
      qb.andWhere("JSON_EXTRACT(product.custom_metadata, '$.featured') = :featured", {
        featured: filters.is_featured,
      });
    }

    // Apply sorting
    const sortBy = options?.sortBy || "created_at";
    const sortOrder = options?.sortOrder || "DESC";
    qb.orderBy(`product.${sortBy}`, sortOrder);

    // Apply pagination
    if (options?.limit) {
      qb.take(options.limit);
    }
    if (options?.offset) {
      qb.skip(options.offset);
    }

    return qb.getManyAndCount();
  },

  /**
   * Find products by category
   */
  async findByCategory(categoryId: string): Promise<Product[]> {
    return this.createQueryBuilder("product")
      .leftJoinAndSelect("product.variants", "variants")
      .leftJoinAndSelect("product.categories", "categories")
      .where("categories.id = :categoryId", { categoryId })
      .andWhere("product.status = :status", { status: "published" })
      .getMany();
  },

  /**
   * Search products by query
   */
  async searchProducts(
    query: string,
    userContext: UserContext,
    options?: {
      limit?: number;
      offset?: number;
    }
  ): Promise<[Product[], number]> {
    const qb = this.createQueryBuilder("product")
      .leftJoinAndSelect("product.variants", "variants")
      .leftJoinAndSelect("product.categories", "categories")
      .where(
        "(product.title LIKE :search OR product.description LIKE :search)",
        { search: `%${query}%` }
      )
      .andWhere("product.status = :status", { status: "published" });

    // Apply visibility filter based on user context
    if (userContext.isInternal) {
      qb.andWhere("product.visibility IN (:...visibilities)", {
        visibilities: [ProductVisibility.PUBLIC, ProductVisibility.INTERNAL],
      });
    } else {
      qb.andWhere("product.visibility = :visibility", {
        visibility: ProductVisibility.PUBLIC,
      });
    }

    // Apply pagination
    if (options?.limit) {
      qb.take(options.limit);
    }
    if (options?.offset) {
      qb.skip(options.offset);
    }

    return qb.getManyAndCount();
  },
});
