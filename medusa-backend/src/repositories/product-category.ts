/**
 * Product Category Repository
 * 
 * Custom repository for product category queries with hierarchical support.
 */

import { dataSource } from "@medusajs/medusa/dist/loaders/database";
import { ProductCategory } from "../models/product-category";
import { CategoryFilters } from "../types/product";

export const ProductCategoryRepository = dataSource
  .getRepository(ProductCategory)
  .extend({
    /**
     * Find categories with filters
     */
    async findWithFilters(
      filters: CategoryFilters,
      options?: {
        limit?: number;
        offset?: number;
      }
    ): Promise<[ProductCategory[], number]> {
      const qb = this.createQueryBuilder("category")
        .leftJoinAndSelect("category.parent_category", "parent")
        .leftJoinAndSelect("category.category_children", "children");

      // Apply filters
      if (filters.parent_category_id !== undefined) {
        if (filters.parent_category_id === null) {
          qb.andWhere("category.parent_category_id IS NULL");
        } else {
          qb.andWhere("category.parent_category_id = :parentId", {
            parentId: filters.parent_category_id,
          });
        }
      }

      if (filters.is_active !== undefined) {
        qb.andWhere("category.is_active = :isActive", {
          isActive: filters.is_active,
        });
      }

      if (filters.q) {
        qb.andWhere(
          "(category.name LIKE :search OR category.description LIKE :search)",
          { search: `%${filters.q}%` }
        );
      }

      // Apply sorting
      qb.orderBy("category.sort_order", "ASC").addOrderBy(
        "category.name",
        "ASC"
      );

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
     * Find root categories (no parent)
     */
    async findRootCategories(): Promise<ProductCategory[]> {
      return this.createQueryBuilder("category")
        .leftJoinAndSelect("category.category_children", "children")
        .where("category.parent_category_id IS NULL")
        .andWhere("category.is_active = :isActive", { isActive: true })
        .orderBy("category.sort_order", "ASC")
        .getMany();
    },

    /**
     * Find categories by parent
     */
    async findByParent(parentId: string): Promise<ProductCategory[]> {
      return this.createQueryBuilder("category")
        .where("category.parent_category_id = :parentId", { parentId })
        .andWhere("category.is_active = :isActive", { isActive: true })
        .orderBy("category.sort_order", "ASC")
        .getMany();
    },
  });
