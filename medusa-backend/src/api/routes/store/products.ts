/**
 * Store Product Routes
 * 
 * API endpoints for product browsing in the store (mini-program).
 * Implements user identity-based visibility filtering.
 */

import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import ProductService from "../../../services/product.service";
import ProductCategoryService from "../../../services/product-category.service";
import { ProductFilters, CategoryFilters } from "../../../types/product";
import { UserContext } from "../../../types";

const router = Router();

/**
 * GET /store/products
 * List products with visibility filtering based on user identity
 */
router.get("/", authenticate(), async (req, res) => {
  try {
    const productService: ProductService = req.scope.resolve("productService");
    const userContext = req.user as any;

    const filters: ProductFilters = {
      category_id: req.query.category_id
        ? (req.query.category_id as string).split(",")
        : undefined,
      status: ["published"], // Only show published products in store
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
});

/**
 * GET /store/products/:id
 * Get a single product with visibility check
 */
router.get("/:id", authenticate(), async (req, res) => {
  try {
    const productService: ProductService = req.scope.resolve("productService");
    const userContext = req.user as any;

    const product = await productService.getProduct(
      req.params.id,
      userContext
    );

    // Only show published products in store
    if (product.status !== "published") {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Product not found",
        },
      });
    }

    res.json({
      data: {
        product,
      },
    });
  } catch (error: unknown) {
    const statusCode =
      (error as Error).message.includes("not found") ||
      (error as Error).message.includes("Unauthorized")
        ? 404
        : 500;
    res.status(statusCode).json({
      error: {
        code: statusCode === 404 ? "NOT_FOUND" : "INTERNAL_SERVER_ERROR",
        message:
          statusCode === 404 ? "Product not found" : (error as Error).message,
      },
    });
  }
});

/**
 * GET /store/products/search
 * Search products with visibility filtering
 */
router.get("/search", authenticate(), async (req, res) => {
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
});

/**
 * Category Routes
 */

/**
 * GET /store/products/categories
 * List active categories
 */
router.get("/categories", async (req, res) => {
  try {
    const categoryService: ProductCategoryService = req.scope.resolve(
      "productCategoryService"
    );

    const filters: CategoryFilters = {
      parent_category_id: req.query.parent_category_id as string,
      is_active: true, // Only show active categories in store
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
});

/**
 * GET /store/products/categories/root
 * Get root categories (for navigation)
 */
router.get("/categories/root", async (req, res) => {
  try {
    const categoryService: ProductCategoryService = req.scope.resolve(
      "productCategoryService"
    );

    const categories = await categoryService.getRootCategories();

    res.json({
      data: {
        categories,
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
});

/**
 * GET /store/products/categories/:id
 * Get a single category
 */
router.get("/categories/:id", async (req, res) => {
  try {
    const categoryService: ProductCategoryService = req.scope.resolve(
      "productCategoryService"
    );

    const category = await categoryService.getCategory(req.params.id);

    // Only show active categories in store
    if (!category.is_active) {
      return res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "Category not found",
        },
      });
    }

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
        message: statusCode === 404 ? "Category not found" : (error as Error).message,
      },
    });
  }
});

/**
 * GET /store/products/categories/:id/children
 * Get child categories
 */
router.get("/categories/:id/children", async (req, res) => {
  try {
    const categoryService: ProductCategoryService = req.scope.resolve(
      "productCategoryService"
    );

    const categories = await categoryService.getCategoriesByParent(
      req.params.id
    );

    res.json({
      data: {
        categories,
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
});

export default router;
