/**
 * Product Category Service
 * 
 * Business logic for product category management including hierarchical
 * category operations and sorting.
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { ProductCategory } from "../models/product-category";
import { ProductCategoryRepository } from "../repositories/product-category";
import {
  CreateCategoryDto,
  UpdateCategoryDto,
  CategoryFilters,
} from "../types/product";
import { EntityManager } from "typeorm";

type InjectedDependencies = {
  manager: EntityManager;
  productCategoryRepository: typeof ProductCategoryRepository;
};

class ProductCategoryService extends TransactionBaseService {
  protected productCategoryRepository_: typeof ProductCategoryRepository;

  constructor(container: InjectedDependencies) {
    super(container);
    this.productCategoryRepository_ = container.productCategoryRepository;
  }

  /**
   * Create a new category
   */
  async createCategory(data: CreateCategoryDto): Promise<ProductCategory> {
    return this.atomicPhase_(async (manager): Promise<ProductCategory> => {
      const categoryRepo = manager.withRepository(
        this.productCategoryRepository_
      );

      const category = categoryRepo.create({
        name: data.name,
        handle: data.handle,
        parent_category_id: data.parent_category_id,
        is_active: data.is_active ?? true,
        sort_order: data.sort_order ?? 0,
        icon_url: data.icon_url,
        metadata: {
          description: data.description,
          ...data.metadata,
        },
      } as any);

      return categoryRepo.save(category) as unknown as Promise<ProductCategory>;
    });
  }

  /**
   * Update a category
   */
  async updateCategory(
    id: string,
    data: UpdateCategoryDto
  ): Promise<ProductCategory> {
    return this.atomicPhase_(async (manager) => {
      const categoryRepo = manager.withRepository(
        this.productCategoryRepository_
      );

      const category = await categoryRepo.findOne({ where: { id } });
      if (!category) {
        throw new Error(`Category with id ${id} not found`);
      }

      Object.assign(category, data);

      return categoryRepo.save(category);
    });
  }

  /**
   * Get categories with filters
   */
  async getCategories(
    filters: CategoryFilters,
    options?: {
      limit?: number;
      offset?: number;
    }
  ): Promise<{ categories: ProductCategory[]; count: number }> {
    const categoryRepo = this.manager_.withRepository(
      this.productCategoryRepository_
    );

    const [categories, count] = await categoryRepo.findWithFilters(
      filters,
      options
    );

    return { categories, count };
  }

  /**
   * Get a single category by ID
   */
  async getCategory(id: string): Promise<ProductCategory> {
    const categoryRepo = this.manager_.withRepository(
      this.productCategoryRepository_
    );

    const category = await categoryRepo.findOne({
      where: { id },
      relations: ["parent_category", "category_children"],
    });

    if (!category) {
      throw new Error(`Category with id ${id} not found`);
    }

    return category;
  }

  /**
   * Delete a category
   */
  async deleteCategory(id: string): Promise<void> {
    return this.atomicPhase_(async (manager) => {
      const categoryRepo = manager.withRepository(
        this.productCategoryRepository_
      );

      const category = await categoryRepo.findOne({
        where: { id },
        relations: ["category_children"],
      });

      if (!category) {
        throw new Error(`Category with id ${id} not found`);
      }

      // Check if category has children
      const children = await categoryRepo.find({
        where: { parent_category_id: id },
      });
      
      if (children && children.length > 0) {
        throw new Error(
          "Cannot delete category with children. Delete children first."
        );
      }

      await categoryRepo.remove(category);
    });
  }

  /**
   * Get root categories
   */
  async getRootCategories(): Promise<ProductCategory[]> {
    const categoryRepo = this.manager_.withRepository(
      this.productCategoryRepository_
    );

    return categoryRepo.findRootCategories();
  }

  /**
   * Get categories by parent
   */
  async getCategoriesByParent(parentId: string): Promise<ProductCategory[]> {
    const categoryRepo = this.manager_.withRepository(
      this.productCategoryRepository_
    );

    return categoryRepo.findByParent(parentId);
  }

  /**
   * Update category sort order
   */
  async updateSortOrder(
    categoryIds: string[],
    sortOrders: number[]
  ): Promise<void> {
    if (categoryIds.length !== sortOrders.length) {
      throw new Error("Category IDs and sort orders must have the same length");
    }

    return this.atomicPhase_(async (manager) => {
      const categoryRepo = manager.withRepository(
        this.productCategoryRepository_
      );

      for (let i = 0; i < categoryIds.length; i++) {
        const category = await categoryRepo.findOne({
          where: { id: categoryIds[i] },
        });

        if (category) {
          category.sort_order = sortOrders[i];
          await categoryRepo.save(category);
        }
      }
    });
  }
}

export default ProductCategoryService;
