/**
 * Operation Log Service
 * 
 * Manages operation log records including:
 * - Creating operation logs
 * - Querying logs with filters
 * - Exporting logs to CSV/Excel
 * 
 * **Validates: Requirements 15.3, 15.4**
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager, Repository, Between, In } from "typeorm";
import {
  OperationLog,
  OperationAction,
  OperationResource,
} from "../models/operation-log";

interface CreateOperationLogInput {
  operator_id: string;
  operator_name: string;
  action: OperationAction;
  resource: OperationResource;
  resource_id?: string;
  description: string;
  method: string;
  path: string;
  ip_address: string;
  user_agent?: string;
  request_body?: Record<string, any>;
  status_code?: number;
  success: boolean;
  error_message?: string;
  duration_ms?: number;
  metadata?: Record<string, any>;
}

interface ListOperationLogsFilters {
  operator_id?: string;
  action?: OperationAction | OperationAction[];
  resource?: OperationResource | OperationResource[];
  ip_address?: string;
  success?: boolean;
  start_date?: Date;
  end_date?: Date;
}

interface OperationLogStatistics {
  total_count: number;
  success_count: number;
  failure_count: number;
  by_action: Record<string, number>;
  by_resource: Record<string, number>;
  by_operator: Array<{ operator_id: string; operator_name: string; count: number }>;
}

class OperationLogService extends TransactionBaseService {
  protected operationLogRepository_: Repository<OperationLog>;

  constructor(container: any) {
    super(container);
    this.operationLogRepository_ = container.manager.getRepository(OperationLog);
  }

  /**
   * Create a new operation log entry
   * 
   * @param data - Operation log data
   * @returns Created operation log
   * 
   * **Validates: Requirement 15.3**
   */
  async createLog(data: CreateOperationLogInput): Promise<OperationLog> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const logRepo = manager.getRepository(OperationLog);

      const log = logRepo.create({
        operator_id: data.operator_id,
        operator_name: data.operator_name,
        action: data.action,
        resource: data.resource,
        resource_id: data.resource_id,
        description: data.description,
        method: data.method,
        path: data.path,
        ip_address: data.ip_address,
        user_agent: data.user_agent,
        request_body: data.request_body,
        status_code: data.status_code,
        success: data.success,
        error_message: data.error_message,
        duration_ms: data.duration_ms,
        metadata: data.metadata,
      });

      return await logRepo.save(log);
    });
  }

  /**
   * List operation logs with filters and pagination
   * 
   * @param filters - Filter criteria
   * @param limit - Number of results to return
   * @param offset - Offset for pagination
   * @returns Operation logs and total count
   * 
   * **Validates: Requirement 15.4**
   */
  async listLogs(
    filters: ListOperationLogsFilters = {},
    limit: number = 50,
    offset: number = 0
  ): Promise<{ logs: OperationLog[]; count: number }> {
    const logRepo = this.manager_.getRepository(OperationLog);

    const where: any = {};

    if (filters.operator_id) {
      where.operator_id = filters.operator_id;
    }

    if (filters.action) {
      where.action = Array.isArray(filters.action)
        ? In(filters.action)
        : filters.action;
    }

    if (filters.resource) {
      where.resource = Array.isArray(filters.resource)
        ? In(filters.resource)
        : filters.resource;
    }

    if (filters.ip_address) {
      where.ip_address = filters.ip_address;
    }

    if (filters.success !== undefined) {
      where.success = filters.success;
    }

    if (filters.start_date || filters.end_date) {
      const start = filters.start_date || new Date(0);
      const end = filters.end_date || new Date();
      where.created_at = Between(start, end);
    }

    const [logs, count] = await logRepo.findAndCount({
      where,
      order: { created_at: "DESC" },
      take: limit,
      skip: offset,
    });

    return { logs, count };
  }

  /**
   * Get a single operation log by ID
   * 
   * @param id - Operation log ID
   * @returns Operation log or null
   */
  async getLog(id: string): Promise<OperationLog | null> {
    const logRepo = this.manager_.getRepository(OperationLog);
    return await logRepo.findOne({ where: { id } });
  }

  /**
   * Get operation log statistics
   * 
   * @param filters - Filter criteria
   * @returns Statistics summary
   * 
   * **Validates: Requirement 15.4**
   */
  async getStatistics(
    filters: ListOperationLogsFilters = {}
  ): Promise<OperationLogStatistics> {
    const logRepo = this.manager_.getRepository(OperationLog);

    const where: any = {};

    if (filters.start_date || filters.end_date) {
      const start = filters.start_date || new Date(0);
      const end = filters.end_date || new Date();
      where.created_at = Between(start, end);
    }

    // Get total counts
    const totalCount = await logRepo.count({ where });
    const successCount = await logRepo.count({
      where: { ...where, success: true },
    });
    const failureCount = totalCount - successCount;

    // Get counts by action
    const byActionQuery = await logRepo
      .createQueryBuilder("log")
      .select("log.action", "action")
      .addSelect("COUNT(*)", "count")
      .where(where)
      .groupBy("log.action")
      .getRawMany();

    const byAction: Record<string, number> = {};
    for (const row of byActionQuery) {
      byAction[row.action] = parseInt(row.count);
    }

    // Get counts by resource
    const byResourceQuery = await logRepo
      .createQueryBuilder("log")
      .select("log.resource", "resource")
      .addSelect("COUNT(*)", "count")
      .where(where)
      .groupBy("log.resource")
      .getRawMany();

    const byResource: Record<string, number> = {};
    for (const row of byResourceQuery) {
      byResource[row.resource] = parseInt(row.count);
    }

    // Get counts by operator
    const byOperatorQuery = await logRepo
      .createQueryBuilder("log")
      .select("log.operator_id", "operator_id")
      .addSelect("log.operator_name", "operator_name")
      .addSelect("COUNT(*)", "count")
      .where(where)
      .groupBy("log.operator_id, log.operator_name")
      .orderBy("count", "DESC")
      .limit(10)
      .getRawMany();

    const byOperator = byOperatorQuery.map((row) => ({
      operator_id: row.operator_id,
      operator_name: row.operator_name,
      count: parseInt(row.count),
    }));

    return {
      total_count: totalCount,
      success_count: successCount,
      failure_count: failureCount,
      by_action: byAction,
      by_resource: byResource,
      by_operator: byOperator,
    };
  }

  /**
   * Export operation logs to CSV format
   * 
   * @param filters - Filter criteria
   * @returns CSV string
   * 
   * **Validates: Requirement 15.4**
   */
  async exportToCSV(filters: ListOperationLogsFilters = {}): Promise<string> {
    const { logs } = await this.listLogs(filters, 10000, 0);

    // CSV header
    const headers = [
      "ID",
      "操作人ID",
      "操作人",
      "操作类型",
      "资源类型",
      "资源ID",
      "操作描述",
      "HTTP方法",
      "请求路径",
      "IP地址",
      "状态码",
      "是否成功",
      "错误信息",
      "耗时(ms)",
      "操作时间",
    ];

    const rows = logs.map((log) => [
      log.id,
      log.operator_id,
      log.operator_name,
      log.action,
      log.resource,
      log.resource_id || "",
      log.description,
      log.method,
      log.path,
      log.ip_address,
      log.status_code?.toString() || "",
      log.success ? "是" : "否",
      log.error_message || "",
      log.duration_ms?.toString() || "",
      log.created_at.toISOString(),
    ]);

    // Escape CSV values
    const escapeCSV = (value: string): string => {
      if (value.includes(",") || value.includes('"') || value.includes("\n")) {
        return `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    };

    const csvLines = [
      headers.map(escapeCSV).join(","),
      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ];

    return csvLines.join("\n");
  }

  /**
   * Delete old operation logs
   * 
   * @param daysToKeep - Number of days to keep logs
   * @returns Number of deleted logs
   */
  async deleteOldLogs(daysToKeep: number = 90): Promise<number> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const logRepo = manager.getRepository(OperationLog);

      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      const result = await logRepo
        .createQueryBuilder()
        .delete()
        .where("created_at < :cutoffDate", { cutoffDate })
        .execute();

      return result.affected || 0;
    });
  }
}

export default OperationLogService;
