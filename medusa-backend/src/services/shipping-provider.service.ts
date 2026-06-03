/**
 * Shipping Provider Service
 * 
 * Manages shipping providers (logistics companies) and their configurations.
 * Handles CRUD operations and provider status management.
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager } from "typeorm";
import { ShippingProvider, ShippingProviderStatus } from "../models/shipping-provider";

interface CreateShippingProviderDto {
  name: string;
  code: string;
  contact_phone?: string;
  status?: ShippingProviderStatus;
  api_config?: {
    api_url?: string;
    api_key?: string;
    app_id?: string;
    app_secret?: string;
    customer_code?: string;
    [key: string]: any;
  };
  logo_url?: string;
  description?: string;
  sort_order?: number;
  metadata?: any;
}

interface UpdateShippingProviderDto {
  name?: string;
  contact_phone?: string;
  status?: ShippingProviderStatus;
  api_config?: any;
  logo_url?: string;
  description?: string;
  sort_order?: number;
  metadata?: any;
}

interface ShippingProviderFilters {
  status?: ShippingProviderStatus;
  code?: string;
  q?: string;
}

interface ShippingProviderListResult {
  providers: ShippingProvider[];
  count: number;
}

class ShippingProviderService extends TransactionBaseService {
  constructor(container: any) {
    super(container);
  }

  /**
   * Create a new shipping provider
   */
  async createProvider(
    data: CreateShippingProviderDto
  ): Promise<ShippingProvider> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const providerRepo = manager.getRepository(ShippingProvider);

      // Check if code already exists
      const existing = await providerRepo.findOne({
        where: { code: data.code },
      });

      if (existing) {
        throw new Error(`Shipping provider with code "${data.code}" already exists`);
      }

      const provider = providerRepo.create({
        name: data.name,
        code: data.code,
        contact_phone: data.contact_phone,
        status: data.status || ShippingProviderStatus.ACTIVE,
        api_config: data.api_config,
        logo_url: data.logo_url,
        description: data.description,
        sort_order: data.sort_order || 0,
        metadata: data.metadata,
      });

      return await providerRepo.save(provider);
    });
  }

  /**
   * Get shipping provider by ID
   */
  async getProvider(providerId: string): Promise<ShippingProvider> {
    const providerRepo = this.manager_.getRepository(ShippingProvider);

    const provider = await providerRepo.findOne({
      where: { id: providerId },
    });

    if (!provider) {
      throw new Error("Shipping provider not found");
    }

    return provider;
  }

  /**
   * Get shipping provider by code
   */
  async getProviderByCode(code: string): Promise<ShippingProvider> {
    const providerRepo = this.manager_.getRepository(ShippingProvider);

    const provider = await providerRepo.findOne({
      where: { code },
    });

    if (!provider) {
      throw new Error(`Shipping provider with code "${code}" not found`);
    }

    return provider;
  }

  /**
   * List shipping providers with filters
   */
  async listProviders(
    filters: ShippingProviderFilters = {},
    options: { limit?: number; offset?: number } = {}
  ): Promise<ShippingProviderListResult> {
    const providerRepo = this.manager_.getRepository(ShippingProvider);

    const queryBuilder = providerRepo.createQueryBuilder("provider");

    // Apply filters
    if (filters.status) {
      queryBuilder.andWhere("provider.status = :status", {
        status: filters.status,
      });
    }

    if (filters.code) {
      queryBuilder.andWhere("provider.code = :code", {
        code: filters.code,
      });
    }

    if (filters.q) {
      queryBuilder.andWhere(
        "(provider.name LIKE :query OR provider.code LIKE :query)",
        { query: `%${filters.q}%` }
      );
    }

    // Apply pagination
    const limit = options.limit || 50;
    const offset = options.offset || 0;

    queryBuilder
      .take(limit)
      .skip(offset)
      .orderBy("provider.sort_order", "ASC")
      .addOrderBy("provider.created_at", "DESC");

    const [providers, count] = await queryBuilder.getManyAndCount();

    return { providers, count };
  }

  /**
   * Update shipping provider
   */
  async updateProvider(
    providerId: string,
    data: UpdateShippingProviderDto
  ): Promise<ShippingProvider> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const providerRepo = manager.getRepository(ShippingProvider);

      const provider = await providerRepo.findOne({
        where: { id: providerId },
      });

      if (!provider) {
        throw new Error("Shipping provider not found");
      }

      // Update fields
      if (data.name !== undefined) provider.name = data.name;
      if (data.contact_phone !== undefined)
        provider.contact_phone = data.contact_phone;
      if (data.status !== undefined) provider.status = data.status;
      if (data.api_config !== undefined) provider.api_config = data.api_config;
      if (data.logo_url !== undefined) provider.logo_url = data.logo_url;
      if (data.description !== undefined)
        provider.description = data.description;
      if (data.sort_order !== undefined) provider.sort_order = data.sort_order;
      if (data.metadata !== undefined) provider.metadata = data.metadata;

      return await providerRepo.save(provider);
    });
  }

  /**
   * Delete shipping provider
   */
  async deleteProvider(providerId: string): Promise<void> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const providerRepo = manager.getRepository(ShippingProvider);

      const provider = await providerRepo.findOne({
        where: { id: providerId },
      });

      if (!provider) {
        throw new Error("Shipping provider not found");
      }

      // Check if provider is used in any fulfillments
      const fulfillmentRepo = manager.getRepository("fulfillment");
      const fulfillmentCount = await fulfillmentRepo.count({
        where: { shipping_provider_id: providerId },
      });

      if (fulfillmentCount > 0) {
        throw new Error(
          "Cannot delete shipping provider that is used in fulfillments. Please set status to inactive instead."
        );
      }

      await providerRepo.remove(provider);
    });
  }

  /**
   * Enable shipping provider
   */
  async enableProvider(providerId: string): Promise<ShippingProvider> {
    return await this.updateProvider(providerId, {
      status: ShippingProviderStatus.ACTIVE,
    });
  }

  /**
   * Disable shipping provider
   */
  async disableProvider(providerId: string): Promise<ShippingProvider> {
    return await this.updateProvider(providerId, {
      status: ShippingProviderStatus.INACTIVE,
    });
  }

  /**
   * Get active shipping providers
   */
  async getActiveProviders(): Promise<ShippingProvider[]> {
    const result = await this.listProviders({
      status: ShippingProviderStatus.ACTIVE,
    });
    return result.providers;
  }
}

export default ShippingProviderService;
