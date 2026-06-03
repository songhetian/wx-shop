/**
 * Analytics Service Unit Tests
 * 
 * Tests for the analytics service functionality.
 */

import { AnalyticsService } from "./analytics.service";

describe("AnalyticsService", () => {
  let analyticsService: AnalyticsService;
  let mockManager: any;

  beforeEach(() => {
    // Create mock entity manager
    mockManager = {
      getRepository: jest.fn(),
      query: jest.fn(),
    };

    analyticsService = new AnalyticsService(mockManager);
  });

  describe("getSalesAnalytics", () => {
    it("should return sales analytics for today, yesterday, and this month", async () => {
      // Mock order repository
      const mockOrderRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnThis(),
          addSelect: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          getRawOne: jest.fn().mockResolvedValue({
            order_count: "10",
            sales_amount: "100000",
          }),
        }),
      };

      mockManager.getRepository.mockReturnValue(mockOrderRepo);

      const result = await analyticsService.getSalesAnalytics();

      expect(result).toHaveProperty("today");
      expect(result).toHaveProperty("yesterday");
      expect(result).toHaveProperty("this_month");
      expect(result.today).toHaveProperty("sales_amount");
      expect(result.today).toHaveProperty("order_count");
      expect(result.today).toHaveProperty("average_order_value");
    });

    it("should calculate average order value correctly", async () => {
      const mockOrderRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnThis(),
          addSelect: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          getRawOne: jest.fn().mockResolvedValue({
            order_count: "5",
            sales_amount: "50000",
          }),
        }),
      };

      mockManager.getRepository.mockReturnValue(mockOrderRepo);

      const result = await analyticsService.getSalesAnalytics();

      // Average = 50000 / 5 = 10000
      expect(result.today.average_order_value).toBe(10000);
    });

    it("should handle zero orders gracefully", async () => {
      const mockOrderRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnThis(),
          addSelect: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          getRawOne: jest.fn().mockResolvedValue({
            order_count: "0",
            sales_amount: "0",
          }),
        }),
      };

      mockManager.getRepository.mockReturnValue(mockOrderRepo);

      const result = await analyticsService.getSalesAnalytics();

      expect(result.today.order_count).toBe(0);
      expect(result.today.sales_amount).toBe(0);
      expect(result.today.average_order_value).toBe(0);
    });
  });

  describe("getCustomerAnalytics", () => {
    it("should return customer analytics with user counts and ratios", async () => {
      const mockCustomerRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          getCount: jest.fn().mockResolvedValue(50),
        }),
        count: jest.fn().mockResolvedValue(100),
      };

      const mockOrderRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          getRawOne: jest.fn().mockResolvedValue({
            count: "30",
          }),
        }),
      };

      mockManager.getRepository.mockImplementation((entity: any) => {
        if (entity.name === "Customer") return mockCustomerRepo;
        if (entity.name === "Order") return mockOrderRepo;
        return mockCustomerRepo;
      });

      const result = await analyticsService.getCustomerAnalytics();

      expect(result).toHaveProperty("new_users");
      expect(result).toHaveProperty("active_users");
      expect(result).toHaveProperty("consuming_users");
      expect(result).toHaveProperty("internal_user_ratio");
      expect(result).toHaveProperty("external_user_ratio");
      expect(result).toHaveProperty("total_users");
      expect(result.total_users).toBe(100);
    });

    it("should calculate user ratios correctly", async () => {
      const mockCustomerRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          getCount: jest.fn().mockResolvedValueOnce(10).mockResolvedValueOnce(30),
        }),
        count: jest.fn().mockResolvedValue(100),
      };

      const mockOrderRepo = {
        createQueryBuilder: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          andWhere: jest.fn().mockReturnThis(),
          getRawOne: jest.fn().mockResolvedValue({
            count: "20",
          }),
        }),
      };

      mockManager.getRepository.mockImplementation((entity: any) => {
        if (entity.name === "Customer") return mockCustomerRepo;
        if (entity.name === "Order") return mockOrderRepo;
        return mockCustomerRepo;
      });

      const result = await analyticsService.getCustomerAnalytics();

      // Internal ratio should be 30%
      expect(result.internal_user_ratio).toBe(30);
      // External ratio should be 70%
      expect(result.external_user_ratio).toBe(70);
    });
  });

  describe("getProductAnalytics", () => {
    it("should return product analytics with hot-selling, slow-moving, and warning products", async () => {
      mockManager.query.mockResolvedValueOnce([
        {
          product_id: "prod_1",
          product_title: "Hot Product",
          variant_id: "var_1",
          variant_title: "Default",
          sales_count: "100",
          sales_amount: "10000",
        },
      ]).mockResolvedValueOnce([
        {
          product_id: "prod_2",
          product_title: "Slow Product",
          variant_id: "var_2",
          variant_title: "Default",
          sales_count: "5",
          sales_amount: "500",
        },
      ]).mockResolvedValueOnce([
        {
          product_id: "prod_3",
          product_title: "Low Stock Product",
          variant_id: "var_3",
          variant_title: "Default",
          current_inventory: "3",
          warning_threshold: 10,
        },
      ]);

      const result = await analyticsService.getProductAnalytics();

      expect(result).toHaveProperty("hot_selling_products");
      expect(result).toHaveProperty("slow_moving_products");
      expect(result).toHaveProperty("inventory_warning_products");
      expect(result.hot_selling_products).toHaveLength(1);
      expect(result.slow_moving_products).toHaveLength(1);
      expect(result.inventory_warning_products).toHaveLength(1);
    });

    it("should parse product sales data correctly", async () => {
      mockManager.query.mockResolvedValueOnce([
        {
          product_id: "prod_1",
          product_title: "Test Product",
          variant_id: "var_1",
          variant_title: "Default",
          sales_count: "50",
          sales_amount: "5000",
        },
      ]).mockResolvedValueOnce([]).mockResolvedValueOnce([]);

      const result = await analyticsService.getProductAnalytics();

      const hotProduct = result.hot_selling_products[0];
      expect(hotProduct.product_id).toBe("prod_1");
      expect(hotProduct.product_title).toBe("Test Product");
      expect(hotProduct.sales_count).toBe(50);
      expect(hotProduct.sales_amount).toBe(5000);
    });
  });

  describe("getSalesTrend", () => {
    it("should return sales trend data for last 7 days", async () => {
      mockManager.query.mockResolvedValue([
        {
          date: new Date("2024-01-01"),
          sales_amount: "10000",
          order_count: "5",
        },
        {
          date: new Date("2024-01-02"),
          sales_amount: "15000",
          order_count: "8",
        },
      ]);

      const result = await analyticsService.getSalesTrend(7);

      expect(result).toHaveLength(2);
      expect(result[0]).toHaveProperty("date");
      expect(result[0]).toHaveProperty("sales_amount");
      expect(result[0]).toHaveProperty("order_count");
      expect(result[0].sales_amount).toBe(10000);
      expect(result[0].order_count).toBe(5);
    });

    it("should return sales trend data for last 30 days", async () => {
      mockManager.query.mockResolvedValue([]);

      const result = await analyticsService.getSalesTrend(30);

      expect(Array.isArray(result)).toBe(true);
      expect(mockManager.query).toHaveBeenCalled();
    });

    it("should handle empty trend data", async () => {
      mockManager.query.mockResolvedValue([]);

      const result = await analyticsService.getSalesTrend(7);

      expect(result).toHaveLength(0);
    });
  });

  describe("getSalesAggregation", () => {
    it("should return daily sales aggregation", async () => {
      mockManager.query.mockResolvedValue([
        {
          period: "2024-01-01",
          sales_amount: "10000",
          order_count: "5",
          refund_amount: "1000",
        },
        {
          period: "2024-01-02",
          sales_amount: "15000",
          order_count: "8",
          refund_amount: "500",
        },
      ]);

      const result = await analyticsService.getSalesAggregation("daily" as any);

      expect(result).toHaveLength(2);
      expect(result[0]).toHaveProperty("period");
      expect(result[0]).toHaveProperty("sales_amount");
      expect(result[0]).toHaveProperty("order_count");
      expect(result[0]).toHaveProperty("refund_amount");
      expect(result[0].sales_amount).toBe(10000);
      expect(result[0].refund_amount).toBe(1000);
    });

    it("should return monthly sales aggregation", async () => {
      mockManager.query.mockResolvedValue([
        {
          period: "2024-01",
          sales_amount: "100000",
          order_count: "50",
          refund_amount: "5000",
        },
      ]);

      const result = await analyticsService.getSalesAggregation("monthly" as any);

      expect(result).toHaveLength(1);
      expect(result[0].period).toBe("2024-01");
      expect(result[0].sales_amount).toBe(100000);
    });

    it("should handle date range filters", async () => {
      mockManager.query.mockResolvedValue([]);

      const startDate = new Date("2024-01-01");
      const endDate = new Date("2024-01-31");

      await analyticsService.getSalesAggregation("daily" as any, {
        start_date: startDate,
        end_date: endDate,
      });

      expect(mockManager.query).toHaveBeenCalled();
    });
  });

  describe("getMarketingAnalytics", () => {
    it("should return marketing analytics with coupon and promotion statistics", async () => {
      mockManager.query
        .mockResolvedValueOnce([
          {
            total_issued: "100",
            total_claimed: "80",
            total_used: "60",
          },
        ])
        .mockResolvedValueOnce([
          {
            active_promotions: "5",
            total_participants: "200",
            total_discount_amount: "50000",
          },
        ]);

      const result = await analyticsService.getMarketingAnalytics();

      expect(result).toHaveProperty("coupon_statistics");
      expect(result).toHaveProperty("promotion_statistics");
      expect(result.coupon_statistics.total_issued).toBe(100);
      expect(result.coupon_statistics.total_claimed).toBe(80);
      expect(result.coupon_statistics.total_used).toBe(60);
      expect(result.promotion_statistics.active_promotions).toBe(5);
    });

    it("should calculate coupon rates correctly", async () => {
      mockManager.query
        .mockResolvedValueOnce([
          {
            total_issued: "100",
            total_claimed: "80",
            total_used: "60",
          },
        ])
        .mockResolvedValueOnce([
          {
            active_promotions: "0",
            total_participants: "0",
            total_discount_amount: "0",
          },
        ]);

      const result = await analyticsService.getMarketingAnalytics();

      // Claim rate = 80/100 = 80%
      expect(result.coupon_statistics.claim_rate).toBe(80);
      // Usage rate = 60/80 = 75%
      expect(result.coupon_statistics.usage_rate).toBe(75);
      // Redemption rate = 60/100 = 60%
      expect(result.coupon_statistics.redemption_rate).toBe(60);
    });

    it("should handle zero coupons gracefully", async () => {
      mockManager.query
        .mockResolvedValueOnce([
          {
            total_issued: "0",
            total_claimed: "0",
            total_used: "0",
          },
        ])
        .mockResolvedValueOnce([
          {
            active_promotions: "0",
            total_participants: "0",
            total_discount_amount: "0",
          },
        ]);

      const result = await analyticsService.getMarketingAnalytics();

      expect(result.coupon_statistics.claim_rate).toBe(0);
      expect(result.coupon_statistics.usage_rate).toBe(0);
      expect(result.coupon_statistics.redemption_rate).toBe(0);
    });
  });

  describe("getLogisticsAnalytics", () => {
    it("should return logistics analytics with shipment and exception data", async () => {
      mockManager.query
        .mockResolvedValueOnce([
          {
            provider_id: "prov_1",
            provider_name: "SF Express",
            shipment_count: "100",
          },
          {
            provider_id: "prov_2",
            provider_name: "YTO Express",
            shipment_count: "50",
          },
        ])
        .mockResolvedValueOnce([
          {
            provider_id: "prov_1",
            provider_name: "SF Express",
            total_shipments: "100",
            exception_count: "5",
          },
          {
            provider_id: "prov_2",
            provider_name: "YTO Express",
            total_shipments: "50",
            exception_count: "10",
          },
        ]);

      const result = await analyticsService.getLogisticsAnalytics();

      expect(result).toHaveProperty("shipment_by_provider");
      expect(result).toHaveProperty("exception_rate_by_provider");
      expect(result).toHaveProperty("overall_exception_rate");
      expect(result.shipment_by_provider).toHaveLength(2);
      expect(result.exception_rate_by_provider).toHaveLength(2);
    });

    it("should calculate shipment percentages correctly", async () => {
      mockManager.query
        .mockResolvedValueOnce([
          {
            provider_id: "prov_1",
            provider_name: "SF Express",
            shipment_count: "75",
          },
          {
            provider_id: "prov_2",
            provider_name: "YTO Express",
            shipment_count: "25",
          },
        ])
        .mockResolvedValueOnce([
          {
            provider_id: "prov_1",
            provider_name: "SF Express",
            total_shipments: "75",
            exception_count: "0",
          },
          {
            provider_id: "prov_2",
            provider_name: "YTO Express",
            total_shipments: "25",
            exception_count: "0",
          },
        ]);

      const result = await analyticsService.getLogisticsAnalytics();

      // SF Express: 75/100 = 75%
      expect(result.shipment_by_provider[0].percentage).toBe(75);
      // YTO Express: 25/100 = 25%
      expect(result.shipment_by_provider[1].percentage).toBe(25);
    });

    it("should calculate exception rates correctly", async () => {
      mockManager.query
        .mockResolvedValueOnce([
          {
            provider_id: "prov_1",
            provider_name: "SF Express",
            shipment_count: "100",
          },
        ])
        .mockResolvedValueOnce([
          {
            provider_id: "prov_1",
            provider_name: "SF Express",
            total_shipments: "100",
            exception_count: "5",
          },
        ]);

      const result = await analyticsService.getLogisticsAnalytics();

      // Exception rate = 5/100 = 5%
      expect(result.exception_rate_by_provider[0].exception_rate).toBe(5);
      expect(result.overall_exception_rate).toBe(5);
    });

    it("should handle zero shipments gracefully", async () => {
      mockManager.query.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

      const result = await analyticsService.getLogisticsAnalytics();

      expect(result.shipment_by_provider).toHaveLength(0);
      expect(result.exception_rate_by_provider).toHaveLength(0);
      expect(result.overall_exception_rate).toBe(0);
    });
  });
});
