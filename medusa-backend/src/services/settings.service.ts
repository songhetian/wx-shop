/**
 * Settings Service
 * 
 * Manages system-wide configuration settings including:
 * - Basic information (customer service, about us, privacy policy, after-sales rules)
 * - Scheduled task configuration (timeout periods, warning thresholds)
 * - File management settings
 * 
 * Requirements: 15.1, 15.2, 15.5
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager, Repository } from "typeorm";
import { SystemSetting, SettingCategory } from "../models/system-setting";
import { UploadedFile, FileType } from "../models/uploaded-file";

interface UpdateSettingInput {
  value: any;
  label?: string;
  description?: string;
}

interface CreateFileInput {
  filename: string;
  url: string;
  file_type: FileType;
  size: number;
  mime_type: string;
  related_entity_id?: string;
  related_entity_type?: string;
  uploaded_by?: string;
  metadata?: Record<string, any>;
}

interface FileFilters {
  file_type?: FileType;
  related_entity_type?: string;
  uploaded_by?: string;
  created_after?: Date;
  created_before?: Date;
}

export class SettingsService extends TransactionBaseService {
  protected settingRepository_: Repository<SystemSetting>;
  protected fileRepository_: Repository<UploadedFile>;

  constructor(container: any) {
    super(container);
    this.settingRepository_ = container.manager.getRepository(SystemSetting);
    this.fileRepository_ = container.manager.getRepository(UploadedFile);
  }

  /**
   * Get all settings, optionally filtered by category
   */
  async listSettings(category?: SettingCategory): Promise<SystemSetting[]> {
    const query = this.settingRepository_.createQueryBuilder("setting");

    if (category) {
      query.where("setting.category = :category", { category });
    }

    return await query.orderBy("setting.key", "ASC").getMany();
  }

  /**
   * Get a single setting by key
   */
  async getSetting(key: string): Promise<SystemSetting | null> {
    return await this.settingRepository_.findOne({ where: { key } });
  }

  /**
   * Get setting value by key (returns the value directly)
   */
  async getSettingValue<T = any>(key: string, defaultValue?: T): Promise<T> {
    const setting = await this.getSetting(key);
    if (!setting) {
      if (defaultValue !== undefined) {
        return defaultValue;
      }
      throw new Error(`Setting with key "${key}" not found`);
    }
    return setting.value as T;
  }

  /**
   * Update a setting
   */
  async updateSetting(
    key: string,
    input: UpdateSettingInput
  ): Promise<SystemSetting> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const settingRepo = manager.getRepository(SystemSetting);
      const setting = await settingRepo.findOne({ where: { key } });

      if (!setting) {
        throw new Error(`Setting with key "${key}" not found`);
      }

      if (!setting.is_editable) {
        throw new Error(`Setting "${key}" is not editable`);
      }

      // Update fields
      setting.value = input.value;
      if (input.label !== undefined) {
        setting.label = input.label;
      }
      if (input.description !== undefined) {
        setting.description = input.description;
      }

      return await settingRepo.save(setting);
    });
  }

  /**
   * Batch update multiple settings
   */
  async batchUpdateSettings(
    updates: Array<{ key: string; value: any }>
  ): Promise<SystemSetting[]> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const settingRepo = manager.getRepository(SystemSetting);
      const results: SystemSetting[] = [];

      for (const update of updates) {
        const setting = await settingRepo.findOne({
          where: { key: update.key },
        });

        if (!setting) {
          throw new Error(`Setting with key "${update.key}" not found`);
        }

        if (!setting.is_editable) {
          throw new Error(`Setting "${update.key}" is not editable`);
        }

        setting.value = update.value;
        results.push(await settingRepo.save(setting));
      }

      return results;
    });
  }

  /**
   * Get basic information settings
   */
  async getBasicInfo(): Promise<{
    customer_service_phone: string;
    about_us: any;
    privacy_policy: any;
    after_sales_rules: any;
  }> {
    const settings = await this.listSettings(SettingCategory.BASIC_INFO);
    const result: any = {};

    for (const setting of settings) {
      result[setting.key] = setting.value;
    }

    return result;
  }

  /**
   * Get scheduled task configuration
   */
  async getScheduledTaskConfig(): Promise<{
    order_timeout_minutes: number;
    inventory_warning_threshold: number;
    activity_expiration_check_enabled: boolean;
  }> {
    const orderTimeout = await this.getSettingValue<number>(
      "order_timeout_minutes",
      30
    );
    const inventoryThreshold = await this.getSettingValue<number>(
      "inventory_warning_threshold",
      10
    );
    const activityCheckEnabled = await this.getSettingValue<boolean>(
      "activity_expiration_check_enabled",
      true
    );

    return {
      order_timeout_minutes: orderTimeout,
      inventory_warning_threshold: inventoryThreshold,
      activity_expiration_check_enabled: activityCheckEnabled,
    };
  }

  /**
   * Track an uploaded file
   */
  async createFile(input: CreateFileInput): Promise<UploadedFile> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const fileRepo = manager.getRepository(UploadedFile);
      const file = fileRepo.create(input);
      return await fileRepo.save(file);
    });
  }

  /**
   * List uploaded files with filters
   */
  async listFiles(
    filters: FileFilters = {},
    limit: number = 50,
    offset: number = 0
  ): Promise<{ files: UploadedFile[]; count: number }> {
    const query = this.fileRepository_.createQueryBuilder("file");

    if (filters.file_type) {
      query.andWhere("file.file_type = :file_type", {
        file_type: filters.file_type,
      });
    }

    if (filters.related_entity_type) {
      query.andWhere("file.related_entity_type = :related_entity_type", {
        related_entity_type: filters.related_entity_type,
      });
    }

    if (filters.uploaded_by) {
      query.andWhere("file.uploaded_by = :uploaded_by", {
        uploaded_by: filters.uploaded_by,
      });
    }

    if (filters.created_after) {
      query.andWhere("file.created_at >= :created_after", {
        created_after: filters.created_after,
      });
    }

    if (filters.created_before) {
      query.andWhere("file.created_at <= :created_before", {
        created_before: filters.created_before,
      });
    }

    const [files, count] = await query
      .orderBy("file.created_at", "DESC")
      .skip(offset)
      .take(limit)
      .getManyAndCount();

    return { files, count };
  }

  /**
   * Get file by ID
   */
  async getFile(fileId: string): Promise<UploadedFile | null> {
    return await this.fileRepository_.findOne({ where: { id: fileId } });
  }

  /**
   * Delete a file record
   */
  async deleteFile(fileId: string): Promise<void> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const fileRepo = manager.getRepository(UploadedFile);
      const file = await fileRepo.findOne({ where: { id: fileId } });

      if (!file) {
        throw new Error(`File with ID "${fileId}" not found`);
      }

      await fileRepo.remove(file);
    });
  }

  /**
   * Batch delete files
   */
  async batchDeleteFiles(fileIds: string[]): Promise<void> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const fileRepo = manager.getRepository(UploadedFile);
      await fileRepo.delete(fileIds);
    });
  }

  /**
   * Get file statistics
   */
  async getFileStatistics(): Promise<{
    total_count: number;
    total_size: number;
    by_type: Array<{ file_type: FileType; count: number; total_size: number }>;
  }> {
    const totalResult = await this.fileRepository_
      .createQueryBuilder("file")
      .select("COUNT(*)", "count")
      .addSelect("SUM(file.size)", "total_size")
      .getRawOne();

    const byTypeResult = await this.fileRepository_
      .createQueryBuilder("file")
      .select("file.file_type", "file_type")
      .addSelect("COUNT(*)", "count")
      .addSelect("SUM(file.size)", "total_size")
      .groupBy("file.file_type")
      .getRawMany();

    return {
      total_count: parseInt(totalResult.count) || 0,
      total_size: parseInt(totalResult.total_size) || 0,
      by_type: byTypeResult.map((row) => ({
        file_type: row.file_type,
        count: parseInt(row.count),
        total_size: parseInt(row.total_size) || 0,
      })),
    };
  }
}

export default SettingsService;
