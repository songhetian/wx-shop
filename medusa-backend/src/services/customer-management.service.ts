/**
 * Customer Management Service
 * 
 * Handles customer listing, filtering, bulk operations, and identity management.
 * Implements phone number masking for privacy.
 * 
 * **Validates: Requirements 11.1, 11.2, 11.3, 11.4, 11.5**
 */

import { EntityManager, In, Between, MoreThan, LessThan } from "typeorm";
import { Customer } from "@medusajs/medusa";

export interface CustomerFilters {
  identity?: "internal" | "external";
  registeredFrom?: Date;
  registeredTo?: Date;
  spendingMin?: number;
  spendingMax?: number;
  status?: "active" | "disabled";
  search?: string;
}

export interface CustomerListResult {
  customers: CustomerWithStats[];
  count: number;
  offset: number;
  limit: number;
}

export interface CustomerWithStats {
  id: string;
  email: string;
  phone: string;
  nickname: string;
  avatar: string;
  is_internal: boolean;
  status: string;
  registered_at: Date;
  total_spending: number;
  order_count: number;
}

export interface BulkImportResult {
  success: number;
  failed: number;
  errors: Array<{ phone: string; error: string }>;
}

export class CustomerManagementService {
  private readonly manager: EntityManager;

  constructor(manager: EntityManager) {
    this.manager = manager;
  }

  /**
   * Get customer list with filters and pagination
   */
  async listCustomers(
    filters: CustomerFilters = {},
    offset: number = 0,
    limit: number = 20
  ): Promise<CustomerListResult> {
    const customerRepo = this.manager.getRepository(Customer);
    const queryBuilder = customerRepo.createQueryBuilder("customer");

    // Apply filters
    if (filters.identity) {
      const isInternal = filters.identity === "internal";
      queryBuilder.andWhere("customer.metadata->>'is_internal' = :isInternal", {
        isInternal: isInternal.toString(),
      });
    }

    if (filters.status) {
      queryBuilder.andWhere("customer.metadata->>'status' = :status", {
        status: filters.status,
      });
    }

    if (filters.registeredFrom) {
      queryBuilder.andWhere("customer.created_at >= :registeredFrom", {
        registeredFrom: filters.registeredFrom,
      });
    }

    if (filters.registeredTo) {
      queryBuilder.andWhere("customer.created_at <= :registeredTo", {
        registeredTo: filters.registeredTo,
      });
    }

    if (filters.search) {
      queryBuilder.andWhere(
        "(customer.email LIKE :search OR customer.phone LIKE :search OR customer.first_name LIKE :search OR customer.last_name LIKE :search)",
        { search: `%${filters.search}%` }
      );
    }

    // Get total count
    const count = await queryBuilder.getCount();

    // Get customers with pagination
    const customers = await queryBuilder
      .skip(offset)
      .take(limit)
      .orderBy("customer.created_at", "DESC")
      .getMany();

    // Enrich with stats
    const customersWithStats: CustomerWithStats[] = await Promise.all(
      customers.map(async (customer): Promise<CustomerWithStats> => {
        const stats = await this.getCustomerStats(customer.id);
        return {
          id: customer.id,
          email: customer.email,
          phone: this.maskPhoneNumber(customer.phone),
          nickname: (customer.metadata?.nickname as string) || `${customer.first_name} ${customer.last_name}`.trim() || '',
          avatar: (customer.metadata?.avatar_url as string) || "",
          is_internal: customer.metadata?.is_internal === true,
          status: (customer.metadata?.status as string) || "active",
          registered_at: customer.created_at,
          total_spending: stats.totalSpending,
          order_count: stats.orderCount,
        };
      })
    );

    // Apply spending filters (after enrichment)
    let filteredCustomers = customersWithStats;
    if (filters.spendingMin !== undefined) {
      filteredCustomers = filteredCustomers.filter(
        (c) => c.total_spending >= filters.spendingMin!
      );
    }
    if (filters.spendingMax !== undefined) {
      filteredCustomers = filteredCustomers.filter(
        (c) => c.total_spending <= filters.spendingMax!
      );
    }

    return {
      customers: filteredCustomers,
      count,
      offset,
      limit,
    };
  }

  /**
   * Get customer statistics
   */
  async getCustomerStats(customerId: string): Promise<{
    totalSpending: number;
    orderCount: number;
  }> {
    const orderRepo = this.manager.getRepository("Order");
    
    const result = await orderRepo
      .createQueryBuilder("order")
      .select("COUNT(order.id)", "count")
      .addSelect("COALESCE(SUM(order.total), 0)", "total")
      .where("order.customer_id = :customerId", { customerId })
      .andWhere("order.status IN (:...statuses)", {
        statuses: ["completed", "pending", "confirmed"],
      })
      .getRawOne();

    return {
      totalSpending: parseInt(result.total) || 0,
      orderCount: parseInt(result.count) || 0,
    };
  }

  /**
   * Bulk import internal employee phone numbers
   */
  async bulkImportInternalEmployees(
    phoneNumbers: string[]
  ): Promise<BulkImportResult> {
    const result: BulkImportResult = {
      success: 0,
      failed: 0,
      errors: [],
    };

    const customerRepo = this.manager.getRepository(Customer);

    for (const phone of phoneNumbers) {
      try {
        // Validate phone number format
        if (!this.isValidPhoneNumber(phone)) {
          result.failed++;
          result.errors.push({
            phone,
            error: "Invalid phone number format",
          });
          continue;
        }

        // Find customer by phone
        const customer = await customerRepo.findOne({
          where: { phone },
        });

        if (!customer) {
          result.failed++;
          result.errors.push({
            phone,
            error: "Customer not found",
          });
          continue;
        }

        // Update customer identity
        await customerRepo.update(customer.id, {
          metadata: {
            ...customer.metadata,
            is_internal: true,
          },
        });

        result.success++;
      } catch (error: unknown) {
        result.failed++;
        result.errors.push({
          phone,
          error: (error as Error).message,
        });
      }
    }

    return result;
  }

  /**
   * Set customer identity
   */
  async setCustomerIdentity(
    customerId: string,
    isInternal: boolean
  ): Promise<void> {
    const customerRepo = this.manager.getRepository(Customer);
    const customer = await customerRepo.findOne({
      where: { id: customerId },
    });

    if (!customer) {
      throw new Error("Customer not found");
    }

    await customerRepo.update(customerId, {
      metadata: {
        ...customer.metadata,
        is_internal: isInternal,
      },
    });
  }

  /**
   * Bulk set customer identities
   */
  async bulkSetCustomerIdentity(
    customerIds: string[],
    isInternal: boolean
  ): Promise<void> {
    const customerRepo = this.manager.getRepository(Customer);

    for (const customerId of customerIds) {
      const customer = await customerRepo.findOne({
        where: { id: customerId },
      });

      if (customer) {
        await customerRepo.update(customerId, {
          metadata: {
            ...customer.metadata,
            is_internal: isInternal,
          },
        });
      }
    }
  }

  /**
   * Set customer status (enable/disable)
   */
  async setCustomerStatus(
    customerId: string,
    status: "active" | "disabled"
  ): Promise<void> {
    const customerRepo = this.manager.getRepository(Customer);
    const customer = await customerRepo.findOne({
      where: { id: customerId },
    });

    if (!customer) {
      throw new Error("Customer not found");
    }

    await customerRepo.update(customerId, {
      metadata: {
        ...customer.metadata,
        status,
      },
    });
  }

  /**
   * Bulk set customer status
   */
  async bulkSetCustomerStatus(
    customerIds: string[],
    status: "active" | "disabled"
  ): Promise<void> {
    const customerRepo = this.manager.getRepository(Customer);

    for (const customerId of customerIds) {
      const customer = await customerRepo.findOne({
        where: { id: customerId },
      });

      if (customer) {
        await customerRepo.update(customerId, {
          metadata: {
            ...customer.metadata,
            status,
          },
        });
      }
    }
  }

  /**
   * Get customer details with order and return history
   */
  async getCustomerDetails(customerId: string): Promise<any> {
    const customerRepo = this.manager.getRepository(Customer);
    const customer = await customerRepo.findOne({
      where: { id: customerId },
    });

    if (!customer) {
      throw new Error("Customer not found");
    }

    // Get orders
    const orderRepo = this.manager.getRepository("Order");
    const orders = await orderRepo.find({
      where: { customer_id: customerId },
      order: { created_at: "DESC" },
      take: 10,
    });

    // Get returns
    const returnRepo = this.manager.getRepository("Return");
    const returns = await returnRepo.find({
      where: { order: { customer_id: customerId } },
      relations: ["order"],
      order: { created_at: "DESC" },
      take: 10,
    });

    const stats = await this.getCustomerStats(customerId);

    return {
      id: customer.id,
      email: customer.email,
      phone: customer.phone, // Full phone number for details view
      nickname: customer.metadata?.nickname || `${customer.first_name} ${customer.last_name}`.trim(),
      avatar: customer.metadata?.avatar_url || "",
      is_internal: customer.metadata?.is_internal === true,
      status: customer.metadata?.status || "active",
      registered_at: customer.created_at,
      total_spending: stats.totalSpending,
      order_count: stats.orderCount,
      recent_orders: orders,
      recent_returns: returns,
    };
  }

  /**
   * Mask phone number for privacy (138****5678)
   */
  private maskPhoneNumber(phone: string): string {
    if (!phone || phone.length < 11) {
      return phone;
    }
    return phone.substring(0, 3) + "****" + phone.substring(7);
  }

  /**
   * Validate phone number format (Chinese mobile)
   */
  private isValidPhoneNumber(phone: string): boolean {
    const phoneRegex = /^1[3-9]\d{9}$/;
    return phoneRegex.test(phone);
  }
}

export default CustomerManagementService;
