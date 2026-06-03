/**
 * System Setting Model
 * 
 * Stores system-wide configuration settings including:
 * - Basic information (customer service phone, about us, privacy policy, after-sales rules)
 * - Scheduled task configuration (timeout periods, warning thresholds)
 * - File management metadata
 */

import { BeforeInsert, Column, Entity, Index } from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";

export enum SettingCategory {
  BASIC_INFO = "basic_info",
  SCHEDULED_TASK = "scheduled_task",
  FILE_MANAGEMENT = "file_management",
  SYSTEM = "system",
}

@Entity()
export class SystemSetting extends BaseEntity {
  /**
   * Setting key (unique identifier)
   * Examples: customer_service_phone, about_us, order_timeout_minutes
   */
  @Index({ unique: true })
  @Column({ type: "varchar", length: 100 })
  key: string;

  /**
   * Setting value (stored as JSON for flexibility)
   */
  @Column({ type: "json" })
  value: any;

  /**
   * Setting category for grouping
   */
  @Column({
    type: "enum",
    enum: SettingCategory,
    default: SettingCategory.SYSTEM,
  })
  category: SettingCategory;

  /**
   * Human-readable label
   */
  @Column({ type: "varchar", length: 255, nullable: true })
  label?: string;

  /**
   * Description of the setting
   */
  @Column({ type: "text", nullable: true })
  description?: string;

  /**
   * Whether the setting is editable via API
   */
  @Column({ type: "boolean", default: true })
  is_editable: boolean;

  /**
   * Metadata for additional information
   */
  @Column({ type: "json", nullable: true })
  metadata?: Record<string, any>;

  @BeforeInsert()
  private beforeInsert(): void {
    this.id = generateEntityId(this.id, "sysset");
  }
}
