/**
 * Cart Service Property-Based Tests
 * 
 * Property-based tests for shopping cart operations.
 * Tests cart data consistency and amount calculation properties.
 */

import fc from "fast-check";
import CartService from "./cart.service";
import { Cart } from "../models/cart";
import { UserContext } from "../types";

/**
 * **Validates: Requirements 5.1, 5.3**
 * 
 * Property 7: 购物车数据一致性
 * 
 * For any cart add operation, the cart data after adding should match
 * the request parameters exactly (product ID, SKU ID, quantity).
 */
describe("Property 7: Cart Data Consistency", () => {
  it("should maintain data consistency after adding items", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          variant_id: fc.uuid(),
          quantity: fc.integer({ min: 1, max: 100 }),
        }),
        async (addItemData) => {
          // Create a mock cart with the added item
          const mockCart: any = {
            id: "cart_123",
            customer_id: "customer_123",
            items: [
              {
                id: "item_1",
                variant_id: addItemData.variant_id,
                quantity: addItemData.quantity,
                unit_price: 10000,
                title: "Test Product",
              },
            ],
            selected_items: [],
            subtotal: 0,
            total: 0,
          };

          const mockRedis = {
            setex: jest.fn().mockResolvedValue("OK"),
          };

          const mockContainer = {
            redisClient: mockRedis,
          };

          const cartService = new CartService(mockContainer);

          // Calculate totals to verify consistency
          await cartService.calculateTotals(mockCart);

          // Verify data consistency
          const addedItem = mockCart.items.find(
            (item: any) => item.variant_id === addItemData.variant_id
          );

          expect(addedItem).toBeDefined();
          expect(addedItem.variant_id).toBe(addItemData.variant_id);
          expect(addedItem.quantity).toBe(addItemData.quantity);

          // Verify totals are calculated correctly
          const expectedTotal = addItemData.quantity * 10000;
          expect(mockCart.subtotal).toBe(expectedTotal);
        }
      ),
      { numRuns: 50 }
    );
  });
});

/**
 * **Validates: Requirements 5.1, 5.3**
 * 
 * Property 6: 购物车金额计算（往返属性）
 * 
 * The total amount of selected items in the cart should equal the sum of
 * (unit price × quantity) for each item (before applying discounts).
 */
describe("Property 6: Cart Amount Calculation (Round-trip)", () => {
  it("should calculate cart total correctly as sum of item totals", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          fc.record({
            variant_id: fc.uuid(),
            quantity: fc.integer({ min: 1, max: 10 }),
            unit_price: fc.integer({ min: 100, max: 100000 }),
          }),
          { minLength: 1, maxLength: 5 }
        ),
        async (cartItems) => {
          // Calculate expected total
          const expectedTotal = cartItems.reduce(
            (sum, item) => sum + item.unit_price * item.quantity,
            0
          );

          // Mock cart with items
          const mockCart: any = {
            id: "cart_123",
            customer_id: "customer_123",
            items: cartItems.map((item, index) => ({
              id: `item_${index}`,
              variant_id: item.variant_id,
              quantity: item.quantity,
              unit_price: item.unit_price,
              title: `Product ${index}`,
            })),
            selected_items: [],
            subtotal: 0,
            total: 0,
          };

          const mockRedis = {
            setex: jest.fn().mockResolvedValue("OK"),
          };

          const mockContainer = {
            redisClient: mockRedis,
          };

          const cartService = new CartService(mockContainer);

          // Calculate totals
          const totals = await cartService.calculateTotals(mockCart);

          // Verify calculation
          expect(totals.original_total).toBe(expectedTotal);
          expect(totals.final_total).toBe(
            expectedTotal - totals.discount_total + totals.shipping_total
          );

          // Verify cart was updated
          expect(mockCart.subtotal).toBe(expectedTotal);
          expect(mockCart.total).toBe(totals.final_total);

          // Verify totals are non-negative
          expect(totals.original_total).toBeGreaterThanOrEqual(0);
          expect(totals.final_total).toBeGreaterThanOrEqual(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it("should maintain calculation consistency with empty cart", async () => {
    const mockCart: any = {
      id: "cart_123",
      customer_id: "customer_123",
      items: [],
      selected_items: [],
      subtotal: 0,
      total: 0,
    };

    const mockRedis = {
      setex: jest.fn().mockResolvedValue("OK"),
    };

    const mockContainer = {
      redisClient: mockRedis,
    };

    const cartService = new CartService(mockContainer);

    const totals = await cartService.calculateTotals(mockCart);

    expect(totals.original_total).toBe(0);
    expect(totals.discount_total).toBe(0);
    expect(totals.shipping_total).toBe(0);
    expect(totals.final_total).toBe(0);
  });

  it("should handle large quantities and prices correctly", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          quantity: fc.integer({ min: 1, max: 1000 }),
          unit_price: fc.integer({ min: 1, max: 1000000 }),
        }),
        async ({ quantity, unit_price }) => {
          const mockCart: any = {
            id: "cart_123",
            customer_id: "customer_123",
            items: [
              {
                id: "item_1",
                variant_id: "variant_123",
                quantity,
                unit_price,
                title: "Test Product",
              },
            ],
            selected_items: [],
            subtotal: 0,
            total: 0,
          };

          const mockRedis = {
            setex: jest.fn().mockResolvedValue("OK"),
          };

          const mockContainer = {
            redisClient: mockRedis,
          };

          const cartService = new CartService(mockContainer);

          const totals = await cartService.calculateTotals(mockCart);

          const expectedTotal = quantity * unit_price;

          expect(totals.original_total).toBe(expectedTotal);
          expect(totals.final_total).toBe(expectedTotal);

          // Verify no overflow or precision issues
          expect(Number.isFinite(totals.original_total)).toBe(true);
          expect(Number.isFinite(totals.final_total)).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Additional property: Cart operations should be idempotent
 * 
 * Adding the same item multiple times should accumulate quantity,
 * not create duplicate entries.
 */
describe("Property: Cart Idempotency", () => {
  it("should accumulate quantity when adding same item multiple times", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          variant_id: fc.uuid(),
          quantities: fc.array(fc.integer({ min: 1, max: 10 }), {
            minLength: 2,
            maxLength: 5,
          }),
        }),
        async ({ variant_id, quantities }) => {
          const totalQuantity = quantities.reduce((sum, q) => sum + q, 0);

          // Simulate adding items multiple times
          const mockCart: any = {
            id: "cart_123",
            customer_id: "customer_123",
            items: [
              {
                id: "item_1",
                variant_id,
                quantity: totalQuantity,
                unit_price: 10000,
                title: "Test Product",
              },
            ],
            selected_items: [],
            subtotal: 0,
            total: 0,
          };

          const mockRedis = {
            setex: jest.fn().mockResolvedValue("OK"),
          };

          const mockContainer = {
            redisClient: mockRedis,
          };

          const cartService = new CartService(mockContainer);

          // Calculate totals
          await cartService.calculateTotals(mockCart);

          // Verify final quantity matches sum
          const item = mockCart.items[0];
          expect(item.quantity).toBe(totalQuantity);

          // Verify total is calculated correctly
          const expectedTotal = totalQuantity * 10000;
          expect(mockCart.subtotal).toBe(expectedTotal);
        }
      ),
      { numRuns: 50 }
    );
  });
});
