import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager } from "typeorm";
import PromotionService, { OrderItem } from "./promotion.service";
import { CouponService } from "./coupon.service";
import { Coupon } from "../models/coupon";

type InjectedDependencies = {
  manager: EntityManager;
  promotionService: PromotionService;
  couponService: CouponService;
};

export interface OrderCalculationInput {
  items: OrderItem[];
  subtotal: number;
  shipping_total?: number;
  coupon_code?: string;
  customer_id?: string;
}

export interface OrderCalculationResult {
  subtotal: number;
  promotion_discount: number;
  coupon_discount: number;
  total_discount: number;
  shipping_total: number;
  total: number;
  applied_promotions: {
    promotion_id: string;
    promotion_name: string;
    discount_amount: number;
  }[];
  applied_coupon?: {
    coupon_id: string;
    coupon_code: string;
    discount_amount: number;
  };
}

/**
 * Order Calculation Service
 * 
 * Handles complex order amount calculations including:
 * - Promotional discounts (multi-buy, full reduction)
 * - Coupon discounts
 * - Stacking rules between promotions and coupons
 * - Shipping costs
 * 
 * Calculation order: subtotal → promotions → coupons → shipping → total
 */
export class OrderCalculationService extends TransactionBaseService {
  protected manager_: EntityManager;
  protected transactionManager_: EntityManager | undefined;
  protected readonly promotionService_: PromotionService;
  protected readonly couponService_: CouponService;

  constructor({
    manager,
    promotionService,
    couponService,
  }: InjectedDependencies) {
    super(arguments[0]);
    this.manager_ = manager;
    this.promotionService_ = promotionService;
    this.couponService_ = couponService;
  }

  /**
   * Calculate order totals with promotions and coupons
   * 
   * **Validates: Requirements 6.4, 8.4, 8.5**
   * 
   * Calculation flow:
   * 1. Calculate subtotal (sum of item prices)
   * 2. Apply promotional discounts (multi-buy, full reduction)
   * 3. Apply coupon discount (if stackable or no promotions)
   * 4. Add shipping cost
   * 5. Calculate final total
   */
  async calculateOrder(
    input: OrderCalculationInput
  ): Promise<OrderCalculationResult> {
    const { items, subtotal, shipping_total = 0, coupon_code, customer_id } = input;

    // Step 1: Calculate promotional discounts
    const promotionResult = await this.promotionService_.calculatePromotions(
      items,
      subtotal
    );

    const promotionDiscount = promotionResult.total_discount;
    const amountAfterPromotions = subtotal - promotionDiscount;

    // Step 2: Calculate coupon discount
    let couponDiscount = 0;
    let appliedCoupon: OrderCalculationResult["applied_coupon"];

    if (coupon_code && customer_id) {
      // Check if coupons can stack with promotions
      const canStack = await this.canStackCouponWithPromotions(
        promotionResult.applicable_promotions.map((p) => p.promotion_id)
      );

      if (canStack || promotionDiscount === 0) {
        // Validate and calculate coupon discount
        const couponValidation = await this.couponService_.validateCoupon({
          code: coupon_code,
          customer_id,
          order_amount: amountAfterPromotions,
        });

        if (couponValidation.valid) {
          couponDiscount = couponValidation.discount;
          const coupon = await this.couponService_.retrieveByCode(coupon_code);
          appliedCoupon = {
            coupon_id: coupon.id,
            coupon_code: coupon.code,
            discount_amount: couponDiscount,
          };
        }
      }
    }

    // Step 3: Calculate final total
    const totalDiscount = promotionDiscount + couponDiscount;
    const amountAfterDiscounts = Math.max(0, subtotal - totalDiscount);
    const total = amountAfterDiscounts + shipping_total;

    return {
      subtotal,
      promotion_discount: promotionDiscount,
      coupon_discount: couponDiscount,
      total_discount: totalDiscount,
      shipping_total,
      total,
      applied_promotions: promotionResult.applicable_promotions.map((p) => ({
        promotion_id: p.promotion_id,
        promotion_name: p.promotion_name,
        discount_amount: p.discount_amount,
      })),
      applied_coupon: appliedCoupon,
    };
  }

  /**
   * Check if coupons can stack with the given promotions
   */
  private async canStackCouponWithPromotions(
    promotionIds: string[]
  ): Promise<boolean> {
    if (promotionIds.length === 0) {
      return true; // No promotions, coupons can be applied
    }

    const promotions = await Promise.all(
      promotionIds.map((id) => this.promotionService_.retrieve(id))
    );

    return this.promotionService_.canStackWithCoupons(promotions);
  }

  /**
   * Simple calculation without promotions or coupons
   * Used for basic cart totals
   */
  calculateSimpleTotal(items: OrderItem[], shipping_total: number = 0): number {
    const subtotal = items.reduce((sum, item) => sum + item.total, 0);
    return subtotal + shipping_total;
  }

  /**
   * Calculate subtotal from items
   */
  calculateSubtotal(items: OrderItem[]): number {
    return items.reduce((sum, item) => sum + item.total, 0);
  }
}

export default OrderCalculationService;
