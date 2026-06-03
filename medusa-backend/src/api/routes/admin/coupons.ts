import { Router } from "express";
import { CouponService } from "../../../services/coupon.service";
import { authenticate } from "../../middlewares/authenticate";
import { authorize } from "../../middlewares/authorize";

const router = Router();

/**
 * @route POST /admin/coupons
 * @desc Create a new coupon
 * @access Admin
 */
router.post(
  "/",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const couponService: CouponService = req.scope.resolve("couponService");
      const coupon = await couponService.create(req.body);

      res.status(201).json({
        data: { coupon },
      });
    } catch (error: unknown) {
      res.status(400).json({
        error: {
          code: (error as any).type || "COUPON_CREATE_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * @route GET /admin/coupons
 * @desc List all coupons
 * @access Admin
 */
router.get(
  "/",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const couponService: CouponService = req.scope.resolve("couponService");
      const coupons = await couponService.list(req.query);

      res.json({
        data: { coupons },
        meta: { count: coupons.length },
      });
    } catch (error: unknown) {
      res.status(400).json({
        error: {
          code: "COUPON_LIST_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * @route GET /admin/coupons/:id
 * @desc Get a coupon by ID
 * @access Admin
 */
router.get(
  "/:id",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const couponService: CouponService = req.scope.resolve("couponService");
      const coupon = await couponService.retrieve(req.params.id);

      res.json({
        data: { coupon },
      });
    } catch (error: unknown) {
      res.status(404).json({
        error: {
          code: "COUPON_NOT_FOUND",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * @route PUT /admin/coupons/:id
 * @desc Update a coupon
 * @access Admin
 */
router.put(
  "/:id",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const couponService: CouponService = req.scope.resolve("couponService");
      const coupon = await couponService.update(req.params.id, req.body);

      res.json({
        data: { coupon },
      });
    } catch (error: unknown) {
      res.status(400).json({
        error: {
          code: "COUPON_UPDATE_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * @route DELETE /admin/coupons/:id
 * @desc Delete a coupon
 * @access Admin
 */
router.delete(
  "/:id",
  authenticate,
  authorize(["admin"]),
  async (req, res) => {
    try {
      const couponService: CouponService = req.scope.resolve("couponService");
      await couponService.delete(req.params.id);

      res.status(204).send();
    } catch (error: unknown) {
      res.status(400).json({
        error: {
          code: "COUPON_DELETE_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

/**
 * @route POST /admin/coupons/:id/issue
 * @desc Issue coupons to customers
 * @access Admin
 */
router.post(
  "/:id/issue",
  authenticate,
  authorize(["admin", "operator"]),
  async (req, res) => {
    try {
      const couponService: CouponService = req.scope.resolve("couponService");
      const { customer_ids } = req.body;

      if (!customer_ids || !Array.isArray(customer_ids)) {
        return res.status(400).json({
          error: {
            code: "INVALID_DATA",
            message: "customer_ids must be an array",
          },
        });
      }

      const customerCoupons = await couponService.issueCoupons({
        coupon_id: req.params.id,
        customer_ids,
      });

      res.json({
        data: { customer_coupons: customerCoupons },
        meta: { count: customerCoupons.length },
      });
    } catch (error: unknown) {
      res.status(400).json({
        error: {
          code: "COUPON_ISSUE_ERROR",
          message: (error as Error).message,
        },
      });
    }
  }
);

export default router;
