/**
 * Fulfillment Model
 * 
 * Extends Medusa's Fulfillment entity with custom fields for Chinese logistics.
 * Tracks shipping provider, tracking number, and fulfillment status.
 */

import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { Fulfillment as MedusaFulfillment } from "@medusajs/medusa";
import { ShippingProvider } from "./shipping-provider";

export enum FulfillmentStatus {
  PENDING = "pending",           // 待发货
  SHIPPED = "shipped",           // 已发货
  IN_TRANSIT = "in_transit",     // 运输中
  OUT_FOR_DELIVERY = "out_for_delivery", // 派送中
  DELIVERED = "delivered",       // 已签收
  FAILED = "failed",             // 配送失败
  RETURNED = "returned",         // 已退回
}

@Entity()
export class Fulfillment extends MedusaFulfillment {
  /**
   * Shipping provider ID
   */
  @Column({ type: "varchar", nullable: true })
  @Index()
  shipping_provider_id?: string;

  /**
   * Shipping provider relation
   */
  @ManyToOne(() => ShippingProvider)
  @JoinColumn({ name: "shipping_provider_id" })
  shipping_provider?: ShippingProvider;

  /**
   * Tracking number
   */
  @Column({ type: "varchar", length: 100, nullable: true })
  @Index()
  tracking_number?: string;

  /**
   * Fulfillment status
   */
  @Column({
    type: "enum",
    enum: FulfillmentStatus,
    default: FulfillmentStatus.PENDING,
  })
  @Index()
  fulfillment_status: FulfillmentStatus;

  /**
   * Estimated delivery date
   */
  @Column({ type: "timestamp", nullable: true })
  estimated_delivery_at?: Date;

  /**
   * Actual delivered date
   */
  @Column({ type: "timestamp", nullable: true })
  delivered_at?: Date;

  /**
   * Tracking information from logistics API
   */
  @Column({ type: "json", nullable: true })
  tracking_info?: {
    traces?: TrackingTrace[];
    last_updated_at?: string;
    [key: string]: any;
  };

  /**
   * Additional metadata
   */
  @Column({ type: "json", nullable: true })
  custom_metadata?: {
    shipper_name?: string;
    shipper_phone?: string;
    shipping_note?: string;
    [key: string]: any;
  };
}

/**
 * Tracking trace entry
 */
export interface TrackingTrace {
  time: string;           // Timestamp
  status: string;         // Status description
  location?: string;      // Location
  description: string;    // Detailed description
}
