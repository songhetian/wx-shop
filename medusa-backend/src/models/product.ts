/**
 * Product Model
 * 
 * Extends Medusa's Product entity with custom fields for visibility control
 * and internal/external user differentiation.
 */

import { Column, Entity, Index } from "typeorm";
import { Product as MedusaProduct } from "@medusajs/medusa";

export enum ProductVisibility {
  PUBLIC = "public",
  INTERNAL = "internal",
  PRIVATE = "private",
}

@Entity()
export class Product extends MedusaProduct {
  /**
   * Product visibility control
   * - public: visible to all users
   * - internal: visible only to internal employees
   * - private: visible only to admins
   */
  @Column({
    type: "enum",
    enum: ProductVisibility,
    default: ProductVisibility.PUBLIC,
  })
  @Index()
  visibility: ProductVisibility;

  /**
   * Additional metadata for product management
   */
  @Column({ type: "json", nullable: true })
  custom_metadata?: {
    tags?: string[];
    featured?: boolean;
    sort_order?: number;
    [key: string]: any;
  };
}
