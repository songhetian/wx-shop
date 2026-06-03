import { BeforeInsert, Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { BaseEntity, Customer } from "@medusajs/medusa";
import { generateEntityId } from "@medusajs/medusa/dist/utils";
import { Coupon } from "./coupon";

export enum CustomerCouponStatus {
  AVAILABLE = "available",
  USED = "used",
  EXPIRED = "expired",
}

@Entity()
@Index(["customer_id", "coupon_id"], { unique: true })
export class CustomerCoupon extends BaseEntity {
  @Index()
  @Column({ type: "varchar" })
  customer_id: string;

  @ManyToOne(() => Customer)
  @JoinColumn({ name: "customer_id" })
  customer: Customer;

  @Index()
  @Column({ type: "varchar" })
  coupon_id: string;

  @ManyToOne(() => Coupon, (coupon) => coupon.customer_coupons)
  @JoinColumn({ name: "coupon_id" })
  coupon: Coupon;

  @Column({
    type: "enum",
    enum: CustomerCouponStatus,
    default: CustomerCouponStatus.AVAILABLE,
  })
  status: CustomerCouponStatus;

  @Column({ type: "timestamp", nullable: true })
  used_at: Date;

  @Column({ type: "varchar", nullable: true })
  order_id: string;

  @Column({ type: "json", nullable: true })
  metadata: Record<string, any>;

  @BeforeInsert()
  private beforeInsert(): void {
    this.id = generateEntityId(this.id, "cc");
  }
}
