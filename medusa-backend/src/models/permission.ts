/**
 * Permission Model
 * 
 * Represents a permission in the RBAC system.
 * Permissions define what actions can be performed on resources.
 * 
 * **Validates: Requirements 12.1, 12.4**
 */

import { Entity, Column, PrimaryColumn, CreateDateColumn, UpdateDateColumn } from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";

@Entity()
export class Permission extends BaseEntity {
  @PrimaryColumn()
  id: string;

  @Column({ type: "varchar", length: 100, unique: true })
  name: string;

  @Column({ type: "varchar", length: 50 })
  resource: string;

  @Column({ type: "varchar", length: 50 })
  action: string;

  @Column({ type: "text", nullable: true })
  description: string;

  @CreateDateColumn({ type: "timestamp" })
  created_at: Date;

  @UpdateDateColumn({ type: "timestamp" })
  updated_at: Date;

  /**
   * Before insert hook to generate ID
   */
  beforeInsert() {
    this.id = generateEntityId(this.id, "perm");
  }
}
