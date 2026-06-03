/**
 * Settings Service Unit Tests
 * 
 * Tests system configuration management including:
 * - Basic information settings
 * - Scheduled task configuration
 * - File management
 * 
 * **Validates: Requirements 15.1, 15.2, 15.5**
 */

import { SettingsService } from "./settings.service";
import { SystemSetting, SettingCategory } from "../models/system-setting";
import { UploadedFile, FileType } from "../models/uploaded-file";
import { EntityManager, Repository } from "typeorm";

describe("SettingsService", () => {
  let settingsService: SettingsService;
  let mockSettingRepository: jest.Mocked<Repository<SystemSetting>>;
  let mockFileRepository: jest.Mocked<Repository<UploadedFile>>;
  let mockManager: jest.Mocked<EntityManager>;

  beforeEach(() => {
    // Create mock repositories
    mockSettingRepository = {
      createQueryBuilder: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      delete: jest.fn(),
      getRepository: jest.fn(),
    } as any;

    mockFileRepository = {
      createQueryBuilder: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      remove: jest.fn(),
      delete: jest.fn(),
    } as any;

    mockManager = {
      getRepository: jest.fn((entity) => {
        if (entity === SystemSetting) {
          return mockSettingRepository;
        }
        if (entity === UploadedFile) {
          return mockFileRepository;
        }
        return null;
      }),
    } as any;

    // Create service instance
    const container = {
      manager: mockManager,
    };

    settingsService = new SettingsService(container);
    settingsService["settingRepository_"] = mockSettingRepository;
    settingsService["fileRepository_"] = mockFileRepository;
  });

  describe("listSettings", () => {
    it("should list all settings when no category is provided", async () => {
      const mockSettings = [
        {
          id: "sysset_01",
          key: "customer_service_phone",
          value: "400-123-4567",
          category: SettingCategory.BASIC_INFO,
        },
        {
          id: "sysset_02",
          key: "order_timeout_minutes",
          value: 30,
          category: SettingCategory.SCHEDULED_TASK,
        },
      ] as SystemSetting[];

      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue(mockSettings),
      };

      mockSettingRepository.createQueryBuilder.mockReturnValue(
        mockQueryBuilder as any
      );

      const result = await settingsService.listSettings();

      expect(result).toEqual(mockSettings);
      expect(mockSettingRepository.createQueryBuilder).toHaveBeenCalledWith(
        "setting"
      );
      expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith(
        "setting.key",
        "ASC"
      );
    });

    it("should filter settings by category", async () => {
      const mockSettings = [
        {
          id: "sysset_01",
          key: "customer_service_phone",
          value: "400-123-4567",
          category: SettingCategory.BASIC_INFO,
        },
      ] as SystemSetting[];

      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue(mockSettings),
      };

      mockSettingRepository.createQueryBuilder.mockReturnValue(
        mockQueryBuilder as any
      );

      const result = await settingsService.listSettings(
        SettingCategory.BASIC_INFO
      );

      expect(result).toEqual(mockSettings);
      expect(mockQueryBuilder.where).toHaveBeenCalledWith(
        "setting.category = :category",
        { category: SettingCategory.BASIC_INFO }
      );
    });
  });

  describe("getSetting", () => {
    it("should get a setting by key", async () => {
      const mockSetting = {
        id: "sysset_01",
        key: "customer_service_phone",
        value: "400-123-4567",
        category: SettingCategory.BASIC_INFO,
      } as SystemSetting;

      mockSettingRepository.findOne.mockResolvedValue(mockSetting);

      const result = await settingsService.getSetting("customer_service_phone");

      expect(result).toEqual(mockSetting);
      expect(mockSettingRepository.findOne).toHaveBeenCalledWith({
        where: { key: "customer_service_phone" },
      });
    });

    it("should return null for non-existent setting", async () => {
      mockSettingRepository.findOne.mockResolvedValue(null);

      const result = await settingsService.getSetting("non_existent_key");

      expect(result).toBeNull();
    });
  });

  describe("getSettingValue", () => {
    it("should get setting value directly", async () => {
      const mockSetting = {
        id: "sysset_01",
        key: "order_timeout_minutes",
        value: 30,
        category: SettingCategory.SCHEDULED_TASK,
      } as SystemSetting;

      mockSettingRepository.findOne.mockResolvedValue(mockSetting);

      const result = await settingsService.getSettingValue<number>(
        "order_timeout_minutes"
      );

      expect(result).toBe(30);
    });

    it("should return default value when setting not found", async () => {
      mockSettingRepository.findOne.mockResolvedValue(null);

      const result = await settingsService.getSettingValue<number>(
        "non_existent_key",
        100
      );

      expect(result).toBe(100);
    });

    it("should throw error when setting not found and no default provided", async () => {
      mockSettingRepository.findOne.mockResolvedValue(null);

      await expect(
        settingsService.getSettingValue("non_existent_key")
      ).rejects.toThrow('Setting with key "non_existent_key" not found');
    });
  });

  describe("updateSetting", () => {
    it("should update a setting successfully", async () => {
      const mockSetting = {
        id: "sysset_01",
        key: "customer_service_phone",
        value: "400-123-4567",
        category: SettingCategory.BASIC_INFO,
        is_editable: true,
      } as SystemSetting;

      const updatedSetting = {
        ...mockSetting,
        value: "400-999-8888",
      };

      mockSettingRepository.findOne.mockResolvedValue(mockSetting);
      mockSettingRepository.save.mockResolvedValue(updatedSetting);

      // Mock atomicPhase_
      settingsService["atomicPhase_"] = jest
        .fn()
        .mockImplementation(async (callback) => {
          return await callback(mockManager);
        });

      const result = await settingsService.updateSetting(
        "customer_service_phone",
        {
          value: "400-999-8888",
        }
      );

      expect(result.value).toBe("400-999-8888");
    });

    it("should throw error when setting not found", async () => {
      mockSettingRepository.findOne.mockResolvedValue(null);

      settingsService["atomicPhase_"] = jest
        .fn()
        .mockImplementation(async (callback) => {
          return await callback(mockManager);
        });

      await expect(
        settingsService.updateSetting("non_existent_key", { value: "test" })
      ).rejects.toThrow('Setting with key "non_existent_key" not found');
    });

    it("should throw error when setting is not editable", async () => {
      const mockSetting = {
        id: "sysset_01",
        key: "system_version",
        value: "1.0.0",
        category: SettingCategory.SYSTEM,
        is_editable: false,
      } as SystemSetting;

      mockSettingRepository.findOne.mockResolvedValue(mockSetting);

      settingsService["atomicPhase_"] = jest
        .fn()
        .mockImplementation(async (callback) => {
          return await callback(mockManager);
        });

      await expect(
        settingsService.updateSetting("system_version", { value: "2.0.0" })
      ).rejects.toThrow('Setting "system_version" is not editable');
    });

    it("should update label and description when provided", async () => {
      const mockSetting = {
        id: "sysset_01",
        key: "customer_service_phone",
        value: "400-123-4567",
        category: SettingCategory.BASIC_INFO,
        is_editable: true,
        label: "Old Label",
        description: "Old Description",
      } as SystemSetting;

      const updatedSetting = {
        ...mockSetting,
        value: "400-999-8888",
        label: "New Label",
        description: "New Description",
      };

      mockSettingRepository.findOne.mockResolvedValue(mockSetting);
      mockSettingRepository.save.mockResolvedValue(updatedSetting);

      settingsService["atomicPhase_"] = jest
        .fn()
        .mockImplementation(async (callback) => {
          return await callback(mockManager);
        });

      const result = await settingsService.updateSetting(
        "customer_service_phone",
        {
          value: "400-999-8888",
          label: "New Label",
          description: "New Description",
        }
      );

      expect(result.label).toBe("New Label");
      expect(result.description).toBe("New Description");
    });
  });

  describe("batchUpdateSettings", () => {
    it("should update multiple settings successfully", async () => {
      const mockSettings = [
        {
          id: "sysset_01",
          key: "customer_service_phone",
          value: "400-123-4567",
          is_editable: true,
        },
        {
          id: "sysset_02",
          key: "order_timeout_minutes",
          value: 30,
          is_editable: true,
        },
      ] as SystemSetting[];

      mockSettingRepository.findOne
        .mockResolvedValueOnce(mockSettings[0])
        .mockResolvedValueOnce(mockSettings[1]);

      mockSettingRepository.save
        .mockResolvedValueOnce({ ...mockSettings[0], value: "400-999-8888" })
        .mockResolvedValueOnce({ ...mockSettings[1], value: 60 });

      settingsService["atomicPhase_"] = jest
        .fn()
        .mockImplementation(async (callback) => {
          return await callback(mockManager);
        });

      const updates = [
        { key: "customer_service_phone", value: "400-999-8888" },
        { key: "order_timeout_minutes", value: 60 },
      ];

      const result = await settingsService.batchUpdateSettings(updates);

      expect(result).toHaveLength(2);
      expect(result[0].value).toBe("400-999-8888");
      expect(result[1].value).toBe(60);
    });

    it("should throw error if any setting is not found", async () => {
      mockSettingRepository.findOne.mockResolvedValue(null);

      settingsService["atomicPhase_"] = jest
        .fn()
        .mockImplementation(async (callback) => {
          return await callback(mockManager);
        });

      const updates = [{ key: "non_existent_key", value: "test" }];

      await expect(
        settingsService.batchUpdateSettings(updates)
      ).rejects.toThrow('Setting with key "non_existent_key" not found');
    });

    it("should throw error if any setting is not editable", async () => {
      const mockSetting = {
        id: "sysset_01",
        key: "system_version",
        value: "1.0.0",
        is_editable: false,
      } as SystemSetting;

      mockSettingRepository.findOne.mockResolvedValue(mockSetting);

      settingsService["atomicPhase_"] = jest
        .fn()
        .mockImplementation(async (callback) => {
          return await callback(mockManager);
        });

      const updates = [{ key: "system_version", value: "2.0.0" }];

      await expect(
        settingsService.batchUpdateSettings(updates)
      ).rejects.toThrow('Setting "system_version" is not editable');
    });
  });

  describe("getBasicInfo", () => {
    it("should get all basic information settings", async () => {
      const mockSettings = [
        {
          key: "customer_service_phone",
          value: "400-123-4567",
          category: SettingCategory.BASIC_INFO,
        },
        {
          key: "about_us",
          value: { content: "About us content" },
          category: SettingCategory.BASIC_INFO,
        },
        {
          key: "privacy_policy",
          value: { content: "Privacy policy content" },
          category: SettingCategory.BASIC_INFO,
        },
        {
          key: "after_sales_rules",
          value: { content: "After sales rules content" },
          category: SettingCategory.BASIC_INFO,
        },
      ] as SystemSetting[];

      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue(mockSettings),
      };

      mockSettingRepository.createQueryBuilder.mockReturnValue(
        mockQueryBuilder as any
      );

      const result = await settingsService.getBasicInfo();

      expect(result).toHaveProperty("customer_service_phone", "400-123-4567");
      expect(result).toHaveProperty("about_us", { content: "About us content" });
      expect(result).toHaveProperty("privacy_policy", {
        content: "Privacy policy content",
      });
      expect(result).toHaveProperty("after_sales_rules", {
        content: "After sales rules content",
      });
    });
  });

  describe("getScheduledTaskConfig", () => {
    it("should get scheduled task configuration", async () => {
      mockSettingRepository.findOne
        .mockResolvedValueOnce({
          key: "order_timeout_minutes",
          value: 30,
        } as SystemSetting)
        .mockResolvedValueOnce({
          key: "inventory_warning_threshold",
          value: 10,
        } as SystemSetting)
        .mockResolvedValueOnce({
          key: "activity_expiration_check_enabled",
          value: true,
        } as SystemSetting);

      const result = await settingsService.getScheduledTaskConfig();

      expect(result).toEqual({
        order_timeout_minutes: 30,
        inventory_warning_threshold: 10,
        activity_expiration_check_enabled: true,
      });
    });

    it("should use default values when settings not found", async () => {
      mockSettingRepository.findOne.mockResolvedValue(null);

      const result = await settingsService.getScheduledTaskConfig();

      expect(result).toEqual({
        order_timeout_minutes: 30,
        inventory_warning_threshold: 10,
        activity_expiration_check_enabled: true,
      });
    });
  });

  describe("createFile", () => {
    it("should create a file record successfully", async () => {
      const fileInput = {
        filename: "test-image.jpg",
        url: "https://example.com/test-image.jpg",
        file_type: FileType.PRODUCT_IMAGE,
        size: 1024000,
        mime_type: "image/jpeg",
        uploaded_by: "user_123",
      };

      const mockFile = {
        id: "file_123",
        ...fileInput,
      } as UploadedFile;

      mockFileRepository.create.mockReturnValue(mockFile);
      mockFileRepository.save.mockResolvedValue(mockFile);

      settingsService["atomicPhase_"] = jest
        .fn()
        .mockImplementation(async (callback) => {
          return await callback(mockManager);
        });

      const result = await settingsService.createFile(fileInput);

      expect(result).toEqual(mockFile);
      expect(mockFileRepository.create).toHaveBeenCalledWith(fileInput);
    });
  });

  describe("listFiles", () => {
    it("should list files with pagination", async () => {
      const mockFiles = [
        {
          id: "file_1",
          filename: "image1.jpg",
          file_type: FileType.PRODUCT_IMAGE,
        },
        {
          id: "file_2",
          filename: "image2.jpg",
          file_type: FileType.PRODUCT_IMAGE,
        },
      ] as UploadedFile[];

      const mockQueryBuilder = {
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([mockFiles, 2]),
      };

      mockFileRepository.createQueryBuilder.mockReturnValue(
        mockQueryBuilder as any
      );

      const result = await settingsService.listFiles({}, 50, 0);

      expect(result.files).toEqual(mockFiles);
      expect(result.count).toBe(2);
      expect(mockQueryBuilder.orderBy).toHaveBeenCalledWith(
        "file.created_at",
        "DESC"
      );
    });

    it("should filter files by file_type", async () => {
      const mockFiles = [
        {
          id: "file_1",
          filename: "image1.jpg",
          file_type: FileType.PRODUCT_IMAGE,
        },
      ] as UploadedFile[];

      const mockQueryBuilder = {
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([mockFiles, 1]),
      };

      mockFileRepository.createQueryBuilder.mockReturnValue(
        mockQueryBuilder as any
      );

      const result = await settingsService.listFiles(
        { file_type: FileType.PRODUCT_IMAGE },
        50,
        0
      );

      expect(result.files).toEqual(mockFiles);
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        "file.file_type = :file_type",
        { file_type: FileType.PRODUCT_IMAGE }
      );
    });

    it("should filter files by uploaded_by", async () => {
      const mockQueryBuilder = {
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };

      mockFileRepository.createQueryBuilder.mockReturnValue(
        mockQueryBuilder as any
      );

      await settingsService.listFiles({ uploaded_by: "user_123" }, 50, 0);

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        "file.uploaded_by = :uploaded_by",
        { uploaded_by: "user_123" }
      );
    });

    it("should filter files by date range", async () => {
      const mockQueryBuilder = {
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
      };

      mockFileRepository.createQueryBuilder.mockReturnValue(
        mockQueryBuilder as any
      );

      const createdAfter = new Date("2024-01-01");
      const createdBefore = new Date("2024-12-31");

      await settingsService.listFiles(
        { created_after: createdAfter, created_before: createdBefore },
        50,
        0
      );

      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        "file.created_at >= :created_after",
        { created_after: createdAfter }
      );
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledWith(
        "file.created_at <= :created_before",
        { created_before: createdBefore }
      );
    });
  });

  describe("getFile", () => {
    it("should get a file by ID", async () => {
      const mockFile = {
        id: "file_123",
        filename: "test-image.jpg",
        file_type: FileType.PRODUCT_IMAGE,
      } as UploadedFile;

      mockFileRepository.findOne.mockResolvedValue(mockFile);

      const result = await settingsService.getFile("file_123");

      expect(result).toEqual(mockFile);
      expect(mockFileRepository.findOne).toHaveBeenCalledWith({
        where: { id: "file_123" },
      });
    });

    it("should return null for non-existent file", async () => {
      mockFileRepository.findOne.mockResolvedValue(null);

      const result = await settingsService.getFile("non_existent_id");

      expect(result).toBeNull();
    });
  });

  describe("deleteFile", () => {
    it("should delete a file successfully", async () => {
      const mockFile = {
        id: "file_123",
        filename: "test-image.jpg",
      } as UploadedFile;

      mockFileRepository.findOne.mockResolvedValue(mockFile);
      mockFileRepository.remove.mockResolvedValue(mockFile);

      settingsService["atomicPhase_"] = jest
        .fn()
        .mockImplementation(async (callback) => {
          return await callback(mockManager);
        });

      await settingsService.deleteFile("file_123");

      expect(mockFileRepository.remove).toHaveBeenCalledWith(mockFile);
    });

    it("should throw error when file not found", async () => {
      mockFileRepository.findOne.mockResolvedValue(null);

      settingsService["atomicPhase_"] = jest
        .fn()
        .mockImplementation(async (callback) => {
          return await callback(mockManager);
        });

      await expect(settingsService.deleteFile("non_existent_id")).rejects.toThrow(
        'File with ID "non_existent_id" not found'
      );
    });
  });

  describe("batchDeleteFiles", () => {
    it("should delete multiple files successfully", async () => {
      const fileIds = ["file_1", "file_2", "file_3"];

      mockFileRepository.delete.mockResolvedValue({ affected: 3 } as any);

      settingsService["atomicPhase_"] = jest
        .fn()
        .mockImplementation(async (callback) => {
          return await callback(mockManager);
        });

      await settingsService.batchDeleteFiles(fileIds);

      expect(mockFileRepository.delete).toHaveBeenCalledWith(fileIds);
    });
  });

  describe("getFileStatistics", () => {
    it("should get file statistics", async () => {
      const mockTotalResult = {
        count: "100",
        total_size: "10485760",
      };

      const mockByTypeResult = [
        {
          file_type: FileType.PRODUCT_IMAGE,
          count: "50",
          total_size: "5242880",
        },
        {
          file_type: FileType.AFTER_SALES_EVIDENCE,
          count: "30",
          total_size: "3145728",
        },
        {
          file_type: FileType.OTHER,
          count: "20",
          total_size: "2097152",
        },
      ];

      const mockTotalQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue(mockTotalResult),
      };

      const mockByTypeQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue(mockByTypeResult),
      };

      mockFileRepository.createQueryBuilder
        .mockReturnValueOnce(mockTotalQueryBuilder as any)
        .mockReturnValueOnce(mockByTypeQueryBuilder as any);

      const result = await settingsService.getFileStatistics();

      expect(result.total_count).toBe(100);
      expect(result.total_size).toBe(10485760);
      expect(result.by_type).toHaveLength(3);
      expect(result.by_type[0]).toEqual({
        file_type: FileType.PRODUCT_IMAGE,
        count: 50,
        total_size: 5242880,
      });
    });

    it("should handle zero files", async () => {
      const mockTotalResult = {
        count: "0",
        total_size: null,
      };

      const mockTotalQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue(mockTotalResult),
      };

      const mockByTypeQueryBuilder = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        getRawMany: jest.fn().mockResolvedValue([]),
      };

      mockFileRepository.createQueryBuilder
        .mockReturnValueOnce(mockTotalQueryBuilder as any)
        .mockReturnValueOnce(mockByTypeQueryBuilder as any);

      const result = await settingsService.getFileStatistics();

      expect(result.total_count).toBe(0);
      expect(result.total_size).toBe(0);
      expect(result.by_type).toHaveLength(0);
    });
  });
});
