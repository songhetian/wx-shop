/**
 * Operation Log Model
 * 
 * Records all admin user operations including:
 * - Operator information (user ID, username)
 * - Operation timestamp
 * - Operation content (action, resource, details)
 * - IP address
 * - Request metadata (method, path, body)
 * 
 * **Validates: Requirement 15.3**
 */

import { BeforeInsert, Column, Entity, Index } from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";

export enum OperationAction {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  BATCH_UPDATE = "batch_update",
  BATCH_DELETE = "batch_delete",
  EXPORT = "export",
  IMPORT = "import",
  LOGIN = "login",
  LOGOUT = "logout",
  OTHER = "other",
}

export enum OperationResource {
  PRODUCT = "product",
  ORDER = "order",
  CUSTOMER = "customer",
  COUPON = "coupon",
  PROMOTION = "promotion",
  SHIPPING_PROVIDER = "shipping_provider",
  RETURN = "return",
  USER = "user",
  ROLE = "role",
  PERMISSION = "permission",
  SETTING = "setting",
  FILE = "file",
  AUTH = "auth",
  OTHER = "other",
}

@Entity()
export class OperationLog extends BaseEntity {
  /**
   * Operator user ID
   */
  @Index()
  @Column({ type: "varchar", length: 255 })
  operator_id: string;

  /**
   * Operator username or email
   */
  @Column({ type: "varchar", length: 255 })
  operator_name: string;

  /**
   * Operation action type
   */
  @Index()
  @Column({
    type: "enum",
    enum: OperationAction,
    default: OperationAction.OTHER,
  })
  action: OperationAction;

  /**
   * Resource type being operated on
   */
  @Index()
  @Column({
    type: "enum",
    enum: OperationResource,
    default: OperationResource.OTHER,
  })
  resource: OperationResource;

  /**
   * Resource ID (if applicable)
   */
  @Column({ type: "varchar", length: 255, nullable: true })
  resource_id?: string;

  /**
   * Operation description
   */
  @Column({ type: "text" })
  description: string;

  /**
   * HTTP method
   */
  @Column({ type: "varchar", length: 10 })
  method: string;

  /**
   * Request path
   */
  @Column({ type: "varchar", length: 500 })
  path: string;

  /**
   * IP address of the operator
   */
  @Index()
  @Column({ type: "varchar", length: 45 })
  ip_address: string;

  /**
   * User agent string
   */
  @Column({ type: "text", nullable: true })
  user_agent?: string;

  /**
   * Request body (sanitized, sensitive data removed)
   */
  @Column({ type: "json", nullable: true })
  request_body?: Record<string, any>;

  /**
   * Response status code
   */
  @Column({ type: "int", nullable: true })
  status_code?: number;

  /**
   * Operation result (success/failure)
   */
  @Column({ type: "boolean", default: true })
  success: boolean;

  /**
   * Error message (if operation failed)
   */
  @Column({ type: "text", nullable: true })
  error_message?: string;

  /**
   * Operation duration in milliseconds
   */
  @Column({ type: "int", nullable: true })
  duration_ms?: number;

  /**
   * Additional metadata
   */
  @Column({ type: "json", nullable: true })
  metadata?: Record<string, any>;

  @BeforeInsert()
  private beforeInsert(): void {
    this.id = generateEntityId(this.id, "oplog");
  }
}
