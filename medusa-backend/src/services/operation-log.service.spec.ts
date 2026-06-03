/**
 * Operation Log Service Tests
 * 
 * Tests for operation log service functionality including:
 * - Creating operation logs
 * - Querying logs with filters
 * - Exporting logs to CSV
 * - Getting statistics
 * 
 * **Validates: Requirements 15.3, 15.4**
 */

import { OperationAction, OperationResource } from "../models/operation-log";

describe("OperationLogService", () => {
  let service: any;
  let mockRepository: any;
  let mockManager: any;

  beforeEach(() => {
    // Mock repository
    mockRepository = {
      create: jest.fn((data) => ({ id: "oplog_test123", ...data })),
      save: jest.fn((log) => Promise.resolve(log)),
      findOne: jest.fn(),
      findAndCount: jest.fn(),
      count: jest.fn(),
      createQueryBuilder: jest.fn(() => ({
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        getRawMany: jest.fn(),
        delete: jest.fn().mockReturnThis(),
        execute: jest.fn(),
      })),
    };

    // Mock manager
    mockManager = {
      getRepository: jest.fn(() => mockRepository),
    };

    // Create service instance with mocked dependencies
    service = {
      manager_: mockManager,
      atomicPhase_: jest.fn((callback) => callback(mockManager)),
    };

    // Import the actual service methods
    const OperationLogService = require("./operation-log.service").default;
    Object.setPrototypeOf(service, OperationLogService.prototype);
  });

  describe("createLog", () => {
    it("should create an operation log with all required fields", async () => {
      const logData = {
        operator_id: "admin_123",
        operator_name: "admin@example.com",
        action: OperationAction.CREATE,
        resource: OperationResource.PRODUCT,
        resource_id: "prod_123",
        description: "创建商品: 测试商品",
        method: "POST",
        path: "/admin/products",
        ip_address: "192.168.1.1",
        user_agent: "Mozilla/5.0",
        request_body: { title: "测试商品" },
        status_code: 201,
        success: true,
        duration_ms: 150,
      };

      const result = await service.createLog(logData);

      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          operator_id: logData.operator_id,
          operator_name: logData.operator_name,
          action: logData.action,
          resource: logData.resource,
          description: logData.description,
        })
      );
      expect(mockRepository.save).toHaveBeenCalled();
      expect(result).toHaveProperty("id");
    });

    it("should create log without optional fields", async () => {
      const logData = {
        operator_id: "admin_123",
        operator_name: "admin@example.com",
        action: OperationAction.UPDATE,
        resource: OperationResource.ORDER,
        description: "更新订单",
        method: "PUT",
        path: "/admin/orders/order_123",
        ip_address: "192.168.1.1",
        success: true,
      };

      const result = await service.createLog(logData);

      expect(mockRepository.create).toHaveBeenCalled();
      expect(result).toBeDefined();
    });
  });

  describe("listLogs", () => {
    it("should list logs with pagination", async () => {
      const mockLogs = [
        {
          id: "oplog_1",
          operator_id: "admin_123",
          action: OperationAction.CREATE,
          resource: OperationResource.PRODUCT,
        },
        {
          id: "oplog_2",
          operator_id: "admin_123",
          action: OperationAction.UPDATE,
          resource: OperationResource.PRODUCT,
        },
      ];

      mockRepository.findAndCount.mockResolvedValue([mockLogs, 2]);

      const result = await service.listLogs({}, 10, 0);

      expect(result.logs).toEqual(mockLogs);
      expect(result.count).toBe(2);
      expect(mockRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          order: { created_at: "DESC" },
          take: 10,
          skip: 0,
        })
      );
    });

    it("should filter logs by operator_id", async () => {
      mockRepository.findAndCount.mockResolvedValue([[], 0]);

      await service.listLogs({ operator_id: "admin_123" }, 10, 0);

      expect(mockRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            operator_id: "admin_123",
          }),
        })
      );
    });

    it("should filter logs by action", async () => {
      mockRepository.findAndCount.mockResolvedValue([[], 0]);

      await service.listLogs({ action: OperationAction.CREATE }, 10, 0);

      expect(mockRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            action: OperationAction.CREATE,
          }),
        })
      );
    });

    it("should filter logs by date range", async () => {
      mockRepository.findAndCount.mockResolvedValue([[], 0]);

      const startDate = new Date("2024-01-01");
      const endDate = new Date("2024-01-31");

      await service.listLogs({ start_date: startDate, end_date: endDate }, 10, 0);

      expect(mockRepository.findAndCount).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            created_at: expect.any(Object),
          }),
        })
      );
    });
  });

  describe("getLog", () => {
    it("should get a single log by ID", async () => {
      const mockLog = {
        id: "oplog_123",
        operator_id: "admin_123",
        action: OperationAction.CREATE,
      };

      mockRepository.findOne.mockResolvedValue(mockLog);

      const result = await service.getLog("oplog_123");

      expect(result).toEqual(mockLog);
      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: "oplog_123" },
      });
    });

    it("should return null if log not found", async () => {
      mockRepository.findOne.mockResolvedValue(null);

      const result = await service.getLog("nonexistent");

      expect(result).toBeNull();
    });
  });

  describe("getStatistics", () => {
    it("should return statistics summary", async () => {
      mockRepository.count.mockResolvedValueOnce(100); // total
      mockRepository.count.mockResolvedValueOnce(95); // success

      const mockByAction = [
        { action: "create", count: "50" },
        { action: "update", count: "30" },
        { action: "delete", count: "20" },
      ];

      const mockByResource = [
        { resource: "product", count: "60" },
        { resource: "order", count: "40" },
      ];

      const mockByOperator = [
        { operator_id: "admin_1", operator_name: "Admin 1", count: "60" },
        { operator_id: "admin_2", operator_name: "Admin 2", count: "40" },
      ];

      const mockQueryBuilder = mockRepository.createQueryBuilder();
      mockQueryBuilder.getRawMany
        .mockResolvedValueOnce(mockByAction)
        .mockResolvedValueOnce(mockByResource)
        .mockResolvedValueOnce(mockByOperator);

      const result = await service.getStatistics({});

      expect(result).toEqual({
        total_count: 100,
        success_count: 95,
        failure_count: 5,
        by_action: {
          create: 50,
          update: 30,
          delete: 20,
        },
        by_resource: {
          product: 60,
          order: 40,
        },
        by_operator: [
          { operator_id: "admin_1", operator_name: "Admin 1", count: 60 },
          { operator_id: "admin_2", operator_name: "Admin 2", count: 40 },
        ],
      });
    });
  });

  describe("exportToCSV", () => {
    it("should export logs to CSV format", async () => {
      const mockLogs = [
        {
          id: "oplog_1",
          operator_id: "admin_123",
          operator_name: "admin@example.com",
          action: OperationAction.CREATE,
          resource: OperationResource.PRODUCT,
          resource_id: "prod_123",
          description: "创建商品",
          method: "POST",
          path: "/admin/products",
          ip_address: "192.168.1.1",
          status_code: 201,
          success: true,
          error_message: null,
          duration_ms: 150,
          created_at: new Date("2024-01-01T10:00:00Z"),
        },
      ];

      mockRepository.findAndCount.mockResolvedValue([mockLogs, 1]);

      const csv = await service.exportToCSV({});

      expect(csv).toContain("ID,操作人ID,操作人,操作类型");
      expect(csv).toContain("oplog_1");
      expect(csv).toContain("admin@example.com");
      expect(csv).toContain("create");
      expect(csv).toContain("product");
    });

    it("should escape CSV special characters", async () => {
      const mockLogs = [
        {
          id: "oplog_1",
          operator_id: "admin_123",
          operator_name: "admin@example.com",
          action: OperationAction.CREATE,
          resource: OperationResource.PRODUCT,
          resource_id: "prod_123",
          description: '创建商品: "测试商品"',
          method: "POST",
          path: "/admin/products",
          ip_address: "192.168.1.1",
          status_code: 201,
          success: true,
          error_message: null,
          duration_ms: 150,
          created_at: new Date("2024-01-01T10:00:00Z"),
        },
      ];

      mockRepository.findAndCount.mockResolvedValue([mockLogs, 1]);

      const csv = await service.exportToCSV({});

      // Should escape quotes in description
      expect(csv).toContain('""测试商品""');
    });
  });

  describe("deleteOldLogs", () => {
    it("should delete logs older than specified days", async () => {
      const mockQueryBuilder = mockRepository.createQueryBuilder();
      mockQueryBuilder.execute.mockResolvedValue({ affected: 50 });

      const result = await service.deleteOldLogs(90);

      expect(result).toBe(50);
      expect(mockQueryBuilder.delete).toHaveBeenCalled();
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        "created_at < :cutoffDate",
        expect.objectContaining({
          cutoffDate: expect.any(Date),
        })
      );
    });

    it("should return 0 if no logs deleted", async () => {
      const mockQueryBuilder = mockRepository.createQueryBuilder();
      mockQueryBuilder.execute.mockResolvedValue({ affected: 0 });

      const result = await service.deleteOldLogs(90);

      expect(result).toBe(0);
    });
  });
});
