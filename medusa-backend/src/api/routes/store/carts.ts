/**
 * Store Cart Routes
 * 
 * API endpoints for shopping cart management in the store (mini-program).
 * Implements cart operations with Redis caching and real-time price calculation.
 */

import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import CartService from "../../../services/cart.service";
import { UserContext } from "../../../types";

const router = Router();

/**
 * GET /store/carts/:id
 * Get cart by ID
 */
router.get("/:id", authenticate(), async (req, res) => {
  try {
    const cartService: CartService = req.scope.resolve("cartService");
    const userContext = req.user as any;

    // Try to get from cache first
    let cart = await cartService.getCartFromCache(req.params.id);

    if (!cart) {
      // If not in cache, get from database
      cart = await cartService.getOrCreateCart(
        userContext.userId,
        userContext
      );
    }

    res.json({
      data: {
        cart,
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
 * POST /store/carts
 * Create or get cart for current user
 */
router.post("/", authenticate(), async (req, res) => {
  try {
    const cartService: CartService = req.scope.resolve("cartService");
    const userContext = req.user as any;

    const cart = await cartService.getOrCreateCart(
      userContext.userId,
      userContext
    );

    res.status(201).json({
      data: {
        cart,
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
 * POST /store/carts/:id/line-items
 * Add item to cart
 */
router.post("/:id/line-items", authenticate(), async (req, res) => {
  try {
    const cartService: CartService = req.scope.resolve("cartService");
    const userContext = req.user as any;

    const { variant_id, quantity } = req.body;

    if (!variant_id || !quantity) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "variant_id and quantity are required",
        },
      });
    }

    if (quantity <= 0) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "quantity must be greater than 0",
        },
      });
    }

    const cart = await cartService.addLineItem(
      req.params.id,
      { variant_id, quantity },
      userContext
    );

    res.json({
      data: {
        cart,
      },
    });
  } catch (error: unknown) {
    const statusCode = (error as Error).message.includes("not found")
      ? 404
      : (error as Error).message.includes("Insufficient inventory")
      ? 400
      : 500;

    res.status(statusCode).json({
      error: {
        code:
          statusCode === 404
            ? "NOT_FOUND"
            : statusCode === 400
            ? "INSUFFICIENT_INVENTORY"
            : "INTERNAL_SERVER_ERROR",
        message: (error as Error).message,
      },
    });
  }
});

/**
 * PUT /store/carts/:id/line-items/:item_id
 * Update cart item quantity
 */
router.put("/:id/line-items/:item_id", authenticate(), async (req, res) => {
  try {
    const cartService: CartService = req.scope.resolve("cartService");

    const { quantity } = req.body;

    if (quantity === undefined) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "quantity is required",
        },
      });
    }

    const cart = await cartService.updateLineItem(
      req.params.id,
      req.params.item_id,
      { quantity }
    );

    res.json({
      data: {
        cart,
      },
    });
  } catch (error: unknown) {
    const statusCode = (error as Error).message.includes("not found")
      ? 404
      : (error as Error).message.includes("Insufficient inventory")
      ? 400
      : 500;

    res.status(statusCode).json({
      error: {
        code:
          statusCode === 404
            ? "NOT_FOUND"
            : statusCode === 400
            ? "INSUFFICIENT_INVENTORY"
            : "INTERNAL_SERVER_ERROR",
        message: (error as Error).message,
      },
    });
  }
});

/**
 * DELETE /store/carts/:id/line-items/:item_id
 * Remove item from cart
 */
router.delete("/:id/line-items/:item_id", authenticate(), async (req, res) => {
  try {
    const cartService: CartService = req.scope.resolve("cartService");

    const cart = await cartService.removeLineItem(
      req.params.id,
      req.params.item_id
    );

    res.json({
      data: {
        cart,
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
});

/**
 * POST /store/carts/:id/line-items/:item_id/select
 * Toggle item selection for checkout
 */
router.post("/:id/line-items/:item_id/select", authenticate(), async (req, res) => {
  try {
    const cartService: CartService = req.scope.resolve("cartService");

    const { selected } = req.body;

    if (selected === undefined) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "selected is required",
        },
      });
    }

    const cart = await cartService.toggleItemSelection(
      req.params.id,
      req.params.item_id,
      selected
    );

    res.json({
      data: {
        cart,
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
});

/**
 * POST /store/carts/:id/complete
 * Complete cart and create order
 */
router.post("/:id/complete", authenticate(), async (req, res) => {
  try {
    const orderService = req.scope.resolve("orderService");
    const userContext = req.user as any;

    const { shipping_address } = req.body;

    if (!shipping_address) {
      return res.status(400).json({
        error: {
          code: "BAD_REQUEST",
          message: "shipping_address is required",
        },
      });
    }

    // Get idempotency key from header
    const idempotencyKey =
      req.headers["idempotency-key"] ||
      `${userContext.userId}-${Date.now()}`;

    const order = await orderService.createOrder(
      {
        cart_id: req.params.id,
        shipping_address,
        idempotency_key: idempotencyKey as string,
      },
      userContext
    );

    res.status(201).json({
      data: {
        order,
      },
    });
  } catch (error: unknown) {
    const statusCode = (error as Error).message.includes("not found")
      ? 404
      : (error as Error).message.includes("empty")
      ? 400
      : (error as Error).message.includes("Insufficient inventory")
      ? 400
      : 500;

    res.status(statusCode).json({
      error: {
        code:
          statusCode === 404
            ? "NOT_FOUND"
            : statusCode === 400
            ? "BAD_REQUEST"
            : "INTERNAL_SERVER_ERROR",
        message: (error as Error).message,
      },
    });
  }
});

export default router;
