/**
 * Return Model
 * 
 * Represents after-sales return/refund requests.
 * Tracks return status, refund processing, and inventory recovery.
 */

import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  BeforeInsert,
} from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";
import { Order } from "./order";
import { ReturnItem } from "./return-item";
import { ShippingProvider } from "./shipping-provider";

export enum ReturnType {
  REFUND_ONLY = "refund_only",           // 仅退款
  RETURN_AND_REFUND = "return_and_refund", // 退货退款
}

export enum ReturnStatus {
  PENDING = "pending",                   // 待审核
  APPROVED = "approved",                 // 已同意
  REJECTED = "rejected",                 // 已拒绝
  GOODS_RETURNED = "goods_returned",     // 已退货（用户已寄回）
  REFUNDED = "refunded",                 // 已退款
  COMPLETED = "completed",               // 已完成
  CANCELLED = "cancelled",               // 已取消
}

export enum ReturnReason {
  QUALITY_ISSUE = "quality_issue",       // 质量问题
  WRONG_ITEM = "wrong_item",             // 发错货
  NOT_AS_DESCRIBED = "not_as_described", // 与描述不符
  SIZE_ISSUE = "size_issue",             // 尺寸问题
  CHANGED_MIND = "changed_mind",         // 不想要了
  OTHER = "other",                       // 其他原因
}

@Entity()
export class Return extends BaseEntity {
  /**
   * Order ID
   */
  @Column({ type: "varchar" })
  @Index()
  order_id: string;

  /**
   * Order relation
   */
  @ManyToOne(() => Order)
  @JoinColumn({ name: "order_id" })
  order: Order;

  /**
   * Customer ID
   */
  @Column({ type: "varchar" })
  @Index()
  customer_id: string;

  /**
   * Return type
   */
  @Column({
    type: "enum",
    enum: ReturnType,
  })
  return_type: ReturnType;

  /**
   * Return status
   */
  @Column({
    type: "enum",
    enum: ReturnStatus,
    default: ReturnStatus.PENDING,
  })
  @Index()
  status: ReturnStatus;

  /**
   * Return reason
   */
  @Column({
    type: "enum",
    enum: ReturnReason,
  })
  reason: ReturnReason;

  /**
   * Detailed description
   */
  @Column({ type: "text", nullable: true })
  description?: string;

  /**
   * Evidence images (URLs)
   */
  @Column({ type: "json", nullable: true })
  evidence_images?: string[];

  /**
   * Refund amount (in cents)
   */
  @Column({ type: "integer" })
  refund_amount: number;

  /**
   * Return items
   */
  @OneToMany(() => ReturnItem, (item) => item.return_request)
  items: ReturnItem[];

  /**
   * Shipping provider for return shipment
   */
  @Column({ type: "varchar", nullable: true })
  @Index()
  return_shipping_provider_id?: string;

  /**
   * Shipping provider relation
   */
  @ManyToOne(() => ShippingProvider)
  @JoinColumn({ name: "return_shipping_provider_id" })
  return_shipping_provider?: ShippingProvider;

  /**
   * Return tracking number
   */
  @Column({ type: "varchar", length: 100, nullable: true })
  @Index()
  return_tracking_number?: string;

  /**
   * Approval/rejection note from admin
   */
  @Column({ type: "text", nullable: true })
  admin_note?: string;

  /**
   * Approved by (admin user ID)
   */
  @Column({ type: "varchar", nullable: true })
  approved_by?: string;

  /**
   * Approved at timestamp
   */
  @Column({ type: "timestamp", nullable: true })
  approved_at?: Date;

  /**
   * Rejected at timestamp
   */
  @Column({ type: "timestamp", nullable: true })
  rejected_at?: Date;

  /**
   * Goods returned at timestamp (admin confirms receipt)
   */
  @Column({ type: "timestamp", nullable: true })
  goods_returned_at?: Date;

  /**
   * Refunded at timestamp
   */
  @Column({ type: "timestamp", nullable: true })
  refunded_at?: Date;

  /**
   * Completed at timestamp
   */
  @Column({ type: "timestamp", nullable: true })
  completed_at?: Date;

  /**
   * Cancelled at timestamp
   */
  @Column({ type: "timestamp", nullable: true })
  cancelled_at?: Date;

  /**
   * Refund transaction ID (from payment gateway)
   */
  @Column({ type: "varchar", nullable: true })
  refund_transaction_id?: string;

  /**
   * Whether inventory has been restored
   */
  @Column({ type: "boolean", default: false })
  inventory_restored: boolean;

  /**
   * Whether coupon has been returned
   */
  @Column({ type: "boolean", default: false })
  coupon_returned: boolean;

  /**
   * Additional metadata
   */
  @Column({ type: "json", nullable: true })
  metadata?: {
    wechat_openid?: string;
    device_id?: string;
    ip_address?: string;
    [key: string]: any;
  };

  /**
   * Generate entity ID before insert
   */
  @BeforeInsert()
  private beforeInsert(): void {
    this.id = generateEntityId(this.id, "ret");
  }
}
