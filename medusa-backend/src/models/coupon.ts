import { BeforeInsert, Column, Entity, Index, OneToMany } from "typeorm";
import { BaseEntity } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";
import { CustomerCoupon } from "./customer-coupon";

export enum CouponType {
  FIXED = "fixed",
  PERCENTAGE = "percentage",
  FREE_SHIPPING = "free_shipping",
}

@Entity()
export class Coupon extends BaseEntity {
  @Index({ unique: true })
  @Column({ type: "varchar", length: 50 })
  code: string;

  @Column({ type: "varchar", length: 255 })
  title: string;

  @Column({ type: "text", nullable: true })
  description: string;

  @Column({
    type: "enum",
    enum: CouponType,
  })
  type: CouponType;

  @Column({ type: "int" })
  value: number;

  @Column({ type: "int", default: 0 })
  minimum_amount: number;

  @Column({ type: "int", nullable: true })
  maximum_amount: number;

  @Column({ type: "int", nullable: true })
  usage_limit: number;

  @Column({ type: "int", default: 0 })
  usage_count: number;

  @Column({ type: "int", default: 1 })
  customer_usage_limit: number;

  @Column({ type: "timestamp", nullable: true })
  valid_from: Date;

  @Column({ type: "timestamp", nullable: true })
  valid_until: Date;

  @Column({ type: "boolean", default: true })
  is_active: boolean;

  @Column({ type: "boolean", default: false })
  is_stackable: boolean;

  @Column({ type: "json", nullable: true })
  metadata: Record<string, any>;

  @OneToMany(() => CustomerCoupon, (customerCoupon) => customerCoupon.coupon)
  customer_coupons: CustomerCoupon[];

  @BeforeInsert()
  private beforeInsert(): void {
    this.id = generateEntityId(this.id, "coupon");
  }
}
