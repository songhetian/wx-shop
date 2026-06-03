/**
 * Role Model
 * 
 * Represents a role in the RBAC system.
 * Roles can be assigned to users and have associated permissions.
 * 
 * **Validates: Requirements 12.1, 12.2, 12.3**
 */

import { Entity, Column, PrimaryColumn, CreateDateColumn, UpdateDateColumn, ManyToMany, JoinTable } from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";
import { Permission } from "./permission";

@Entity()
export class Role extends BaseEntity {
  @PrimaryColumn()
  id: string;

  @Column({ type: "varchar", length: 100, unique: true })
  name: string;

  @Column({ type: "text", nullable: true })
  description: string;

  @Column({ type: "boolean", default: false })
  is_preset: boolean;

  @ManyToMany(() => Permission, { cascade: true, eager: true })
  @JoinTable({
    name: "role_permission",
    joinColumn: { name: "role_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "permission_id", referencedColumnName: "id" },
  })
  permissions: Permission[];

  @CreateDateColumn({ type: "timestamp" })
  created_at: Date;

  @UpdateDateColumn({ type: "timestamp" })
  updated_at: Date;

  /**
   * Before insert hook to generate ID
   */
  beforeInsert() {
    this.id = generateEntityId(this.id, "role");
  }
}
