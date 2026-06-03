/**
 * Admin User Model
 * 
 * Represents an admin user account for the management portal.
 * Separate from customer accounts, with role-based access control.
 * 
 * **Validates: Requirements 12.7**
 */

import { Entity, Column, PrimaryColumn, CreateDateColumn, UpdateDateColumn, ManyToMany, JoinTable } from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";
import { Role } from "./role";

export enum AdminUserStatus {
  ACTIVE = "active",
  DISABLED = "disabled",
}

@Entity()
export class AdminUser extends BaseEntity {
  @PrimaryColumn()
  id: string;

  @Column({ type: "varchar", length: 255, unique: true })
  email: string;

  @Column({ type: "varchar", length: 255 })
  password_hash: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  first_name: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  last_name: string;

  @Column({
    type: "enum",
    enum: AdminUserStatus,
    default: AdminUserStatus.ACTIVE,
  })
  status: AdminUserStatus;

  @Column({ type: "timestamp", nullable: true })
  last_login_at: Date;

  @Column({ type: "int", default: 0 })
  failed_login_attempts: number;

  @Column({ type: "timestamp", nullable: true })
  locked_until: Date;

  @ManyToMany(() => Role, { cascade: true, eager: true })
  @JoinTable({
    name: "user_role",
    joinColumn: { name: "user_id", referencedColumnName: "id" },
    inverseJoinColumn: { name: "role_id", referencedColumnName: "id" },
  })
  roles: Role[];

  @Column({ type: "json", nullable: true })
  metadata: Record<string, any>;

  @CreateDateColumn({ type: "timestamp" })
  created_at: Date;

  @UpdateDateColumn({ type: "timestamp" })
  updated_at: Date;

  /**
   * Before insert hook to generate ID
   */
  beforeInsert() {
    this.id = generateEntityId(this.id, "admin");
  }
}
