/**
 * Product Category Model
 * 
 * Custom product category entity for hierarchical category management.
 * Note: This is a simplified version. For full Medusa integration,
 * use Medusa's built-in ProductCategory service.
 */

import { Column, Entity, Index, PrimaryColumn, CreateDateColumn, UpdateDateColumn } from "typeorm";
import { BaseEntity } from "@medusajs/medusa";

@Entity()
export class ProductCategory extends BaseEntity {
  @PrimaryColumn()
  id: string;

  @Column({ type: "varchar" })
  name: string;

  @Column({ type: "varchar", unique: true })
  handle: string;

  @Column({ type: "varchar", nullable: true })
  parent_category_id?: string;

  /**
   * Sort order for category display
   */
  @Column({ type: "int", default: 0 })
  @Index()
  sort_order: number;

  /**
   * Category icon URL
   */
  @Column({ type: "varchar", nullable: true })
  icon_url?: string;

  /**
   * Whether the category is active
   */
  @Column({ type: "boolean", default: true })
  @Index()
  is_active: boolean;

  /**
   * Additional metadata for category management
   */
  @Column({ type: "jsonb", nullable: true })
  metadata?: {
    description?: string;
    banner_url?: string;
    [key: string]: any;
  };

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
