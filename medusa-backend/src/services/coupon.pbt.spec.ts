/**
 * Property-Based Tests for Coupon Service
 * 
 * Tests marketing system properties using fast-check library.
 * 
 * **Validates: Requirements 8.1, 8.3**
 */

import fc from "fast-check";
import { CouponService, CreateCouponInput } from "./coupon.service";
import { CouponType } from "../models/coupon";
import { CustomerCouponStatus } from "../models/customer-coupon";

// Mock dependencies
const mockManager = {
  getRepository: jest.fn(),
  transaction: jest.fn((cb) => cb(mockManager)),
} as any;

const mockCouponRepository = {
  findOne: jest.fn(),
  find: jest.fn(),
  create: jest.fn((data) => ({ id: "coupon_test", ...data })),
  save: jest.fn((data) => Promise.resolve(data)),
  remove: jest.fn(),
  count: jest.fn(),
} as any;

const mockCustomerCouponRepository = {
  findOne: jest.fn(),
  find: jest.fn(),
  create: jest.fn((data) => ({ id: "cc_test", ...data })),
  save: jest.fn((data) => Promise.resolve(data)),
  count: jest.fn(),
} as any;

describe("Coupon Service - Property-Based Tests", () => {
  let couponService: CouponService;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup manager to return repositories
    mockManager.getRepository.mockImplementation((entity) => {
      if (entity === "Coupon" || entity.name === "Coupon") {
        return mockCouponRepository;
      }
      if (entity === "CustomerCoupon" || entity.name === "CustomerCoupon") {
        return mockCustomerCouponRepository;
      }
      return mockCouponRepository;
    });
    
    couponService = new CouponService({
      manager: mockManager,
      couponRepository: mockCouponRepository,
      customerCouponRepository: mockCustomerCouponRepository,
    });
  });

  /**
   * Property 9: 优惠券创建规则正确性
   * 
   * For any valid coupon creation request, the created coupon should contain
   * all required fields and the discount rules should be logically valid.
   * 
   * **Validates: Requirement 8.1**
   */
  describe("Property 9: Coupon Creation Rule Correctness", () => {
    it("should create coupons with valid data and correct validation rules", async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate valid coupon data
          fc.record({
            code: fc.string({ minLength: 3, maxLength: 20 }).map((s) => s.trim().toUpperCase() || "TEST"),
            title: fc.string({ minLength: 1, maxLength: 100 }).map((s) => s.trim() || "Test Coupon"),
            description: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
            type: fc.constantFrom(
              CouponType.FIXED,
              CouponType.PERCENTAGE,
              CouponType.FREE_SHIPPING
            ),
            value: fc.integer({ min: 1, max: 100000 }),
            minimum_amount: fc.integer({ min: 0, max: 50000 }),
            maximum_amount: fc.option(fc.integer({ min: 1000, max: 100000 }), { nil: undefined }),
            usage_limit: fc.option(fc.integer({ min: 1, max: 10000 }), { nil: undefined }),
            customer_usage_limit: fc.integer({ min: 1, max: 10 }),
            valid_from: fc.option(fc.date(), { nil: undefined }),
            valid_until: fc.option(fc.date(), { nil: undefined }),
            is_active: fc.boolean(),
            is_stackable: fc.boolean(),
          }),
          async (couponData) => {
            // Ensure percentage coupons have value <= 100
            if (couponData.type === CouponType.PERCENTAGE && couponData.value > 100) {
              couponData.value = 100;
            }

            // Ensure valid_from is before valid_until
            if (
              couponData.valid_from &&
              couponData.valid_until &&
              couponData.valid_from > couponData.valid_until
            ) {
              [couponData.valid_from, couponData.valid_until] = [
                couponData.valid_until,
                couponData.valid_from,
              ];
            }

            // Mock repository to return null (no existing coupon)
            mockCouponRepository.findOne.mockResolvedValue(null);

            const createdCoupon = await couponService.create(couponData as CreateCouponInput);

            // Property 1: All required fields should be present
            expect(createdCoupon.code).toBe(couponData.code);
            expect(createdCoupon.title).toBe(couponData.title);
            expect(createdCoupon.type).toBe(couponData.type);
            expect(createdCoupon.value).toBe(couponData.value);

            // Property 2: Value constraints should be respected
            expect(createdCoupon.value).toBeGreaterThan(0);
            if (createdCoupon.type === CouponType.PERCENTAGE) {
              expect(createdCoupon.value).toBeLessThanOrEqual(100);
            }

            // Property 3: Minimum amount should be non-negative
            expect(createdCoupon.minimum_amount).toBeGreaterThanOrEqual(0);

            // Property 4: Usage limits should be positive if set
            if (createdCoupon.usage_limit !== null && createdCoupon.usage_limit !== undefined) {
              expect(createdCoupon.usage_limit).toBeGreaterThan(0);
            }
            if (
              createdCoupon.customer_usage_limit !== null &&
              createdCoupon.customer_usage_limit !== undefined
            ) {
              expect(createdCoupon.customer_usage_limit).toBeGreaterThan(0);
            }

            // Property 5: Date range should be valid if both dates are set
            if (createdCoupon.valid_from && createdCoupon.valid_until) {
              expect(createdCoupon.valid_from.getTime()).toBeLessThanOrEqual(
                createdCoupon.valid_until.getTime()
              );
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should reject invalid coupon data", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            code: fc.constantFrom("", "  ", null, undefined),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            type: fc.constantFrom(CouponType.FIXED),
            value: fc.integer({ min: 1, max: 10000 }),
          }),
          async (invalidData) => {
            mockCouponRepository.findOne.mockResolvedValue(null);

            await expect(
              couponService.create(invalidData as any)
            ).rejects.toThrow();
          }
        ),
        { numRuns: 50 }
      );
    });

    it("should reject percentage coupons with value > 100", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 101, max: 1000 }),
          async (invalidPercentage) => {
            mockCouponRepository.findOne.mockResolvedValue(null);

            const couponData = {
              code: "TEST100",
              title: "Test Coupon",
              type: CouponType.PERCENTAGE,
              value: invalidPercentage,
            };

            await expect(
              couponService.create(couponData as CreateCouponInput)
            ).rejects.toThrow(/cannot exceed 100%/);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  /**
   * Property 3: 优惠券使用（幂等性）
   * 
   * For any coupon applied to an order, applying the same coupon multiple times
   * should produce the same discount amount and should not allow duplicate usage.
   * 
   * **Validates: Requirement 8.3**
   */
  describe("Property 3: Coupon Usage Idempotency", () => {
    it("should calculate the same discount for the same coupon and order amount", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            couponType: fc.constantFrom(CouponType.FIXED, CouponType.PERCENTAGE),
            couponValue: fc.integer({ min: 1, max: 10000 }),
            orderAmount: fc.integer({ min: 1000, max: 100000 }),
            minimumAmount: fc.integer({ min: 0, max: 5000 }),
          }),
          async ({ couponType, couponValue, orderAmount, minimumAmount }) => {
            // Adjust percentage value to be valid
            const value = couponType === CouponType.PERCENTAGE
              ? Math.min(couponValue, 100)
              : couponValue;

            const mockCoupon = {
              id: "coupon_test",
              code: "TEST",
              title: "Test Coupon",
              type: couponType,
              value,
              minimum_amount: minimumAmount,
              maximum_amount: null,
              usage_limit: null,
              usage_count: 0,
              customer_usage_limit: 1,
              valid_from: null,
              valid_until: null,
              is_active: true,
              is_stackable: false,
            };

            const mockCustomerCoupon = {
              id: "cc_test",
              customer_id: "customer_test",
              coupon_id: "coupon_test",
              status: CustomerCouponStatus.AVAILABLE,
              used_at: null,
              order_id: null,
            };

            mockCouponRepository.findOne.mockResolvedValue(mockCoupon);
            mockCustomerCouponRepository.findOne.mockResolvedValue(mockCustomerCoupon);

            // Skip if order amount is below minimum
            if (orderAmount < minimumAmount) {
              const validation = await couponService.validateCoupon({
                code: "TEST",
                customer_id: "customer_test",
                order_amount: orderAmount,
              });
              expect(validation.valid).toBe(false);
              return;
            }

            // Validate coupon multiple times
            const validation1 = await couponService.validateCoupon({
              code: "TEST",
              customer_id: "customer_test",
              order_amount: orderAmount,
            });

            const validation2 = await couponService.validateCoupon({
              code: "TEST",
              customer_id: "customer_test",
              order_amount: orderAmount,
            });

            const validation3 = await couponService.validateCoupon({
              code: "TEST",
              customer_id: "customer_test",
              order_amount: orderAmount,
            });

            // Property: All validations should return the same discount
            expect(validation1.valid).toBe(true);
            expect(validation2.valid).toBe(true);
            expect(validation3.valid).toBe(true);
            expect(validation1.discount).toBe(validation2.discount);
            expect(validation2.discount).toBe(validation3.discount);

            // Property: Discount should be deterministic based on coupon type
            let expectedDiscount: number;
            if (couponType === CouponType.FIXED) {
              expectedDiscount = Math.min(value, orderAmount);
            } else {
              // PERCENTAGE
              expectedDiscount = Math.floor((orderAmount * value) / 100);
            }

            expect(validation1.discount).toBe(expectedDiscount);

            // Property: Discount should never exceed order amount
            expect(validation1.discount).toBeLessThanOrEqual(orderAmount);

            // Property: Discount should be non-negative
            expect(validation1.discount).toBeGreaterThanOrEqual(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should prevent duplicate coupon usage for the same customer", async () => {
      // This test verifies that once a coupon is used, it cannot be used again
      // We test this by checking the validation logic rather than full application flow
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            customerId: fc.uuid(),
            orderAmount: fc.integer({ min: 1000, max: 100000 }),
          }),
          async ({ customerId, orderAmount }) => {
            const mockCoupon = {
              id: "coupon_test",
              code: "TEST",
              title: "Test Coupon",
              type: CouponType.FIXED,
              value: 1000,
              minimum_amount: 0,
              maximum_amount: null,
              usage_limit: null,
              usage_count: 0,
              customer_usage_limit: 1,
              valid_from: null,
              valid_until: null,
              is_active: true,
              is_stackable: false,
            };

            // Test 1: Customer has available coupon
            mockCouponRepository.findOne.mockResolvedValue(mockCoupon);
            mockCustomerCouponRepository.findOne.mockResolvedValue({
              id: "cc_test",
              customer_id: customerId,
              coupon_id: "coupon_test",
              status: CustomerCouponStatus.AVAILABLE,
              used_at: null,
              order_id: null,
            });

            const validation1 = await couponService.validateCoupon({
              code: "TEST",
              customer_id: customerId,
              order_amount: orderAmount,
            });

            expect(validation1.valid).toBe(true);

            // Test 2: Customer's coupon is already used (findOne returns null for AVAILABLE status)
            mockCouponRepository.findOne.mockResolvedValue(mockCoupon);
            mockCustomerCouponRepository.findOne.mockResolvedValue(null); // No AVAILABLE coupon found

            const validation2 = await couponService.validateCoupon({
              code: "TEST",
              customer_id: customerId,
              order_amount: orderAmount,
            });

            // Property: Used coupon should not be valid
            expect(validation2.valid).toBe(false);
            expect(validation2.message).toContain("does not have this coupon");
          }
        ),
        { numRuns: 50 }
      );
    });

    it("should respect customer usage limits", async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            customerUsageLimit: fc.integer({ min: 1, max: 5 }),
            existingCount: fc.integer({ min: 0, max: 10 }),
          }),
          async ({ customerUsageLimit, existingCount }) => {
            const mockCoupon = {
              id: "coupon_test",
              code: "TEST",
              title: "Test Coupon",
              type: CouponType.FIXED,
              value: 1000,
              minimum_amount: 0,
              maximum_amount: null,
              usage_limit: null,
              usage_count: 0,
              customer_usage_limit: customerUsageLimit,
              valid_from: null,
              valid_until: null,
              is_active: true,
              is_stackable: false,
            };

            mockCouponRepository.findOne.mockResolvedValue(mockCoupon);
            mockCustomerCouponRepository.count.mockResolvedValue(existingCount);

            if (existingCount >= customerUsageLimit) {
              // Should reject if limit reached
              await expect(
                couponService.claimCoupon("TEST", "customer_test")
              ).rejects.toThrow(/usage limit/);
            } else {
              // Should allow if under limit
              const result = await couponService.claimCoupon("TEST", "customer_test");
              expect(result).toBeDefined();
              expect(result.customer_id).toBe("customer_test");
            }
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  /**
   * Additional Property: Discount Calculation Consistency
   * 
   * For any valid coupon and order amount, the discount calculation should be
   * consistent and follow mathematical rules.
   */
  describe("Property: Discount Calculation Consistency", () => {
    it("should calculate fixed discounts correctly", async () => {
      await fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 10000 }),
          fc.integer({ min: 1000, max: 100000 }),
          (discountValue, orderAmount) => {
            const mockCoupon = {
              type: CouponType.FIXED,
              value: discountValue,
              minimum_amount: 0,
              maximum_amount: null,
            };

            const discount = (couponService as any).calculateDiscount(mockCoupon, orderAmount);

            // Property: Fixed discount should be min(value, orderAmount)
            expect(discount).toBe(Math.min(discountValue, orderAmount));
            expect(discount).toBeLessThanOrEqual(orderAmount);
            expect(discount).toBeGreaterThanOrEqual(0);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should calculate percentage discounts correctly", async () => {
      await fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 100 }),
          fc.integer({ min: 1000, max: 100000 }),
          (percentage, orderAmount) => {
            const mockCoupon = {
              type: CouponType.PERCENTAGE,
              value: percentage,
              minimum_amount: 0,
              maximum_amount: null,
            };

            const discount = (couponService as any).calculateDiscount(mockCoupon, orderAmount);

            // Property: Percentage discount should be floor((orderAmount * percentage) / 100)
            const expectedDiscount = Math.floor((orderAmount * percentage) / 100);
            expect(discount).toBe(expectedDiscount);
            expect(discount).toBeLessThanOrEqual(orderAmount);
            expect(discount).toBeGreaterThanOrEqual(0);

            // Property: Discount should never exceed order amount
            expect(discount).toBeLessThanOrEqual(orderAmount);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should respect maximum discount limits", async () => {
      await fc.assert(
        fc.property(
          fc.integer({ min: 10, max: 100 }),
          fc.integer({ min: 10000, max: 100000 }),
          fc.integer({ min: 500, max: 5000 }),
          (percentage, orderAmount, maxDiscount) => {
            const mockCoupon = {
              type: CouponType.PERCENTAGE,
              value: percentage,
              minimum_amount: 0,
              maximum_amount: maxDiscount,
            };

            const discount = (couponService as any).calculateDiscount(mockCoupon, orderAmount);

            // Property: Discount should not exceed maximum_amount
            expect(discount).toBeLessThanOrEqual(maxDiscount);
            expect(discount).toBeLessThanOrEqual(orderAmount);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
