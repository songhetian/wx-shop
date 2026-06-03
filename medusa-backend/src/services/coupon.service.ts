import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager, Repository } from "typeorm";
import { Coupon, CouponType } from "../models/coupon";
import { CustomerCoupon, CustomerCouponStatus } from "../models/customer-coupon";
import { MedusaError } from "@medusajs/utils";

type InjectedDependencies = {
  manager: EntityManager;
  couponRepository: Repository<Coupon>;
  customerCouponRepository: Repository<CustomerCoupon>;
};

export interface CreateCouponInput {
  code: string;
  title: string;
  description?: string;
  type: CouponType;
  value: number;
  minimum_amount?: number;
  maximum_amount?: number;
  usage_limit?: number;
  customer_usage_limit?: number;
  valid_from?: Date;
  valid_until?: Date;
  is_active?: boolean;
  is_stackable?: boolean;
  metadata?: Record<string, any>;
}

export interface UpdateCouponInput {
  title?: string;
  description?: string;
  value?: number;
  minimum_amount?: number;
  maximum_amount?: number;
  usage_limit?: number;
  customer_usage_limit?: number;
  valid_from?: Date;
  valid_until?: Date;
  is_active?: boolean;
  is_stackable?: boolean;
  metadata?: Record<string, any>;
}

export interface IssueCouponInput {
  coupon_id: string;
  customer_ids: string[];
}

export interface ValidateCouponInput {
  code: string;
  customer_id: string;
  order_amount: number;
}

export interface ApplyCouponInput {
  code: string;
  customer_id: string;
  order_id: string;
  order_amount: number;
}

export class CouponService extends TransactionBaseService {
  protected manager_: EntityManager;
  protected transactionManager_: EntityManager | undefined;
  protected readonly couponRepository_: Repository<Coupon>;
  protected readonly customerCouponRepository_: Repository<CustomerCoupon>;

  constructor({ manager, couponRepository, customerCouponRepository }: InjectedDependencies) {
    super(arguments[0]);
    this.manager_ = manager;
    this.couponRepository_ = couponRepository;
    this.customerCouponRepository_ = customerCouponRepository;
  }

  /**
   * Create a new coupon
   */
  async create(data: CreateCouponInput): Promise<Coupon> {
    return this.atomicPhase_(async (manager) => {
      const couponRepo = manager.getRepository(Coupon);

      // Check if code already exists
      const existing = await couponRepo.findOne({ where: { code: data.code } });
      if (existing) {
        throw new MedusaError(
          MedusaError.Types.DUPLICATE_ERROR,
          `Coupon with code "${data.code}" already exists`
        );
      }

      // Validate coupon data
      this.validateCouponData(data);

      const coupon = couponRepo.create(data);
      return await couponRepo.save(coupon);
    });
  }

  /**
   * Update a coupon
   */
  async update(id: string, data: UpdateCouponInput): Promise<Coupon> {
    return this.atomicPhase_(async (manager) => {
      const couponRepo = manager.getRepository(Coupon);

      const coupon = await this.retrieve(id);

      Object.assign(coupon, data);

      return await couponRepo.save(coupon);
    });
  }

  /**
   * Retrieve a coupon by ID
   */
  async retrieve(id: string): Promise<Coupon> {
    const couponRepo = this.manager_.getRepository(Coupon);
    const coupon = await couponRepo.findOne({ where: { id } });

    if (!coupon) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, `Coupon with id "${id}" not found`);
    }

    return coupon;
  }

  /**
   * Retrieve a coupon by code
   */
  async retrieveByCode(code: string): Promise<Coupon> {
    const couponRepo = this.manager_.getRepository(Coupon);
    const coupon = await couponRepo.findOne({ where: { code } });

    if (!coupon) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, `Coupon with code "${code}" not found`);
    }

    return coupon;
  }

  /**
   * List coupons with optional filters
   */
  async list(filters: any = {}): Promise<Coupon[]> {
    const couponRepo = this.manager_.getRepository(Coupon);
    return await couponRepo.find({ where: filters });
  }

  /**
   * Delete a coupon
   */
  async delete(id: string): Promise<void> {
    return this.atomicPhase_(async (manager) => {
      const couponRepo = manager.getRepository(Coupon);
      const coupon = await this.retrieve(id);
      await couponRepo.remove(coupon);
    });
  }

  /**
   * Issue coupons to customers
   */
  async issueCoupons(data: IssueCouponInput): Promise<CustomerCoupon[]> {
    return this.atomicPhase_(async (manager) => {
      const customerCouponRepo = manager.getRepository(CustomerCoupon);

      // Verify coupon exists
      const coupon = await this.retrieve(data.coupon_id);

      const customerCoupons: CustomerCoupon[] = [];

      for (const customer_id of data.customer_ids) {
        // Check if customer already has this coupon
        const existing = await customerCouponRepo.findOne({
          where: {
            customer_id,
            coupon_id: data.coupon_id,
          },
        });

        if (existing) {
          // Skip if already issued
          continue;
        }

        const customerCoupon = customerCouponRepo.create({
          customer_id,
          coupon_id: data.coupon_id,
          status: CustomerCouponStatus.AVAILABLE,
        });

        customerCoupons.push(await customerCouponRepo.save(customerCoupon));
      }

      return customerCoupons;
    });
  }

  /**
   * Customer claims a coupon by code
   */
  async claimCoupon(code: string, customer_id: string): Promise<CustomerCoupon> {
    return this.atomicPhase_(async (manager) => {
      const customerCouponRepo = manager.getRepository(CustomerCoupon);

      const coupon = await this.retrieveByCode(code);

      // Check if coupon is active
      if (!coupon.is_active) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Coupon is not active");
      }

      // Check validity period
      const now = new Date();
      if (coupon.valid_from && now < coupon.valid_from) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Coupon is not yet valid");
      }
      if (coupon.valid_until && now > coupon.valid_until) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Coupon has expired");
      }

      // Check usage limit
      if (coupon.usage_limit && coupon.usage_count >= coupon.usage_limit) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Coupon usage limit reached");
      }

      // Check if customer already has this coupon
      const existingCount = await customerCouponRepo.count({
        where: {
          customer_id,
          coupon_id: coupon.id,
        },
      });

      if (existingCount >= coupon.customer_usage_limit) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Customer has reached the usage limit for this coupon"
        );
      }

      const customerCoupon = customerCouponRepo.create({
        customer_id,
        coupon_id: coupon.id,
        status: CustomerCouponStatus.AVAILABLE,
      });

      return await customerCouponRepo.save(customerCoupon);
    });
  }

  /**
   * Validate if a coupon can be used
   */
  async validateCoupon(data: ValidateCouponInput): Promise<{
    valid: boolean;
    discount: number;
    message?: string;
  }> {
    try {
      const coupon = await this.retrieveByCode(data.code);

      // Check if coupon is active
      if (!coupon.is_active) {
        return { valid: false, discount: 0, message: "Coupon is not active" };
      }

      // Check validity period
      const now = new Date();
      if (coupon.valid_from && now < coupon.valid_from) {
        return { valid: false, discount: 0, message: "Coupon is not yet valid" };
      }
      if (coupon.valid_until && now > coupon.valid_until) {
        return { valid: false, discount: 0, message: "Coupon has expired" };
      }

      // Check usage limit
      if (coupon.usage_limit && coupon.usage_count >= coupon.usage_limit) {
        return { valid: false, discount: 0, message: "Coupon usage limit reached" };
      }

      // Check if customer has this coupon
      const customerCoupon = await this.customerCouponRepository_.findOne({
        where: {
          customer_id: data.customer_id,
          coupon_id: coupon.id,
          status: CustomerCouponStatus.AVAILABLE,
        },
      });

      if (!customerCoupon) {
        return { valid: false, discount: 0, message: "Customer does not have this coupon" };
      }

      // Check minimum amount
      if (data.order_amount < coupon.minimum_amount) {
        return {
          valid: false,
          discount: 0,
          message: `Minimum order amount is ${coupon.minimum_amount / 100}`,
        };
      }

      // Calculate discount
      const discount = this.calculateDiscount(coupon, data.order_amount);

      return { valid: true, discount };
    } catch (error: unknown) {
      return { valid: false, discount: 0, message: (error as Error).message };
    }
  }

  /**
   * Apply a coupon to an order
   */
  async applyCoupon(data: ApplyCouponInput): Promise<{
    discount: number;
    customer_coupon_id: string;
  }> {
    return this.atomicPhase_(async (manager) => {
      const couponRepo = manager.getRepository(Coupon);
      const customerCouponRepo = manager.getRepository(CustomerCoupon);

      // Validate coupon
      const validation = await this.validateCoupon({
        code: data.code,
        customer_id: data.customer_id,
        order_amount: data.order_amount,
      });

      if (!validation.valid) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, validation.message || 'Validation failed');
      }

      const coupon = await this.retrieveByCode(data.code);

      // Find customer coupon
      const customerCoupon = await customerCouponRepo.findOne({
        where: {
          customer_id: data.customer_id,
          coupon_id: coupon.id,
          status: CustomerCouponStatus.AVAILABLE,
        },
      });

      if (!customerCoupon) {
        throw new MedusaError(MedusaError.Types.NOT_FOUND, "Customer coupon not found");
      }

      // Mark coupon as used
      customerCoupon.status = CustomerCouponStatus.USED;
      customerCoupon.used_at = new Date();
      customerCoupon.order_id = data.order_id;
      await customerCouponRepo.save(customerCoupon);

      // Increment usage count
      coupon.usage_count += 1;
      await couponRepo.save(coupon);

      return {
        discount: validation.discount,
        customer_coupon_id: customerCoupon.id,
      };
    });
  }

  /**
   * Release a coupon (e.g., when order is cancelled)
   */
  async releaseCoupon(customer_coupon_id: string): Promise<void> {
    return this.atomicPhase_(async (manager) => {
      const couponRepo = manager.getRepository(Coupon);
      const customerCouponRepo = manager.getRepository(CustomerCoupon);

      const customerCoupon = await customerCouponRepo.findOne({
        where: { id: customer_coupon_id },
        relations: ["coupon"],
      });

      if (!customerCoupon) {
        throw new MedusaError(MedusaError.Types.NOT_FOUND, "Customer coupon not found");
      }

      if (customerCoupon.status !== CustomerCouponStatus.USED) {
        return; // Already released or not used
      }

      // Mark as available again
      customerCoupon.status = CustomerCouponStatus.AVAILABLE;
      customerCoupon.used_at = null as any;
      customerCoupon.order_id = null as any;
      await customerCouponRepo.save(customerCoupon);

      // Decrement usage count
      const coupon = await couponRepo.findOne({ where: { id: customerCoupon.coupon_id } });
      if (coupon && coupon.usage_count > 0) {
        coupon.usage_count -= 1;
        await couponRepo.save(coupon);
      }
    });
  }

  /**
   * Get customer's available coupons
   */
  async getCustomerCoupons(customer_id: string): Promise<CustomerCoupon[]> {
    const customerCouponRepo = this.manager_.getRepository(CustomerCoupon);
    return await customerCouponRepo.find({
      where: {
        customer_id,
        status: CustomerCouponStatus.AVAILABLE,
      },
      relations: ["coupon"],
    });
  }

  /**
   * Calculate discount amount based on coupon type
   */
  private calculateDiscount(coupon: Coupon, order_amount: number): number {
    let discount = 0;

    switch (coupon.type) {
      case CouponType.FIXED:
        discount = coupon.value;
        break;
      case CouponType.PERCENTAGE:
        discount = Math.floor((order_amount * coupon.value) / 100);
        break;
      case CouponType.FREE_SHIPPING:
        discount = 0; // Shipping discount handled separately
        break;
    }

    // Apply maximum discount limit if set
    if (coupon.maximum_amount && discount > coupon.maximum_amount) {
      discount = coupon.maximum_amount;
    }

    // Discount cannot exceed order amount
    if (discount > order_amount) {
      discount = order_amount;
    }

    return discount;
  }

  /**
   * Validate coupon data
   */
  private validateCouponData(data: CreateCouponInput): void {
    if (!data.code || data.code.trim().length === 0) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Coupon code is required");
    }

    if (!data.title || data.title.trim().length === 0) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Coupon title is required");
    }

    if (data.value <= 0) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Coupon value must be positive");
    }

    if (data.type === CouponType.PERCENTAGE && data.value > 100) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Percentage discount cannot exceed 100%"
      );
    }

    if (data.minimum_amount && data.minimum_amount < 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Minimum amount cannot be negative"
      );
    }

    if (data.usage_limit && data.usage_limit <= 0) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Usage limit must be positive");
    }

    if (data.customer_usage_limit && data.customer_usage_limit <= 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Customer usage limit must be positive"
      );
    }

    if (data.valid_from && data.valid_until && data.valid_from > data.valid_until) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Valid from date must be before valid until date"
      );
    }
  }
}

export default CouponService;
