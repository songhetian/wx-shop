/**
 * Shipping Provider Model
 * 
 * Represents logistics/shipping companies (e.g., SF Express, YTO, ZTO)
 * Stores provider configuration and API integration parameters.
 */

import { BeforeInsert, Column, Entity, Index } from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";

export enum ShippingProviderStatus {
  ACTIVE = "active",
  INACTIVE = "inactive",
}

@Entity()
export class ShippingProvider extends BaseEntity {
  /**
   * Provider name (e.g., "顺丰速运", "圆通速递")
   */
  @Column({ type: "varchar", length: 100 })
  name: string;

  /**
   * Provider code (e.g., "sf_express", "yto", "zto")
   */
  @Column({ type: "varchar", length: 50, unique: true })
  @Index()
  code: string;

  /**
   * Contact phone number
   */
  @Column({ type: "varchar", length: 20, nullable: true })
  contact_phone?: string;

  /**
   * Provider status
   */
  @Column({
    type: "enum",
    enum: ShippingProviderStatus,
    default: ShippingProviderStatus.ACTIVE,
  })
  @Index()
  status: ShippingProviderStatus;

  /**
   * API integration parameters
   * Contains API endpoint, credentials, and other configuration
   */
  @Column({ type: "json", nullable: true })
  api_config?: {
    api_url?: string;
    api_key?: string;
    app_id?: string;
    app_secret?: string;
    customer_code?: string; // 客户编码
    [key: string]: any;
  };

  /**
   * Logo URL
   */
  @Column({ type: "varchar", length: 500, nullable: true })
  logo_url?: string;

  /**
   * Description
   */
  @Column({ type: "text", nullable: true })
  description?: string;

  /**
   * Sort order for display
   */
  @Column({ type: "int", default: 0 })
  sort_order: number;

  /**
   * Additional metadata
   */
  @Column({ type: "json", nullable: true })
  metadata?: {
    supported_services?: string[]; // e.g., ["standard", "express", "same_day"]
    coverage_areas?: string[]; // Supported regions
    [key: string]: any;
  };

  @BeforeInsert()
  private beforeInsert(): void {
    this.id = generateEntityId(this.id, "shprov");
  }
}
