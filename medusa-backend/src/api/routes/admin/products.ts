/**
 * Admin Product Routes
 * 
 * API endpoints for product management in the admin portal.
 */

import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import { authorize } from "../../middlewares/authorize";
import ProductService from "../../../services/product.service";
import { ProductVisibility } from "../../../models/product";
import ProductCategoryService from "../../../services/product-category.service";
import {
  CreateProductDto,
  UpdateProductDto,
  ProductFilters,
  BatchOperationRequest,
  CreateCategoryDto,
  UpdateCategoryDto,
  CategoryFilters,
} from "../../../types/product";
import { UserContext } from "../../../types";

const router = Router();

/**
 * GET /admin/products
 * List products with filters
 */
router.get(
  "/",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const productService: ProductService = req.scope.resolve("productService");
      const userContext = req.user as any;

      const filters: ProductFilters = {
        visibility: req.query.visibility
          ? (req.query.visibility as string).split(",") as ProductVisibility[]
          : undefined,
        category_id: req.query.category_id
          ? (req.query.category_id as string).split(",")
          : undefined,
        status: req.query.status
          ? (req.query.status as string).split(",")
          : undefined,
        q: req.query.q as string,
        is_featured: req.query.is_featured
          ? req.query.is_featured === "true"
          : undefined,
      };

      const options = {
        limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
        sortBy: (req.query.sortBy as string) || "created_at",
        sortOrder: (req.query.sortOrder as "ASC" | "DESC") || "DESC",
      };

      const result = await productService.getProducts(
        filters,
        userContext,
        options
      );

      res.json({
        data: {
          products: result.products,
        },
        meta: {
          count: result.count,
          offset: options.offset,
          limit: options.limit,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * GET /admin/products/:id
 * Get a single product
 */
router.get(
  "/:id",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const productService: ProductService = req.scope.resolve("productService");
      const userContext = req.user as any;

      const product = await productService.getProduct(
        req.params.id,
        userContext
      );

      res.json({
        data: {
          product,
        },
      });
    } catch (error: unknown) {
      const statusCode = (error as Error).message.includes("not found") ? 404 : 500;
      res.status(statusCode).json({
        error: {
          code: statusCode === 404 ? "NOT_FOUND" : "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * POST /admin/products
 * Create a new product
 */
router.post(
  "/",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const productService: ProductService = req.scope.resolve("productService");
      const userContext = req.user as any;

      const data: CreateProductDto = req.body;

      const product = await productService.createProduct(data, userContext);

      res.status(201).json({
        data: {
          product,
        },
      });
    } catch (error: unknown) {
      res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * PUT /admin/products/:id
 * Update a product
 */
router.put(
  "/:id",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const productService: ProductService = req.scope.resolve("productService");
      const userContext = req.user as any;

      const data: UpdateProductDto = req.body;

      const product = await productService.updateProduct(
        req.params.id,
        data,
        userContext
      );

      res.json({
        data: {
          product,
        },
      });
    } catch (error: unknown) {
      const statusCode = (error as Error).message.includes("not found") ? 404 : 400;
      res.status(statusCode).json({
        error: {
          code: statusCode === 404 ? "NOT_FOUND" : "BAD_REQUEST",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * DELETE /admin/products/:id
 * Delete a product
 */
router.delete(
  "/:id",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const productService: ProductService = req.scope.resolve("productService");
      const userContext = req.user as any;

      await productService.deleteProduct(req.params.id, userContext);

      res.status(204).send();
    } catch (error: unknown) {
      const statusCode = (error as Error).message.includes("not found") ? 404 : 500;
      res.status(statusCode).json({
        error: {
          code: statusCode === 404 ? "NOT_FOUND" : "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * POST /admin/products/batch
 * Batch operations on products
 */
router.post(
  "/batch",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const productService: ProductService = req.scope.resolve("productService");
      const userContext = req.user as any;

      const request: BatchOperationRequest = req.body;

      const result = await productService.batchOperation(request, userContext);

      res.json({
        data: result,
      });
    } catch (error: unknown) {
      res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * GET /admin/products/search
 * Search products
 */
router.get(
  "/search",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const productService: ProductService = req.scope.resolve("productService");
      const userContext = req.user as any;

      const query = req.query.q as string;
      if (!query) {
        return res.status(400).json({
          error: {
            code: "BAD_REQUEST",
            message: "Search query is required",
          },
        });
      }

      const options = {
        limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
      };

      const result = await productService.searchProducts(
        query,
        userContext,
        options
      );

      res.json({
        data: {
          products: result.products,
        },
        meta: {
          count: result.count,
          offset: options.offset,
          limit: options.limit,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * Category Routes
 */

/**
 * GET /admin/products/categories
 * List categories
 */
router.get(
  "/categories",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const categoryService: ProductCategoryService = req.scope.resolve(
        "productCategoryService"
      );

      const filters: CategoryFilters = {
        parent_category_id: req.query.parent_category_id as string,
        is_active: req.query.is_active
          ? req.query.is_active === "true"
          : undefined,
        q: req.query.q as string,
      };

      const options = {
        limit: req.query.limit ? parseInt(req.query.limit as string) : 50,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
      };

      const result = await categoryService.getCategories(filters, options);

      res.json({
        data: {
          categories: result.categories,
        },
        meta: {
          count: result.count,
          offset: options.offset,
          limit: options.limit,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * GET /admin/products/categories/:id
 * Get a single category
 */
router.get(
  "/categories/:id",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const categoryService: ProductCategoryService = req.scope.resolve(
        "productCategoryService"
      );

      const category = await categoryService.getCategory(req.params.id);

      res.json({
        data: {
          category,
        },
      });
    } catch (error: unknown) {
      const statusCode = (error as Error).message.includes("not found") ? 404 : 500;
      res.status(statusCode).json({
        error: {
          code: statusCode === 404 ? "NOT_FOUND" : "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * POST /admin/products/categories
 * Create a new category
 */
router.post(
  "/categories",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const categoryService: ProductCategoryService = req.scope.resolve(
        "productCategoryService"
      );

      const data: CreateCategoryDto = req.body;

      const category = await categoryService.createCategory(data);

      res.status(201).json({
        data: {
          category,
        },
      });
    } catch (error: unknown) {
      res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * PUT /admin/products/categories/:id
 * Update a category
 */
router.put(
  "/categories/:id",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const categoryService: ProductCategoryService = req.scope.resolve(
        "productCategoryService"
      );

      const data: UpdateCategoryDto = req.body;

      const category = await categoryService.updateCategory(
        req.params.id,
        data
      );

      res.json({
        data: {
          category,
        },
      });
    } catch (error: unknown) {
      const statusCode = (error as Error).message.includes("not found") ? 404 : 400;
      res.status(statusCode).json({
        error: {
          code: statusCode === 404 ? "NOT_FOUND" : "BAD_REQUEST",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * DELETE /admin/products/categories/:id
 * Delete a category
 */
router.delete(
  "/categories/:id",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const categoryService: ProductCategoryService = req.scope.resolve(
        "productCategoryService"
      );

      await categoryService.deleteCategory(req.params.id);

      res.status(204).send();
    } catch (error: unknown) {
      const statusCode = (error as Error).message.includes("not found") ? 404 : 400;
      res.status(statusCode).json({
        error: {
          code: statusCode === 404 ? "NOT_FOUND" : "BAD_REQUEST",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * PUT /admin/products/categories/sort-order
 * Update category sort order
 */
router.put(
  "/categories/sort-order",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const categoryService: ProductCategoryService = req.scope.resolve(
        "productCategoryService"
      );

      const { category_ids, sort_orders } = req.body;

      if (!category_ids || !sort_orders) {
        return res.status(400).json({
          error: {
            code: "BAD_REQUEST",
            message: "category_ids and sort_orders are required",
          },
        });
      }

      await categoryService.updateSortOrder(category_ids, sort_orders);

      res.status(204).send();
    } catch (error: unknown) {
      res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: (error as Error).message,
        },
      });
    }
  }
);

export default router;
