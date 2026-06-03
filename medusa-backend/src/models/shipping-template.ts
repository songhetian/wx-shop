/**
 * Shipping Template Model
 * 
 * Defines shipping fee calculation rules based on region, weight, or quantity.
 * Supports different billing methods and free shipping conditions.
 */

import { BeforeInsert, Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";

export enum BillingMethod {
  BY_WEIGHT = "by_weight",       // 按重量计费
  BY_QUANTITY = "by_quantity",   // 按件数计费
  FIXED_FEE = "fixed_fee",       // 固定运费
}

export enum TemplateStatus {
  ACTIVE = "active",
  INACTIVE = "inactive",
}

@Entity()
export class ShippingTemplate extends BaseEntity {
  /**
   * Template name
   */
  @Column({ type: "varchar", length: 100 })
  name: string;

  /**
   * Billing method
   */
  @Column({
    type: "enum",
    enum: BillingMethod,
    default: BillingMethod.FIXED_FEE,
  })
  billing_method: BillingMethod;

  /**
   * Template status
   */
  @Column({
    type: "enum",
    enum: TemplateStatus,
    default: TemplateStatus.ACTIVE,
  })
  @Index()
  status: TemplateStatus;

  /**
   * Shipping rules by region
   * Array of rules for different regions
   */
  @Column({ type: "json" })
  rules: ShippingRule[];

  /**
   * Free shipping conditions
   */
  @Column({ type: "json", nullable: true })
  free_shipping_conditions?: {
    enabled: boolean;
    min_amount?: number;        // Minimum order amount for free shipping (in cents)
    min_quantity?: number;      // Minimum quantity for free shipping
    applicable_regions?: string[]; // Regions where free shipping applies
  };

  /**
   * Description
   */
  @Column({ type: "text", nullable: true })
  description?: string;

  /**
   * Sort order
   */
  @Column({ type: "int", default: 0 })
  sort_order: number;

  /**
   * Additional metadata
   */
  @Column({ type: "json", nullable: true })
  metadata?: {
    [key: string]: any;
  };

  @BeforeInsert()
  private beforeInsert(): void {
    this.id = generateEntityId(this.id, "shtpl");
  }
}

/**
 * Shipping rule for a specific region
 */
export interface ShippingRule {
  region_code: string;          // Province/city code (e.g., "110000" for Beijing)
  region_name: string;          // Province/city name (e.g., "北京市")
  
  // For BY_WEIGHT method
  first_weight?: number;        // First weight unit (in grams)
  first_weight_fee?: number;    // Fee for first weight (in cents)
  additional_weight?: number;   // Additional weight unit (in grams)
  additional_weight_fee?: number; // Fee per additional weight unit (in cents)
  
  // For BY_QUANTITY method
  first_quantity?: number;      // First quantity
  first_quantity_fee?: number;  // Fee for first quantity (in cents)
  additional_quantity?: number; // Additional quantity unit
  additional_quantity_fee?: number; // Fee per additional quantity unit (in cents)
  
  // For FIXED_FEE method
  fixed_fee?: number;           // Fixed shipping fee (in cents)
}
