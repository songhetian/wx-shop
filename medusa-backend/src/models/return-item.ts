/**
 * Return Item Model
 * 
 * Represents individual items in a return request.
 * Links return requests to specific order items.
 */

import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  BeforeInsert,
} from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";
import { Return } from "./return";

@Entity()
export class ReturnItem extends BaseEntity {
  /**
   * Return request ID
   */
  @Column({ type: "varchar" })
  @Index()
  return_id: string;

  /**
   * Return request relation
   */
  @ManyToOne(() => Return, (returnRequest) => returnRequest.items)
  @JoinColumn({ name: "return_id" })
  return_request: Return;

  /**
   * Order item ID
   */
  @Column({ type: "varchar" })
  @Index()
  item_id: string;

  /**
   * Product variant ID
   */
  @Column({ type: "varchar" })
  @Index()
  variant_id: string;

  /**
   * Quantity to return
   */
  @Column({ type: "integer" })
  quantity: number;

  /**
   * Item title (snapshot at time of return)
   */
  @Column({ type: "varchar" })
  title: string;

  /**
   * Unit price (snapshot at time of return, in cents)
   */
  @Column({ type: "integer" })
  unit_price: number;

  /**
   * Total price for this item (in cents)
   */
  @Column({ type: "integer" })
  total: number;

  /**
   * Additional metadata
   */
  @Column({ type: "json", nullable: true })
  metadata?: {
    sku?: string;
    thumbnail?: string;
    [key: string]: any;
  };

  /**
   * Generate entity ID before insert
   */
  @BeforeInsert()
  private beforeInsert(): void {
    this.id = generateEntityId(this.id, "retitem");
  }
}
