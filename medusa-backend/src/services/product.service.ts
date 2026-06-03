/**
 * Product Service
 * 
 * Business logic for product management including CRUD operations,
 * visibility filtering, and batch operations.
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { Product } from "../models/product";
import { ProductRepository } from "../repositories/product";
import { ProductCategoryRepository } from "../repositories/product-category";
import {
  CreateProductDto,
  UpdateProductDto,
  ProductFilters,
  BatchOperationRequest,
  BatchOperationResult,
  BatchOperationType,
} from "../types/product";
import { UserContext } from "../types";
import { EntityManager } from "typeorm";

type InjectedDependencies = {
  manager: EntityManager;
  productRepository: typeof ProductRepository;
  productCategoryRepository: typeof ProductCategoryRepository;
};

class ProductService extends TransactionBaseService {
  protected productRepository_: typeof ProductRepository;
  protected productCategoryRepository_: typeof ProductCategoryRepository;

  constructor(container: InjectedDependencies) {
    super(container);
    this.productRepository_ = container.productRepository;
    this.productCategoryRepository_ = container.productCategoryRepository;
  }

  /**
   * Create a new product
   * Note: This is a simplified implementation. Full integration with Medusa's
   * product service will be needed for complete variant and category management.
   */
  async createProduct(
    data: CreateProductDto,
    userContext: UserContext
  ): Promise<Product> {
    return this.atomicPhase_(async (manager): Promise<Product> => {
      const productRepo = manager.withRepository(this.productRepository_);

      // Create product with custom fields
      const product = productRepo.create({
        title: data.title,
        subtitle: data.subtitle,
        description: data.description,
        handle: data.handle,
        thumbnail: data.thumbnail,
        images: data.images,
        visibility: data.visibility,
        status: data.status || "draft",
        metadata: data.metadata,
        custom_metadata: data.custom_metadata,
      } as any);

      const savedProduct = await productRepo.save(product);

      // TODO: Handle variants and categories
      // This will be implemented with Medusa's product service integration

      return savedProduct as unknown as Product;
    });
  }

  /**
   * Update a product
   */
  async updateProduct(
    id: string,
    data: UpdateProductDto,
    userContext: UserContext
  ): Promise<Product> {
    return this.atomicPhase_(async (manager) => {
      const productRepo = manager.withRepository(this.productRepository_);

      const product = await productRepo.findOne({ where: { id } });
      if (!product) {
        throw new Error(`Product with id ${id} not found`);
      }

      // Update fields
      Object.assign(product, data);

      return productRepo.save(product);
    });
  }

  /**
   * Get products with filters and user context
   */
  async getProducts(
    filters: ProductFilters,
    userContext: UserContext,
    options?: {
      limit?: number;
      offset?: number;
      sortBy?: string;
      sortOrder?: "ASC" | "DESC";
    }
  ): Promise<{ products: Product[]; count: number }> {
    const productRepo = this.manager_.withRepository(this.productRepository_);

    const [products, count] = await productRepo.findWithFilters(
      filters,
      userContext,
      options
    );

    return { products, count };
  }

  /**
   * Get a single product by ID
   */
  async getProduct(id: string, userContext: UserContext): Promise<Product> {
    const productRepo = this.manager_.withRepository(this.productRepository_);

    const product = await productRepo.findOne({
      where: { id },
      relations: ["variants", "categories"],
    });

    if (!product) {
      throw new Error(`Product with id ${id} not found`);
    }

    // Check visibility permissions
    if (
      product.visibility === "internal" &&
      !userContext.isInternal
    ) {
      throw new Error("Unauthorized access to internal product");
    }

    if (product.visibility === "private") {
      const hasAdminRole = userContext.roles.includes("admin");
      if (!hasAdminRole) {
        throw new Error("Unauthorized access to private product");
      }
    }

    return product;
  }

  /**
   * Delete a product
   */
  async deleteProduct(id: string, userContext: UserContext): Promise<void> {
    return this.atomicPhase_(async (manager) => {
      const productRepo = manager.withRepository(this.productRepository_);

      const product = await productRepo.findOne({ where: { id } });
      if (!product) {
        throw new Error(`Product with id ${id} not found`);
      }

      await productRepo.remove(product);
    });
  }

  /**
   * Batch operations on products
   */
  async batchOperation(
    request: BatchOperationRequest,
    userContext: UserContext
  ): Promise<BatchOperationResult> {
    const result: BatchOperationResult = {
      success: 0,
      failed: 0,
      errors: [],
    };

    return this.atomicPhase_(async (manager) => {
      const productRepo = manager.withRepository(this.productRepository_);

      for (const productId of request.product_ids) {
        try {
          const product = await productRepo.findOne({
            where: { id: productId },
          });

          if (!product) {
            result.failed++;
            result.errors?.push({
              product_id: productId,
              error: "Product not found",
            });
            continue;
          }

          switch (request.operation) {
            case BatchOperationType.PUBLISH:
              product.status = "published" as any;
              break;

            case BatchOperationType.UNPUBLISH:
              product.status = "draft" as any;
              break;

            case BatchOperationType.UPDATE_PRICE:
              // TODO: Update variant prices
              break;

            case BatchOperationType.UPDATE_INVENTORY:
              // TODO: Update variant inventory
              break;

            case BatchOperationType.DELETE:
              await productRepo.remove(product);
              result.success++;
              continue;
          }

          await productRepo.save(product);
          result.success++;
        } catch (error: any) {
          result.failed++;
          result.errors?.push({
            product_id: productId,
            error: (error as Error).message,
          });
        }
      }

      return result;
    });
  }

  /**
   * Search products
   */
  async searchProducts(
    query: string,
    userContext: UserContext,
    options?: {
      limit?: number;
      offset?: number;
    }
  ): Promise<{ products: Product[]; count: number }> {
    const productRepo = this.manager_.withRepository(this.productRepository_);

    const [products, count] = await productRepo.searchProducts(
      query,
      userContext,
      options
    );

    return { products, count };
  }
}

export default ProductService;
