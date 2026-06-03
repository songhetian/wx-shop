import { BeforeInsert, Column, Entity, Index, OneToMany } from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";

export enum PromotionType {
  MULTI_BUY = "multi_buy", // 多件折扣
  FULL_REDUCTION = "full_reduction", // 满减
}

export enum PromotionScope {
  ALL_PRODUCTS = "all_products", // 全店
  CATEGORY = "category", // 指定分类
  PRODUCTS = "products", // 指定商品
}

export enum DiscountType {
  PERCENTAGE = "percentage", // 打折
  FIXED_AMOUNT = "fixed_amount", // 减金额
}

@Entity()
export class Promotion extends BaseEntity {
  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ type: "text", nullable: true })
  description: string;

  @Column({
    type: "enum",
    enum: PromotionType,
  })
  type: PromotionType;

  @Column({
    type: "enum",
    enum: PromotionScope,
  })
  scope: PromotionScope;

  @Column({ type: "json", nullable: true })
  scope_data: {
    category_ids?: string[];
    product_ids?: string[];
  };

  @Column({ type: "json" })
  rules: {
    // For MULTI_BUY: minimum quantity required
    min_quantity?: number;
    // For FULL_REDUCTION: minimum amount required (in cents)
    min_amount?: number;
    // Discount configuration
    discount_type: DiscountType;
    // Discount value (percentage 0-100 or fixed amount in cents)
    discount_value: number;
    // Maximum discount cap (in cents, optional)
    max_discount?: number;
  };

  @Column({ type: "timestamp", nullable: true })
  valid_from: Date;

  @Column({ type: "timestamp", nullable: true })
  valid_until: Date;

  @Column({ type: "boolean", default: true })
  is_active: boolean;

  @Column({ type: "boolean", default: false })
  is_stackable_with_coupons: boolean;

  @Column({ type: "int", default: 0 })
  priority: number;

  @Column({ type: "json", nullable: true })
  metadata: Record<string, any>;

  @BeforeInsert()
  private beforeInsert(): void {
    this.id = generateEntityId(this.id, "promo");
  }
}
