/**
 * Analytics Service
 * 
 * Provides data analytics and statistics for sales, customers, and products.
 * Supports date range filtering and aggregation.
 * 
 * **Validates: Requirements 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7**
 */

import { EntityManager } from "typeorm";
import { Order, Customer, Product, ProductVariant } from "@medusajs/medusa";

export interface DateRangeFilter {
  start_date?: Date;
  end_date?: Date;
}

export enum AggregationPeriod {
  DAILY = "daily",
  WEEKLY = "weekly",
  MONTHLY = "monthly",
  YEARLY = "yearly",
}

export interface SalesAnalytics {
  today: SalesSummary;
  yesterday: SalesSummary;
  this_month: SalesSummary;
}

export interface SalesSummary {
  sales_amount: number;
  order_count: number;
  average_order_value: number;
}

export interface CustomerAnalytics {
  new_users: number;
  active_users: number;
  consuming_users: number;
  internal_user_ratio: number;
  external_user_ratio: number;
  total_users: number;
}

export interface ProductAnalytics {
  hot_selling_products: ProductSalesData[];
  slow_moving_products: ProductSalesData[];
  inventory_warning_products: ProductInventoryData[];
}

export interface ProductSalesData {
  product_id: string;
  product_title: string;
  variant_id: string;
  variant_title: string;
  sales_count: number;
  sales_amount: number;
}

export interface ProductInventoryData {
  product_id: string;
  product_title: string;
  variant_id: string;
  variant_title: string;
  current_inventory: number;
  warning_threshold: number;
}

export interface SalesTrendData {
  date: string;
  sales_amount: number;
  order_count: number;
}

export interface MarketingAnalytics {
  coupon_statistics: CouponStatistics;
  promotion_statistics: PromotionStatistics;
}

export interface CouponStatistics {
  total_issued: number;
  total_claimed: number;
  total_used: number;
  claim_rate: number;
  usage_rate: number;
  redemption_rate: number;
}

export interface PromotionStatistics {
  active_promotions: number;
  total_participants: number;
  total_discount_amount: number;
}

export interface LogisticsAnalytics {
  shipment_by_provider: ShipmentByProvider[];
  exception_rate_by_provider: ExceptionRateByProvider[];
  overall_exception_rate: number;
}

export interface ShipmentByProvider {
  provider_id: string;
  provider_name: string;
  shipment_count: number;
  percentage: number;
}

export interface ExceptionRateByProvider {
  provider_id: string;
  provider_name: string;
  total_shipments: number;
  exception_count: number;
  exception_rate: number;
}

export interface SalesAggregation {
  period: string;
  sales_amount: number;
  order_count: number;
  refund_amount: number;
}

export class AnalyticsService {
  private readonly manager: EntityManager;

  constructor(manager: EntityManager) {
    this.manager = manager;
  }

  /**
   * Get sales analytics data
   * Shows today/yesterday/this month sales amount and order count
   */
  async getSalesAnalytics(filters: DateRangeFilter = {}): Promise<SalesAnalytics> {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // Get today's sales
    const todaySales = await this.getSalesSummaryForPeriod(today, now);

    // Get yesterday's sales
    const yesterdayEnd = new Date(today);
    const yesterdaySales = await this.getSalesSummaryForPeriod(yesterday, yesterdayEnd);

    // Get this month's sales
    const thisMonthSales = await this.getSalesSummaryForPeriod(thisMonthStart, now);

    return {
      today: todaySales,
      yesterday: yesterdaySales,
      this_month: thisMonthSales,
    };
  }

  /**
   * Get sales summary for a specific period
   */
  private async getSalesSummaryForPeriod(
    startDate: Date,
    endDate: Date
  ): Promise<SalesSummary> {
    const orderRepo = this.manager.getRepository(Order);

    const result = await orderRepo
      .createQueryBuilder("order")
      .select("COUNT(order.id)", "order_count")
      .addSelect("COALESCE(SUM(order.total), 0)", "sales_amount")
      .where("order.created_at >= :startDate", { startDate })
      .andWhere("order.created_at < :endDate", { endDate })
      .andWhere("order.payment_status = :paymentStatus", { paymentStatus: "captured" })
      .getRawOne();

    const orderCount = parseInt(result.order_count) || 0;
    const salesAmount = parseInt(result.sales_amount) || 0;
    const averageOrderValue = orderCount > 0 ? Math.round(salesAmount / orderCount) : 0;

    return {
      sales_amount: salesAmount,
      order_count: orderCount,
      average_order_value: averageOrderValue,
    };
  }

  /**
   * Get customer analytics data
   * Shows new users, active users, consuming users, and internal/external ratio
   */
  async getCustomerAnalytics(filters: DateRangeFilter = {}): Promise<CustomerAnalytics> {
    const customerRepo = this.manager.getRepository(Customer);
    const orderRepo = this.manager.getRepository(Order);

    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Get new users (registered in the last 30 days or within date range)
    const startDate = filters.start_date || thirtyDaysAgo;
    const endDate = filters.end_date || now;

    const newUsersCount = await customerRepo
      .createQueryBuilder("customer")
      .where("customer.created_at >= :startDate", { startDate })
      .andWhere("customer.created_at <= :endDate", { endDate })
      .getCount();

    // Get active users (users who logged in or made actions in the last 30 days)
    // For simplicity, we'll count users who placed orders in the period
    const activeUsersResult = await orderRepo
      .createQueryBuilder("order")
      .select("COUNT(DISTINCT order.customer_id)", "count")
      .where("order.created_at >= :startDate", { startDate })
      .andWhere("order.created_at <= :endDate", { endDate })
      .getRawOne();

    const activeUsers = parseInt(activeUsersResult.count) || 0;

    // Get consuming users (users who completed paid orders in the period)
    const consumingUsersResult = await orderRepo
      .createQueryBuilder("order")
      .select("COUNT(DISTINCT order.customer_id)", "count")
      .where("order.created_at >= :startDate", { startDate })
      .andWhere("order.created_at <= :endDate", { endDate })
      .andWhere("order.payment_status = :paymentStatus", { paymentStatus: "captured" })
      .getRawOne();

    const consumingUsers = parseInt(consumingUsersResult.count) || 0;

    // Get total users
    const totalUsers = await customerRepo.count();

    // Get internal/external user counts
    const internalUsersCount = await customerRepo
      .createQueryBuilder("customer")
      .where("customer.metadata->>'is_internal' = :isInternal", { isInternal: "true" })
      .getCount();

    const externalUsersCount = totalUsers - internalUsersCount;

    const internalRatio = totalUsers > 0 ? (internalUsersCount / totalUsers) * 100 : 0;
    const externalRatio = totalUsers > 0 ? (externalUsersCount / totalUsers) * 100 : 0;

    return {
      new_users: newUsersCount,
      active_users: activeUsers,
      consuming_users: consumingUsers,
      internal_user_ratio: Math.round(internalRatio * 100) / 100,
      external_user_ratio: Math.round(externalRatio * 100) / 100,
      total_users: totalUsers,
    };
  }

  /**
   * Get product analytics data
   * Shows hot-selling products, slow-moving products, and inventory warnings
   */
  async getProductAnalytics(filters: DateRangeFilter = {}): Promise<ProductAnalytics> {
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const startDate = filters.start_date || thirtyDaysAgo;
    const endDate = filters.end_date || now;

    // Get hot-selling products (top 10 by sales count)
    const hotSellingProducts = await this.getProductSalesData(startDate, endDate, "DESC", 10);

    // Get slow-moving products (bottom 10 by sales count, excluding zero sales)
    const slowMovingProducts = await this.getProductSalesData(startDate, endDate, "ASC", 10);

    // Get inventory warning products (inventory below 10 units)
    const inventoryWarningProducts = await this.getInventoryWarningProducts(10);

    return {
      hot_selling_products: hotSellingProducts,
      slow_moving_products: slowMovingProducts,
      inventory_warning_products: inventoryWarningProducts,
    };
  }

  /**
   * Get product sales data for a period
   */
  private async getProductSalesData(
    startDate: Date,
    endDate: Date,
    order: "ASC" | "DESC",
    limit: number
  ): Promise<ProductSalesData[]> {
    const result = await this.manager.query(
      `
      SELECT 
        p.id as product_id,
        p.title as product_title,
        pv.id as variant_id,
        pv.title as variant_title,
        COUNT(li.id) as sales_count,
        COALESCE(SUM(li.total), 0) as sales_amount
      FROM product p
      INNER JOIN product_variant pv ON p.id = pv.product_id
      LEFT JOIN line_item li ON pv.id = li.variant_id
      LEFT JOIN "order" o ON li.order_id = o.id
      WHERE (o.created_at >= $1 AND o.created_at <= $2 AND o.payment_status = 'captured')
         OR (o.id IS NULL)
      GROUP BY p.id, p.title, pv.id, pv.title
      HAVING COUNT(li.id) > 0
      ORDER BY sales_count ${order}
      LIMIT $3
      `,
      [startDate, endDate, limit]
    );

    return result.map((row: any) => ({
      product_id: row.product_id,
      product_title: row.product_title,
      variant_id: row.variant_id,
      variant_title: row.variant_title,
      sales_count: parseInt(row.sales_count),
      sales_amount: parseInt(row.sales_amount),
    }));
  }

  /**
   * Get products with inventory below threshold
   */
  private async getInventoryWarningProducts(
    threshold: number
  ): Promise<ProductInventoryData[]> {
    const result = await this.manager.query(
      `
      SELECT 
        p.id as product_id,
        p.title as product_title,
        pv.id as variant_id,
        pv.title as variant_title,
        pv.inventory_quantity as current_inventory,
        $1 as warning_threshold
      FROM product p
      INNER JOIN product_variant pv ON p.id = pv.product_id
      WHERE pv.inventory_quantity < $1
        AND pv.manage_inventory = true
      ORDER BY pv.inventory_quantity ASC
      LIMIT 50
      `,
      [threshold]
    );

    return result.map((row: any) => ({
      product_id: row.product_id,
      product_title: row.product_title,
      variant_id: row.variant_id,
      variant_title: row.variant_title,
      current_inventory: parseInt(row.current_inventory),
      warning_threshold: threshold,
    }));
  }

  /**
   * Get sales trend data for last N days
   * Shows daily sales amount and order count
   * 
   * **Validates: Requirement 14.2**
   */
  async getSalesTrend(days: number = 7): Promise<SalesTrendData[]> {
    const now = new Date();
    const startDate = new Date(now);
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    const result = await this.manager.query(
      `
      SELECT 
        DATE(o.created_at) as date,
        COALESCE(SUM(o.total), 0) as sales_amount,
        COUNT(o.id) as order_count
      FROM "order" o
      WHERE o.created_at >= $1
        AND o.created_at < $2
        AND o.payment_status = 'captured'
      GROUP BY DATE(o.created_at)
      ORDER BY date ASC
      `,
      [startDate, now]
    );

    return result.map((row: any) => ({
      date: row.date,
      sales_amount: parseInt(row.sales_amount) || 0,
      order_count: parseInt(row.order_count) || 0,
    }));
  }

  /**
   * Get sales aggregation by period (daily/weekly/monthly/yearly)
   * Shows sales amount, order count, and refund amount
   * 
   * **Validates: Requirement 14.3**
   */
  async getSalesAggregation(
    period: AggregationPeriod,
    filters: DateRangeFilter = {}
  ): Promise<SalesAggregation[]> {
    const now = new Date();
    const startDate = filters.start_date || new Date(now.getFullYear(), 0, 1); // Default to start of year
    const endDate = filters.end_date || now;

    let dateFormat: string;
    let groupBy: string;

    switch (period) {
      case AggregationPeriod.DAILY:
        dateFormat = "TO_CHAR(o.created_at, 'YYYY-MM-DD')";
        groupBy = dateFormat;
        break;
      case AggregationPeriod.WEEKLY:
        dateFormat = "TO_CHAR(DATE_TRUNC('week', o.created_at), 'YYYY-MM-DD')";
        groupBy = "DATE_TRUNC('week', o.created_at)";
        break;
      case AggregationPeriod.MONTHLY:
        dateFormat = "TO_CHAR(o.created_at, 'YYYY-MM')";
        groupBy = dateFormat;
        break;
      case AggregationPeriod.YEARLY:
        dateFormat = "TO_CHAR(o.created_at, 'YYYY')";
        groupBy = dateFormat;
        break;
      default:
        dateFormat = "TO_CHAR(o.created_at, 'YYYY-MM-DD')";
        groupBy = dateFormat;
    }

    const result = await this.manager.query(
      `
      SELECT 
        ${dateFormat} as period,
        COALESCE(SUM(CASE WHEN o.payment_status = 'captured' THEN o.total ELSE 0 END), 0) as sales_amount,
        COUNT(CASE WHEN o.payment_status = 'captured' THEN 1 END) as order_count,
        COALESCE(SUM(CASE WHEN o.payment_status IN ('refunded', 'partially_refunded') THEN o.refunded_total ELSE 0 END), 0) as refund_amount
      FROM "order" o
      WHERE o.created_at >= $1
        AND o.created_at <= $2
      GROUP BY ${groupBy}
      ORDER BY period ASC
      `,
      [startDate, endDate]
    );

    return result.map((row: any) => ({
      period: row.period,
      sales_amount: parseInt(row.sales_amount) || 0,
      order_count: parseInt(row.order_count) || 0,
      refund_amount: parseInt(row.refund_amount) || 0,
    }));
  }

  /**
   * Get marketing activity effectiveness statistics
   * Shows coupon usage rate and activity participation
   * 
   * **Validates: Requirement 14.6**
   */
  async getMarketingAnalytics(filters: DateRangeFilter = {}): Promise<MarketingAnalytics> {
    const now = new Date();
    const startDate = filters.start_date || new Date(now.getFullYear(), now.getMonth(), 1);
    const endDate = filters.end_date || now;

    // Get coupon statistics
    const couponStats = await this.manager.query(
      `
      SELECT 
        COUNT(DISTINCT c.id) as total_issued,
        COALESCE(SUM(c.usage_count), 0) as total_used,
        COUNT(DISTINCT cc.id) as total_claimed
      FROM coupon c
      LEFT JOIN customer_coupon cc ON c.id = cc.coupon_id
      WHERE c.created_at >= $1
        AND c.created_at <= $2
      `,
      [startDate, endDate]
    );

    const totalIssued = parseInt(couponStats[0]?.total_issued) || 0;
    const totalClaimed = parseInt(couponStats[0]?.total_claimed) || 0;
    const totalUsed = parseInt(couponStats[0]?.total_used) || 0;

    const claimRate = totalIssued > 0 ? (totalClaimed / totalIssued) * 100 : 0;
    const usageRate = totalClaimed > 0 ? (totalUsed / totalClaimed) * 100 : 0;
    const redemptionRate = totalIssued > 0 ? (totalUsed / totalIssued) * 100 : 0;

    // Get promotion statistics
    const promotionStats = await this.manager.query(
      `
      SELECT 
        COUNT(DISTINCT p.id) as active_promotions,
        COUNT(DISTINCT o.customer_id) as total_participants,
        COALESCE(SUM(o.discount_total), 0) as total_discount_amount
      FROM promotion p
      LEFT JOIN "order" o ON o.created_at >= p.valid_from 
        AND o.created_at <= p.valid_until
        AND o.discount_total > 0
      WHERE p.is_active = true
        AND p.valid_from >= $1
        AND p.valid_until <= $2
      `,
      [startDate, endDate]
    );

    const activePromotions = parseInt(promotionStats[0]?.active_promotions) || 0;
    const totalParticipants = parseInt(promotionStats[0]?.total_participants) || 0;
    const totalDiscountAmount = parseInt(promotionStats[0]?.total_discount_amount) || 0;

    return {
      coupon_statistics: {
        total_issued: totalIssued,
        total_claimed: totalClaimed,
        total_used: totalUsed,
        claim_rate: Math.round(claimRate * 100) / 100,
        usage_rate: Math.round(usageRate * 100) / 100,
        redemption_rate: Math.round(redemptionRate * 100) / 100,
      },
      promotion_statistics: {
        active_promotions: activePromotions,
        total_participants: totalParticipants,
        total_discount_amount: totalDiscountAmount,
      },
    };
  }

  /**
   * Get logistics data statistics
   * Shows shipment volume by carrier and logistics exception rate
   * 
   * **Validates: Requirement 14.7**
   */
  async getLogisticsAnalytics(filters: DateRangeFilter = {}): Promise<LogisticsAnalytics> {
    const now = new Date();
    const startDate = filters.start_date || new Date(now.getFullYear(), now.getMonth(), 1);
    const endDate = filters.end_date || now;

    // Get shipment count by provider
    const shipmentByProvider = await this.manager.query(
      `
      SELECT 
        sp.id as provider_id,
        sp.name as provider_name,
        COUNT(f.id) as shipment_count
      FROM fulfillment f
      INNER JOIN shipping_provider sp ON f.shipping_provider_id = sp.id
      WHERE f.shipped_at >= $1
        AND f.shipped_at <= $2
      GROUP BY sp.id, sp.name
      ORDER BY shipment_count DESC
      `,
      [startDate, endDate]
    );

    const totalShipments = shipmentByProvider.reduce(
      (sum: number, row: any) => sum + parseInt(row.shipment_count),
      0
    );

    const shipmentData: ShipmentByProvider[] = shipmentByProvider.map((row: any) => {
      const count = parseInt(row.shipment_count);
      return {
        provider_id: row.provider_id,
        provider_name: row.provider_name,
        shipment_count: count,
        percentage: totalShipments > 0 ? Math.round((count / totalShipments) * 10000) / 100 : 0,
      };
    });

    // Get exception rate by provider
    const exceptionByProvider = await this.manager.query(
      `
      SELECT 
        sp.id as provider_id,
        sp.name as provider_name,
        COUNT(f.id) as total_shipments,
        COUNT(CASE WHEN f.fulfillment_status IN ('failed', 'returned') THEN 1 END) as exception_count
      FROM fulfillment f
      INNER JOIN shipping_provider sp ON f.shipping_provider_id = sp.id
      WHERE f.shipped_at >= $1
        AND f.shipped_at <= $2
      GROUP BY sp.id, sp.name
      ORDER BY exception_count DESC
      `,
      [startDate, endDate]
    );

    const exceptionData: ExceptionRateByProvider[] = exceptionByProvider.map((row: any) => {
      const total = parseInt(row.total_shipments);
      const exceptions = parseInt(row.exception_count);
      return {
        provider_id: row.provider_id,
        provider_name: row.provider_name,
        total_shipments: total,
        exception_count: exceptions,
        exception_rate: total > 0 ? Math.round((exceptions / total) * 10000) / 100 : 0,
      };
    });

    // Calculate overall exception rate
    const totalExceptions = exceptionData.reduce((sum, item) => sum + item.exception_count, 0);
    const overallExceptionRate =
      totalShipments > 0 ? Math.round((totalExceptions / totalShipments) * 10000) / 100 : 0;

    return {
      shipment_by_provider: shipmentData,
      exception_rate_by_provider: exceptionData,
      overall_exception_rate: overallExceptionRate,
    };
  }
}

export default AnalyticsService;
