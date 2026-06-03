/**
 * Uploaded File Model
 * 
 * Tracks uploaded files (product images, after-sales evidence, etc.)
 * Provides file management capabilities (view, delete)
 */

import { BeforeInsert, Column, Entity, Index } from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";

export enum FileType {
  PRODUCT_IMAGE = "product_image",
  AFTER_SALES_EVIDENCE = "after_sales_evidence",
  CATEGORY_IMAGE = "category_image",
  BANNER_IMAGE = "banner_image",
  OTHER = "other",
}

@Entity()
export class UploadedFile extends BaseEntity {
  /**
   * Original filename
   */
  @Column({ type: "varchar", length: 255 })
  filename: string;

  /**
   * File URL (can be local path or CDN URL)
   */
  @Column({ type: "text" })
  url: string;

  /**
   * File type/category
   */
  @Column({
    type: "enum",
    enum: FileType,
    default: FileType.OTHER,
  })
  @Index()
  file_type: FileType;

  /**
   * File size in bytes
   */
  @Column({ type: "bigint" })
  size: number;

  /**
   * MIME type
   */
  @Column({ type: "varchar", length: 100 })
  mime_type: string;

  /**
   * Related entity ID (e.g., product_id, return_id)
   */
  @Column({ type: "varchar", length: 255, nullable: true })
  @Index()
  related_entity_id?: string;

  /**
   * Related entity type (e.g., "product", "return")
   */
  @Column({ type: "varchar", length: 50, nullable: true })
  related_entity_type?: string;

  /**
   * User who uploaded the file
   */
  @Column({ type: "varchar", length: 255, nullable: true })
  @Index()
  uploaded_by?: string;

  /**
   * Additional metadata
   */
  @Column({ type: "json", nullable: true })
  metadata?: Record<string, any>;

  @BeforeInsert()
  private beforeInsert(): void {
    this.id = generateEntityId(this.id, "file");
  }
}
