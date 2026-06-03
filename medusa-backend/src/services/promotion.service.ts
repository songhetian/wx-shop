import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager, Repository } from "typeorm";
import {
  Promotion,
  PromotionType,
  PromotionScope,
  DiscountType,
} from "../models/promotion";
import { MedusaError } from "@medusajs/utils";

type InjectedDependencies = {
  manager: EntityManager;
  promotionRepository: Repository<Promotion>;
};

export interface CreatePromotionInput {
  name: string;
  description?: string;
  type: PromotionType;
  scope: PromotionScope;
  scope_data?: {
    category_ids?: string[];
    product_ids?: string[];
  };
  rules: {
    min_quantity?: number;
    min_amount?: number;
    discount_type: DiscountType;
    discount_value: number;
    max_discount?: number;
  };
  valid_from?: Date;
  valid_until?: Date;
  is_active?: boolean;
  is_stackable_with_coupons?: boolean;
  priority?: number;
  metadata?: Record<string, any>;
}

export interface UpdatePromotionInput {
  name?: string;
  description?: string;
  rules?: {
    min_quantity?: number;
    min_amount?: number;
    discount_type: DiscountType;
    discount_value: number;
    max_discount?: number;
  };
  valid_from?: Date;
  valid_until?: Date;
  is_active?: boolean;
  is_stackable_with_coupons?: boolean;
  priority?: number;
  metadata?: Record<string, any>;
}

export interface OrderItem {
  variant_id: string;
  product_id: string;
  category_ids?: string[];
  quantity: number;
  unit_price: number;
  total: number;
}

export interface PromotionCalculationResult {
  applicable_promotions: {
    promotion_id: string;
    promotion_name: string;
    discount_amount: number;
    affected_items: string[];
  }[];
  total_discount: number;
}

export class PromotionService extends TransactionBaseService {
  protected manager_: EntityManager;
  protected transactionManager_: EntityManager | undefined;
  protected readonly promotionRepository_: Repository<Promotion>;

  constructor({
    manager,
    promotionRepository,
  }: InjectedDependencies) {
    super(arguments[0]);
    this.manager_ = manager;
    this.promotionRepository_ = promotionRepository;
  }

  /**
   * Create a new promotion
   */
  async create(data: CreatePromotionInput): Promise<Promotion> {
    return this.atomicPhase_(async (manager) => {
      const promotionRepo = manager.getRepository(Promotion);

      // Validate promotion data
      this.validatePromotionData(data);

      const promotion = promotionRepo.create(data);
      return await promotionRepo.save(promotion);
    });
  }

  /**
   * Update a promotion
   */
  async update(id: string, data: UpdatePromotionInput): Promise<Promotion> {
    return this.atomicPhase_(async (manager) => {
      const promotionRepo = manager.getRepository(Promotion);

      const promotion = await this.retrieve(id);

      Object.assign(promotion, data);

      return await promotionRepo.save(promotion);
    });
  }

  /**
   * Retrieve a promotion by ID
   */
  async retrieve(id: string): Promise<Promotion> {
    const promotionRepo = this.manager_.getRepository(Promotion);
    const promotion = await promotionRepo.findOne({ where: { id } });

    if (!promotion) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Promotion with id "${id}" not found`
      );
    }

    return promotion;
  }

  /**
   * List promotions with optional filters
   */
  async list(filters: any = {}): Promise<Promotion[]> {
    const promotionRepo = this.manager_.getRepository(Promotion);
    return await promotionRepo.find({ where: filters });
  }

  /**
   * List active promotions
   */
  async listActive(): Promise<Promotion[]> {
    const promotionRepo = this.manager_.getRepository(Promotion);
    const now = new Date();

    return await promotionRepo
      .createQueryBuilder("promotion")
      .where("promotion.is_active = :isActive", { isActive: true })
      .andWhere(
        "(promotion.valid_from IS NULL OR promotion.valid_from <= :now)",
        { now }
      )
      .andWhere(
        "(promotion.valid_until IS NULL OR promotion.valid_until >= :now)",
        { now }
      )
      .orderBy("promotion.priority", "DESC")
      .getMany();
  }

  /**
   * Delete a promotion
   */
  async delete(id: string): Promise<void> {
    return this.atomicPhase_(async (manager) => {
      const promotionRepo = manager.getRepository(Promotion);
      const promotion = await this.retrieve(id);
      await promotionRepo.remove(promotion);
    });
  }

  /**
   * Calculate applicable promotions for order items
   * This is the core rule engine
   */
  async calculatePromotions(
    items: OrderItem[],
    subtotal: number
  ): Promise<PromotionCalculationResult> {
    const activePromotions = await this.listActive();

    const applicablePromotions: PromotionCalculationResult["applicable_promotions"] =
      [];
    let totalDiscount = 0;

    // Sort promotions by priority (highest first)
    const sortedPromotions = activePromotions.sort(
      (a, b) => b.priority - a.priority
    );

    for (const promotion of sortedPromotions) {
      const result = this.applyPromotion(promotion, items, subtotal);

      if (result.discount_amount > 0) {
        applicablePromotions.push({
          promotion_id: promotion.id,
          promotion_name: promotion.name,
          discount_amount: result.discount_amount,
          affected_items: result.affected_items,
        });

        totalDiscount += result.discount_amount;
      }
    }

    return {
      applicable_promotions: applicablePromotions,
      total_discount: totalDiscount,
    };
  }

  /**
   * Apply a single promotion to order items
   */
  private applyPromotion(
    promotion: Promotion,
    items: OrderItem[],
    subtotal: number
  ): { discount_amount: number; affected_items: string[] } {
    // Filter items that are in scope
    const eligibleItems = this.filterEligibleItems(promotion, items);

    if (eligibleItems.length === 0) {
      return { discount_amount: 0, affected_items: [] };
    }

    let discountAmount = 0;
    const affectedItems: string[] = [];

    if (promotion.type === PromotionType.MULTI_BUY) {
      // Multi-buy discount: check total quantity
      const totalQuantity = eligibleItems.reduce(
        (sum, item) => sum + item.quantity,
        0
      );

      if (
        promotion.rules.min_quantity &&
        totalQuantity >= promotion.rules.min_quantity
      ) {
        // Calculate discount on eligible items
        const eligibleTotal = eligibleItems.reduce(
          (sum, item) => sum + item.total,
          0
        );

        discountAmount = this.calculateDiscount(
          eligibleTotal,
          promotion.rules.discount_type,
          promotion.rules.discount_value,
          promotion.rules.max_discount
        );

        affectedItems.push(...eligibleItems.map((item) => item.variant_id));
      }
    } else if (promotion.type === PromotionType.FULL_REDUCTION) {
      // Full reduction: check total amount
      const eligibleTotal = eligibleItems.reduce(
        (sum, item) => sum + item.total,
        0
      );

      if (
        promotion.rules.min_amount &&
        eligibleTotal >= promotion.rules.min_amount
      ) {
        discountAmount = this.calculateDiscount(
          eligibleTotal,
          promotion.rules.discount_type,
          promotion.rules.discount_value,
          promotion.rules.max_discount
        );

        affectedItems.push(...eligibleItems.map((item) => item.variant_id));
      }
    }

    return { discount_amount: discountAmount, affected_items: affectedItems };
  }

  /**
   * Filter items that are eligible for a promotion
   */
  private filterEligibleItems(
    promotion: Promotion,
    items: OrderItem[]
  ): OrderItem[] {
    if (promotion.scope === PromotionScope.ALL_PRODUCTS) {
      return items;
    }

    if (promotion.scope === PromotionScope.PRODUCTS) {
      const productIds = promotion.scope_data?.product_ids || [];
      return items.filter((item) => productIds.includes(item.product_id));
    }

    if (promotion.scope === PromotionScope.CATEGORY) {
      const categoryIds = promotion.scope_data?.category_ids || [];
      return items.filter((item) =>
        item.category_ids?.some((catId) => categoryIds.includes(catId))
      );
    }

    return [];
  }

  /**
   * Calculate discount amount based on discount type
   */
  private calculateDiscount(
    amount: number,
    discountType: DiscountType,
    discountValue: number,
    maxDiscount?: number
  ): number {
    let discount = 0;

    if (discountType === DiscountType.PERCENTAGE) {
      discount = Math.floor((amount * discountValue) / 100);
    } else if (discountType === DiscountType.FIXED_AMOUNT) {
      discount = discountValue;
    }

    // Apply maximum discount cap
    if (maxDiscount && discount > maxDiscount) {
      discount = maxDiscount;
    }

    // Discount cannot exceed the amount
    if (discount > amount) {
      discount = amount;
    }

    return discount;
  }

  /**
   * Check if promotions can stack with coupons
   */
  canStackWithCoupons(promotions: Promotion[]): boolean {
    return promotions.every((promo) => promo.is_stackable_with_coupons);
  }

  /**
   * Validate promotion data
   */
  private validatePromotionData(data: CreatePromotionInput): void {
    if (!data.name || data.name.trim().length === 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Promotion name is required"
      );
    }

    if (!data.rules) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Promotion rules are required"
      );
    }

    if (data.type === PromotionType.MULTI_BUY) {
      if (!data.rules.min_quantity || data.rules.min_quantity <= 0) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Multi-buy promotion requires positive min_quantity"
        );
      }
    }

    if (data.type === PromotionType.FULL_REDUCTION) {
      if (!data.rules.min_amount || data.rules.min_amount <= 0) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Full reduction promotion requires positive min_amount"
        );
      }
    }

    if (data.rules.discount_value <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Discount value must be positive"
      );
    }

    if (
      data.rules.discount_type === DiscountType.PERCENTAGE &&
      data.rules.discount_value > 100
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Percentage discount cannot exceed 100%"
      );
    }

    if (
      data.scope === PromotionScope.CATEGORY &&
      (!data.scope_data?.category_ids ||
        data.scope_data.category_ids.length === 0)
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Category scope requires category_ids"
      );
    }

    if (
      data.scope === PromotionScope.PRODUCTS &&
      (!data.scope_data?.product_ids || data.scope_data.product_ids.length === 0)
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Products scope requires product_ids"
      );
    }

    if (
      data.valid_from &&
      data.valid_until &&
      data.valid_from > data.valid_until
    ) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Valid from date must be before valid until date"
      );
    }
  }
}

export default PromotionService;
