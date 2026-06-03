/**
 * Order Model
 * 
 * Extends Medusa's Order entity with custom fields for WeChat shop.
 * Implements order number generation and status management.
 */

import { Column, Entity, Index, BeforeInsert } from "typeorm";
import { Order as MedusaOrder } from "@medusajs/medusa";

export enum OrderStatus {
  PENDING = "pending",
  CONFIRMED = "confirmed",
  CANCELLED = "cancelled",
  COMPLETED = "completed",
}

@Entity()
export class Order extends MedusaOrder {
  /**
   * Custom order number format: yyyyMMddHHmmss + 6 digit random
   * Example: 20240115143025123456
   */
  @Column({ type: "varchar", length: 20, unique: true })
  @Index()
  order_number: string;

  /**
   * Order status for WeChat shop workflow
   */
  @Column({
    type: "enum",
    enum: OrderStatus,
    default: OrderStatus.PENDING,
  })
  @Index()
  custom_status: OrderStatus;

  /**
   * Auto-cancel timestamp (30 minutes after creation if unpaid)
   */
  @Column({ type: "timestamp", nullable: true })
  auto_cancel_at?: Date;

  /**
   * Additional metadata for order management
   */
  @Column({ type: "json", nullable: true })
  custom_metadata?: {
    source?: string; // 'mini-program' | 'admin'
    device_id?: string;
    wechat_openid?: string;
    [key: string]: any;
  };

  /**
   * Generate order number before insert
   */
  @BeforeInsert()
  generateOrderNumber() {
    if (!this.order_number) {
      const now = new Date();
      const dateStr = now
        .toISOString()
        .replace(/[-:T.Z]/g, "")
        .substring(0, 14); // yyyyMMddHHmmss
      const random = Math.floor(Math.random() * 1000000)
        .toString()
        .padStart(6, "0");
      this.order_number = dateStr + random;
    }

    // Set auto-cancel time to 30 minutes from now
    if (!this.auto_cancel_at && this.custom_status === OrderStatus.PENDING) {
      this.auto_cancel_at = new Date(Date.now() + 30 * 60 * 1000);
    }
  }
}
