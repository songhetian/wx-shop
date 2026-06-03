/**
 * Admin Analytics Routes
 * 
 * Provides endpoints for sales, customer, and product analytics.
 * Supports date range filtering for all analytics endpoints.
 * 
 * **Validates: Requirements 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7**
 */

import { Router } from "express";
import { AnalyticsService, AggregationPeriod } from "../../../services/analytics.service";

const router = Router();

export default (app: Router) => {
  app.use("/analytics", router);

  /**
   * GET /admin/analytics/sales
   * Get sales analytics data
   * 
   * Query parameters:
   * - start_date: ISO date string (optional)
   * - end_date: ISO date string (optional)
   * 
   * Returns:
   * - today: Today's sales amount and order count
   * - yesterday: Yesterday's sales amount and order count
   * - this_month: This month's sales amount and order count
   */
  router.get("/sales", async (req, res) => {
    try {
      const { start_date, end_date } = req.query;

      const analyticsService = new AnalyticsService(req.scope.resolve("manager"));

      const filters: any = {};
      if (start_date) {
        filters.start_date = new Date(start_date as string);
      }
      if (end_date) {
        filters.end_date = new Date(end_date as string);
      }

      const salesAnalytics = await analyticsService.getSalesAnalytics(filters);

      res.json({
        data: {
          analytics: salesAnalytics,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  });

  /**
   * GET /admin/analytics/customers
   * Get customer analytics data
   * 
   * Query parameters:
   * - start_date: ISO date string (optional, defaults to 30 days ago)
   * - end_date: ISO date string (optional, defaults to now)
   * 
   * Returns:
   * - new_users: Number of new users in the period
   * - active_users: Number of active users in the period
   * - consuming_users: Number of users who made purchases
   * - internal_user_ratio: Percentage of internal users
   * - external_user_ratio: Percentage of external users
   * - total_users: Total number of users
   */
  router.get("/customers", async (req, res) => {
    try {
      const { start_date, end_date } = req.query;

      const analyticsService = new AnalyticsService(req.scope.resolve("manager"));

      const filters: any = {};
      if (start_date) {
        filters.start_date = new Date(start_date as string);
      }
      if (end_date) {
        filters.end_date = new Date(end_date as string);
      }

      const customerAnalytics = await analyticsService.getCustomerAnalytics(filters);

      res.json({
        data: {
          analytics: customerAnalytics,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  });

  /**
   * GET /admin/analytics/products
   * Get product analytics data
   * 
   * Query parameters:
   * - start_date: ISO date string (optional, defaults to 30 days ago)
   * - end_date: ISO date string (optional, defaults to now)
   * 
   * Returns:
   * - hot_selling_products: Top 10 products by sales count
   * - slow_moving_products: Bottom 10 products by sales count
   * - inventory_warning_products: Products with inventory below threshold
   */
  router.get("/products", async (req, res) => {
    try {
      const { start_date, end_date } = req.query;

      const analyticsService = new AnalyticsService(req.scope.resolve("manager"));

      const filters: any = {};
      if (start_date) {
        filters.start_date = new Date(start_date as string);
      }
      if (end_date) {
        filters.end_date = new Date(end_date as string);
      }

      const productAnalytics = await analyticsService.getProductAnalytics(filters);

      res.json({
        data: {
          analytics: productAnalytics,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  });

  /**
   * GET /admin/analytics/sales/trend
   * Get sales trend data for last N days
   * 
   * Query parameters:
   * - days: Number of days (optional, defaults to 7, can be 7 or 30)
   * 
   * Returns:
   * - Array of daily sales data with date, sales_amount, and order_count
   * 
   * **Validates: Requirement 14.2**
   */
  router.get("/sales/trend", async (req, res) => {
    try {
      const { days } = req.query;
      const daysNumber = days ? parseInt(days as string) : 7;

      // Validate days parameter
      if (![7, 30].includes(daysNumber)) {
        return res.status(400).json({
          error: {
            code: "INVALID_PARAMETER",
            message: "Days parameter must be 7 or 30",
          },
        });
      }

      const analyticsService = new AnalyticsService(req.scope.resolve("manager"));
      const trendData = await analyticsService.getSalesTrend(daysNumber);

      res.json({
        data: {
          trend: trendData,
          period: `${daysNumber} days`,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  });

  /**
   * GET /admin/analytics/sales/aggregation
   * Get sales aggregation by period (daily/weekly/monthly/yearly)
   * 
   * Query parameters:
   * - period: Aggregation period (daily, weekly, monthly, yearly) - required
   * - start_date: ISO date string (optional, defaults to start of year)
   * - end_date: ISO date string (optional, defaults to now)
   * 
   * Returns:
   * - Array of aggregated sales data with period, sales_amount, order_count, and refund_amount
   * 
   * **Validates: Requirement 14.3**
   */
  router.get("/sales/aggregation", async (req, res) => {
    try {
      const { period, start_date, end_date } = req.query;

      if (!period) {
        return res.status(400).json({
          error: {
            code: "MISSING_PARAMETER",
            message: "Period parameter is required (daily, weekly, monthly, yearly)",
          },
        });
      }

      const validPeriods = Object.values(AggregationPeriod);
      if (!validPeriods.includes(period as AggregationPeriod)) {
        return res.status(400).json({
          error: {
            code: "INVALID_PARAMETER",
            message: `Period must be one of: ${validPeriods.join(", ")}`,
          },
        });
      }

      const analyticsService = new AnalyticsService(req.scope.resolve("manager"));

      const filters: any = {};
      if (start_date) {
        filters.start_date = new Date(start_date as string);
      }
      if (end_date) {
        filters.end_date = new Date(end_date as string);
      }

      const aggregationData = await analyticsService.getSalesAggregation(
        period as AggregationPeriod,
        filters
      );

      res.json({
        data: {
          aggregation: aggregationData,
          period: period,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  });

  /**
   * GET /admin/analytics/marketing
   * Get marketing activity effectiveness statistics
   * 
   * Query parameters:
   * - start_date: ISO date string (optional, defaults to start of month)
   * - end_date: ISO date string (optional, defaults to now)
   * 
   * Returns:
   * - coupon_statistics: Coupon usage statistics (issued, claimed, used, rates)
   * - promotion_statistics: Promotion participation statistics
   * 
   * **Validates: Requirement 14.6**
   */
  router.get("/marketing", async (req, res) => {
    try {
      const { start_date, end_date } = req.query;

      const analyticsService = new AnalyticsService(req.scope.resolve("manager"));

      const filters: any = {};
      if (start_date) {
        filters.start_date = new Date(start_date as string);
      }
      if (end_date) {
        filters.end_date = new Date(end_date as string);
      }

      const marketingAnalytics = await analyticsService.getMarketingAnalytics(filters);

      res.json({
        data: {
          analytics: marketingAnalytics,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  });

  /**
   * GET /admin/analytics/logistics
   * Get logistics data statistics
   * 
   * Query parameters:
   * - start_date: ISO date string (optional, defaults to start of month)
   * - end_date: ISO date string (optional, defaults to now)
   * 
   * Returns:
   * - shipment_by_provider: Shipment volume by carrier
   * - exception_rate_by_provider: Exception rate by carrier
   * - overall_exception_rate: Overall logistics exception rate
   * 
   * **Validates: Requirement 14.7**
   */
  router.get("/logistics", async (req, res) => {
    try {
      const { start_date, end_date } = req.query;

      const analyticsService = new AnalyticsService(req.scope.resolve("manager"));

      const filters: any = {};
      if (start_date) {
        filters.start_date = new Date(start_date as string);
      }
      if (end_date) {
        filters.end_date = new Date(end_date as string);
      }

      const logisticsAnalytics = await analyticsService.getLogisticsAnalytics(filters);

      res.json({
        data: {
          analytics: logisticsAnalytics,
        },
      });
    } catch (error: unknown) {
      res.status(500).json({
        error: {
          code: "INTERNAL_SERVER_ERROR",
          message: (error as Error).message,
        },
      });
    }
  });

  return router;
};
