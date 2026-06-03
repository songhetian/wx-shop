/**
 * Cart Service
 * 
 * Handles shopping cart operations with Redis caching.
 * Implements real-time price calculation and 7-day TTL for cart data.
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager } from "typeorm";
import { Cart } from "../models/cart";
import { Product } from "../models/product";
import { UserContext } from "../types";
import Redis from "ioredis";

interface CartItem {
  variant_id: string;
  quantity: number;
  product_id?: string;
  title?: string;
  unit_price?: number;
}

interface CartTotals {
  original_total: number;
  discount_total: number;
  shipping_total: number;
  final_total: number;
  calculated_at: Date;
}

interface AddToCartDto {
  variant_id: string;
  quantity: number;
}

interface UpdateCartItemDto {
  quantity: number;
}

class CartService extends TransactionBaseService {
  private redis: Redis;
  private readonly CART_CACHE_TTL = 7 * 24 * 60 * 60; // 7 days in seconds

  constructor(container: any) {
    super(container);
    this.redis = container.redisClient;
  }

  /**
   * Get or create cart for customer
   */
  async getOrCreateCart(
    customerId: string,
    userContext: UserContext
  ): Promise<Cart> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const cartRepo = manager.getRepository(Cart);

      // Try to find existing active cart
      let cart = await cartRepo.findOne({
        where: {
          customer_id: customerId,
          completed_at: null as any,
        },
        relations: ["items", "items.variant", "items.variant.product"],
      });

      if (!cart) {
        // Create new cart
        cart = cartRepo.create({
          customer_id: customerId,
          email: userContext.email,
          region_id: process.env.DEFAULT_REGION_ID || "reg_01",
          selected_items: [],
          custom_metadata: {
            source: "mini-program",
          },
        });
        cart = await cartRepo.save(cart);
      }

      // Cache cart in Redis
      await this.cacheCart(cart);

      return cart;
    });
  }

  /**
   * Add item to cart
   */
  async addLineItem(
    cartId: string,
    data: AddToCartDto,
    userContext: UserContext
  ): Promise<Cart> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const cartRepo = manager.getRepository(Cart);
      const productRepo = manager.getRepository(Product);

      // Get cart
      const cart = await cartRepo.findOne({
        where: { id: cartId },
        relations: ["items", "items.variant", "items.variant.product"],
      });

      if (!cart) {
        throw new Error("Cart not found");
      }

      // Verify product exists and is accessible
      const variant = await manager
        .createQueryBuilder()
        .select("variant")
        .from("product_variant", "variant")
        .leftJoinAndSelect("variant.product", "product")
        .where("variant.id = :variantId", { variantId: data.variant_id })
        .getOne();

      if (!variant) {
        throw new Error("Product variant not found");
      }

      // Check inventory
      if (variant.inventory_quantity < data.quantity) {
        throw new Error("Insufficient inventory");
      }

      // Check if item already exists in cart
      const existingItem = cart.items?.find(
        (item: any) => item.variant_id === data.variant_id
      );

      if (existingItem) {
        // Update quantity
        existingItem.quantity += data.quantity;
        await manager.save(existingItem);
      } else {
        // Add new item
        const lineItem = manager.create("line_item", {
          cart_id: cartId,
          variant_id: data.variant_id,
          quantity: data.quantity,
          title: variant.product.title,
          unit_price: variant.prices?.[0]?.amount || 0,
        });
        await manager.save(lineItem);
      }

      // Reload cart with updated items
      const updatedCart = await cartRepo.findOne({
        where: { id: cartId },
        relations: ["items", "items.variant", "items.variant.product"],
      });

      // Recalculate totals
      await this.calculateTotals(updatedCart!);

      // Update cache
      await this.cacheCart(updatedCart!);

      return updatedCart!;
    });
  }

  /**
   * Update cart item quantity
   */
  async updateLineItem(
    cartId: string,
    itemId: string,
    data: UpdateCartItemDto
  ): Promise<Cart> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const cartRepo = manager.getRepository(Cart);

      const cart = await cartRepo.findOne({
        where: { id: cartId },
        relations: ["items", "items.variant"],
      });

      if (!cart) {
        throw new Error("Cart not found");
      }

      const item = cart.items?.find((i: any) => i.id === itemId);
      if (!item) {
        throw new Error("Cart item not found");
      }

      // Check inventory
      if (item.variant.inventory_quantity < data.quantity) {
        throw new Error("Insufficient inventory");
      }

      if (data.quantity <= 0) {
        // Remove item if quantity is 0 or negative
        await manager.remove(item);
      } else {
        // Update quantity
        item.quantity = data.quantity;
        await manager.save(item);
      }

      // Reload cart
      const updatedCart = await cartRepo.findOne({
        where: { id: cartId },
        relations: ["items", "items.variant", "items.variant.product"],
      });

      // Recalculate totals
      await this.calculateTotals(updatedCart!);

      // Update cache
      await this.cacheCart(updatedCart!);

      return updatedCart!;
    });
  }

  /**
   * Remove item from cart
   */
  async removeLineItem(cartId: string, itemId: string): Promise<Cart> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const cartRepo = manager.getRepository(Cart);

      const cart = await cartRepo.findOne({
        where: { id: cartId },
        relations: ["items"],
      });

      if (!cart) {
        throw new Error("Cart not found");
      }

      const item = cart.items?.find((i: any) => i.id === itemId);
      if (!item) {
        throw new Error("Cart item not found");
      }

      await manager.remove(item);

      // Reload cart
      const updatedCart = await cartRepo.findOne({
        where: { id: cartId },
        relations: ["items", "items.variant", "items.variant.product"],
      });

      // Recalculate totals
      await this.calculateTotals(updatedCart!);

      // Update cache
      await this.cacheCart(updatedCart!);

      return updatedCart!;
    });
  }

  /**
   * Toggle item selection for checkout
   */
  async toggleItemSelection(
    cartId: string,
    itemId: string,
    selected: boolean
  ): Promise<Cart> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const cartRepo = manager.getRepository(Cart);

      const cart = await cartRepo.findOne({
        where: { id: cartId },
        relations: ["items"],
      });

      if (!cart) {
        throw new Error("Cart not found");
      }

      const selectedItems = cart.selected_items || [];

      if (selected) {
        // Add to selected items
        if (!selectedItems.includes(itemId)) {
          selectedItems.push(itemId);
        }
      } else {
        // Remove from selected items
        const index = selectedItems.indexOf(itemId);
        if (index > -1) {
          selectedItems.splice(index, 1);
        }
      }

      cart.selected_items = selectedItems;
      await cartRepo.save(cart);

      // Update cache
      await this.cacheCart(cart);

      return cart;
    });
  }

  /**
   * Calculate cart totals
   */
  async calculateTotals(cart: Cart): Promise<CartTotals> {
    let originalTotal = 0;
    let discountTotal = 0;
    const shippingTotal = 0; // Will be calculated based on shipping rules

    // Calculate original total from items
    if (cart.items && cart.items.length > 0) {
      for (const item of cart.items) {
        originalTotal += (item.unit_price || 0) * item.quantity;
      }
    }

    // Apply discounts (to be implemented with promotion system)
    // discountTotal = await this.calculateDiscounts(cart);

    const finalTotal = originalTotal - discountTotal + shippingTotal;

    const totals: CartTotals = {
      original_total: originalTotal,
      discount_total: discountTotal,
      shipping_total: shippingTotal,
      final_total: finalTotal,
      calculated_at: new Date(),
    };

    // Update cart with cached totals
    cart.cached_totals = totals;
    cart.subtotal = originalTotal;
    cart.total = finalTotal;

    return totals;
  }

  /**
   * Cache cart in Redis
   */
  private async cacheCart(cart: Cart): Promise<void> {
    const cacheKey = `cart:${cart.id}`;
    await this.redis.setex(
      cacheKey,
      this.CART_CACHE_TTL,
      JSON.stringify(cart)
    );
  }

  /**
   * Get cart from cache
   */
  async getCartFromCache(cartId: string): Promise<Cart | null> {
    const cacheKey = `cart:${cartId}`;
    const cached = await this.redis.get(cacheKey);

    if (cached) {
      return JSON.parse(cached);
    }

    return null;
  }

  /**
   * Invalidate cart cache
   */
  async invalidateCartCache(cartId: string): Promise<void> {
    const cacheKey = `cart:${cartId}`;
    await this.redis.del(cacheKey);
  }
}

export default CartService;
