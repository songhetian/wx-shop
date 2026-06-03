import { Router } from "express";
import { CouponService } from "../../../services/coupon.service";
import { authenticate } from "../../middlewares/authenticate";

const router = Router();

/**
 * @route POST /store/coupons/claim
 * @desc Claim a coupon by code
 * @access Customer
 */
router.post("/claim", authenticate(), async (req, res) => {
  try {
    const couponService: CouponService = req.scope.resolve("couponService");
    const { code } = req.body;
    const customer_id = req.user?.customer_id || req.user?.id;

    if (!customer_id) {
      return res.status(401).json({
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
    }

    if (!code) {
      return res.status(400).json({
        error: {
          code: "INVALID_DATA",
          message: "Coupon code is required",
        },
      });
    }

    const customerCoupon = await couponService.claimCoupon(code, customer_id);

    res.status(201).json({
      data: { customer_coupon: customerCoupon },
    });
  } catch (error: unknown) {
    res.status(400).json({
      error: {
        code: (error as any).type || "COUPON_CLAIM_ERROR",
        message: (error as Error).message,
      },
    });
  }
});

/**
 * @route GET /store/coupons/me
 * @desc Get customer's available coupons
 * @access Customer
 */
router.get("/me", authenticate(), async (req, res) => {
  try {
    const couponService: CouponService = req.scope.resolve("couponService");
    const customer_id = req.user?.customer_id || req.user?.id;

    if (!customer_id) {
      return res.status(401).json({
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
    }

    const customerCoupons = await couponService.getCustomerCoupons(customer_id);

    res.json({
      data: { coupons: customerCoupons },
      meta: { count: customerCoupons.length },
    });
  } catch (error: unknown) {
    res.status(400).json({
      error: {
        code: "COUPON_LIST_ERROR",
        message: (error as Error).message,
      },
    });
  }
});

/**
 * @route POST /store/coupons/validate
 * @desc Validate a coupon for an order
 * @access Customer
 */
router.post("/validate", authenticate(), async (req, res) => {
  try {
    const couponService: CouponService = req.scope.resolve("couponService");
    const { code, order_amount } = req.body;
    const customer_id = req.user?.customer_id || req.user?.id;

    if (!customer_id) {
      return res.status(401).json({
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
    }

    if (!code || order_amount === undefined) {
      return res.status(400).json({
        error: {
          code: "INVALID_DATA",
          message: "Coupon code and order_amount are required",
        },
      });
    }

    const validation = await couponService.validateCoupon({
      code,
      customer_id,
      order_amount,
    });

    res.json({
      data: validation,
    });
  } catch (error: unknown) {
    res.status(400).json({
      error: {
        code: "COUPON_VALIDATE_ERROR",
        message: (error as Error).message,
      },
    });
  }
});

export default router;
