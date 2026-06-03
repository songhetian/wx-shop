/**
 * Cart Model
 * 
 * Extends Medusa's Cart entity with custom fields for WeChat shop.
 * Implements Redis caching for cart data with 7-day TTL.
 */

import { Column, Entity, Index } from "typeorm";
import { Cart as MedusaCart } from "@medusajs/medusa";

@Entity()
export class Cart extends MedusaCart {
  /**
   * Selected items for checkout
   * Stores array of line item IDs that are selected for checkout
   */
  @Column({ type: "json", nullable: true })
  selected_items?: string[];

  /**
   * Cached calculation results
   * Stores pre-calculated totals to improve performance
   */
  @Column({ type: "json", nullable: true })
  cached_totals?: {
    original_total: number;
    discount_total: number;
    shipping_total: number;
    final_total: number;
    calculated_at: Date;
  };

  /**
   * Additional metadata for cart management
   */
  @Column({ type: "json", nullable: true })
  custom_metadata?: {
    source?: string; // 'mini-program' | 'admin'
    device_id?: string;
    [key: string]: any;
  };
}
