/**
 * Shipping Template Service
 * 
 * Manages shipping fee templates and calculates shipping costs.
 * Supports different billing methods: by weight, by quantity, or fixed fee.
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager } from "typeorm";
import {
  ShippingTemplate,
  BillingMethod,
  TemplateStatus,
  ShippingRule,
} from "../models/shipping-template";

interface CreateShippingTemplateDto {
  name: string;
  billing_method: BillingMethod;
  status?: TemplateStatus;
  rules: ShippingRule[];
  free_shipping_conditions?: {
    enabled: boolean;
    min_amount?: number;
    min_quantity?: number;
    applicable_regions?: string[];
  };
  description?: string;
  sort_order?: number;
  metadata?: any;
}

interface UpdateShippingTemplateDto {
  name?: string;
  billing_method?: BillingMethod;
  status?: TemplateStatus;
  rules?: ShippingRule[];
  free_shipping_conditions?: any;
  description?: string;
  sort_order?: number;
  metadata?: any;
}

interface ShippingTemplateFilters {
  status?: TemplateStatus;
  billing_method?: BillingMethod;
  q?: string;
}

interface ShippingTemplateListResult {
  templates: ShippingTemplate[];
  count: number;
}

interface CalculateShippingFeeParams {
  template_id: string;
  region_code: string;
  weight?: number; // in grams
  quantity?: number;
  order_amount?: number; // in cents
}

interface ShippingFeeResult {
  fee: number; // in cents
  is_free_shipping: boolean;
  applied_rule?: ShippingRule;
  calculation_details?: string;
}

class ShippingTemplateService extends TransactionBaseService {
  constructor(container: any) {
    super(container);
  }

  /**
   * Create a new shipping template
   */
  async createTemplate(
    data: CreateShippingTemplateDto
  ): Promise<ShippingTemplate> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const templateRepo = manager.getRepository(ShippingTemplate);

      // Validate rules
      this.validateRules(data.rules, data.billing_method);

      const template = templateRepo.create({
        name: data.name,
        billing_method: data.billing_method,
        status: data.status || TemplateStatus.ACTIVE,
        rules: data.rules,
        free_shipping_conditions: data.free_shipping_conditions,
        description: data.description,
        sort_order: data.sort_order || 0,
        metadata: data.metadata,
      });

      return await templateRepo.save(template);
    });
  }

  /**
   * Get shipping template by ID
   */
  async getTemplate(templateId: string): Promise<ShippingTemplate> {
    const templateRepo = this.manager_.getRepository(ShippingTemplate);

    const template = await templateRepo.findOne({
      where: { id: templateId },
    });

    if (!template) {
      throw new Error("Shipping template not found");
    }

    return template;
  }

  /**
   * List shipping templates with filters
   */
  async listTemplates(
    filters: ShippingTemplateFilters = {},
    options: { limit?: number; offset?: number } = {}
  ): Promise<ShippingTemplateListResult> {
    const templateRepo = this.manager_.getRepository(ShippingTemplate);

    const queryBuilder = templateRepo.createQueryBuilder("template");

    // Apply filters
    if (filters.status) {
      queryBuilder.andWhere("template.status = :status", {
        status: filters.status,
      });
    }

    if (filters.billing_method) {
      queryBuilder.andWhere("template.billing_method = :billingMethod", {
        billingMethod: filters.billing_method,
      });
    }

    if (filters.q) {
      queryBuilder.andWhere("template.name LIKE :query", {
        query: `%${filters.q}%`,
      });
    }

    // Apply pagination
    const limit = options.limit || 50;
    const offset = options.offset || 0;

    queryBuilder
      .take(limit)
      .skip(offset)
      .orderBy("template.sort_order", "ASC")
      .addOrderBy("template.created_at", "DESC");

    const [templates, count] = await queryBuilder.getManyAndCount();

    return { templates, count };
  }

  /**
   * Update shipping template
   */
  async updateTemplate(
    templateId: string,
    data: UpdateShippingTemplateDto
  ): Promise<ShippingTemplate> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const templateRepo = manager.getRepository(ShippingTemplate);

      const template = await templateRepo.findOne({
        where: { id: templateId },
      });

      if (!template) {
        throw new Error("Shipping template not found");
      }

      // Update fields
      if (data.name !== undefined) template.name = data.name;
      if (data.billing_method !== undefined)
        template.billing_method = data.billing_method;
      if (data.status !== undefined) template.status = data.status;
      if (data.rules !== undefined) {
        this.validateRules(data.rules, template.billing_method);
        template.rules = data.rules;
      }
      if (data.free_shipping_conditions !== undefined)
        template.free_shipping_conditions = data.free_shipping_conditions;
      if (data.description !== undefined)
        template.description = data.description;
      if (data.sort_order !== undefined) template.sort_order = data.sort_order;
      if (data.metadata !== undefined) template.metadata = data.metadata;

      return await templateRepo.save(template);
    });
  }

  /**
   * Delete shipping template
   */
  async deleteTemplate(templateId: string): Promise<void> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const templateRepo = manager.getRepository(ShippingTemplate);

      const template = await templateRepo.findOne({
        where: { id: templateId },
      });

      if (!template) {
        throw new Error("Shipping template not found");
      }

      await templateRepo.remove(template);
    });
  }

  /**
   * Calculate shipping fee based on template and parameters
   */
  async calculateShippingFee(
    params: CalculateShippingFeeParams
  ): Promise<ShippingFeeResult> {
    const template = await this.getTemplate(params.template_id);

    // Check free shipping conditions
    if (template.free_shipping_conditions?.enabled) {
      const isFreeShipping = this.checkFreeShipping(
        template.free_shipping_conditions,
        params
      );

      if (isFreeShipping) {
        return {
          fee: 0,
          is_free_shipping: true,
          calculation_details: "Free shipping conditions met",
        };
      }
    }

    // Find applicable rule for the region
    const rule = template.rules.find(
      (r) => r.region_code === params.region_code
    );

    if (!rule) {
      throw new Error(
        `No shipping rule found for region: ${params.region_code}`
      );
    }

    // Calculate fee based on billing method
    let fee = 0;
    let details = "";

    switch (template.billing_method) {
      case BillingMethod.BY_WEIGHT:
        if (params.weight === undefined) {
          throw new Error("Weight is required for BY_WEIGHT billing method");
        }
        const feeResult = this.calculateByWeight(rule, params.weight);
        fee = feeResult.fee;
        details = feeResult.details;
        break;

      case BillingMethod.BY_QUANTITY:
        if (params.quantity === undefined) {
          throw new Error(
            "Quantity is required for BY_QUANTITY billing method"
          );
        }
        const qtyResult = this.calculateByQuantity(rule, params.quantity);
        fee = qtyResult.fee;
        details = qtyResult.details;
        break;

      case BillingMethod.FIXED_FEE:
        fee = rule.fixed_fee || 0;
        details = `Fixed fee: ¥${(fee / 100).toFixed(2)}`;
        break;

      default:
        throw new Error(`Unknown billing method: ${template.billing_method}`);
    }

    return {
      fee,
      is_free_shipping: false,
      applied_rule: rule,
      calculation_details: details,
    };
  }

  /**
   * Validate shipping rules
   */
  private validateRules(rules: ShippingRule[], billingMethod: BillingMethod): void {
    if (!rules || rules.length === 0) {
      throw new Error("At least one shipping rule is required");
    }

    for (const rule of rules) {
      if (!rule.region_code || !rule.region_name) {
        throw new Error("Region code and name are required for each rule");
      }

      switch (billingMethod) {
        case BillingMethod.BY_WEIGHT:
          if (
            rule.first_weight === undefined ||
            rule.first_weight_fee === undefined ||
            rule.additional_weight === undefined ||
            rule.additional_weight_fee === undefined
          ) {
            throw new Error(
              "Weight-based rules require first_weight, first_weight_fee, additional_weight, and additional_weight_fee"
            );
          }
          break;

        case BillingMethod.BY_QUANTITY:
          if (
            rule.first_quantity === undefined ||
            rule.first_quantity_fee === undefined ||
            rule.additional_quantity === undefined ||
            rule.additional_quantity_fee === undefined
          ) {
            throw new Error(
              "Quantity-based rules require first_quantity, first_quantity_fee, additional_quantity, and additional_quantity_fee"
            );
          }
          break;

        case BillingMethod.FIXED_FEE:
          if (rule.fixed_fee === undefined) {
            throw new Error("Fixed fee rules require fixed_fee");
          }
          break;
      }
    }
  }

  /**
   * Check if free shipping conditions are met
   */
  private checkFreeShipping(
    conditions: any,
    params: CalculateShippingFeeParams
  ): boolean {
    // Check minimum amount
    if (conditions.min_amount && params.order_amount) {
      if (params.order_amount < conditions.min_amount) {
        return false;
      }
    }

    // Check minimum quantity
    if (conditions.min_quantity && params.quantity) {
      if (params.quantity < conditions.min_quantity) {
        return false;
      }
    }

    // Check applicable regions
    if (conditions.applicable_regions && conditions.applicable_regions.length > 0) {
      if (!conditions.applicable_regions.includes(params.region_code)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Calculate shipping fee by weight
   */
  private calculateByWeight(
    rule: ShippingRule,
    weight: number
  ): { fee: number; details: string } {
    let fee = rule.first_weight_fee!;
    let details = `First ${rule.first_weight}g: ¥${(rule.first_weight_fee! / 100).toFixed(2)}`;

    if (weight > rule.first_weight!) {
      const additionalWeight = weight - rule.first_weight!;
      const additionalUnits = Math.ceil(
        additionalWeight / rule.additional_weight!
      );
      const additionalFee = additionalUnits * rule.additional_weight_fee!;
      fee += additionalFee;
      details += `, Additional ${additionalWeight}g (${additionalUnits} units): ¥${(additionalFee / 100).toFixed(2)}`;
    }

    details += `, Total: ¥${(fee / 100).toFixed(2)}`;
    return { fee, details };
  }

  /**
   * Calculate shipping fee by quantity
   */
  private calculateByQuantity(
    rule: ShippingRule,
    quantity: number
  ): { fee: number; details: string } {
    let fee = rule.first_quantity_fee!;
    let details = `First ${rule.first_quantity} items: ¥${(rule.first_quantity_fee! / 100).toFixed(2)}`;

    if (quantity > rule.first_quantity!) {
      const additionalQuantity = quantity - rule.first_quantity!;
      const additionalUnits = Math.ceil(
        additionalQuantity / rule.additional_quantity!
      );
      const additionalFee = additionalUnits * rule.additional_quantity_fee!;
      fee += additionalFee;
      details += `, Additional ${additionalQuantity} items (${additionalUnits} units): ¥${(additionalFee / 100).toFixed(2)}`;
    }

    details += `, Total: ¥${(fee / 100).toFixed(2)}`;
    return { fee, details };
  }

  /**
   * Get active templates
   */
  async getActiveTemplates(): Promise<ShippingTemplate[]> {
    const result = await this.listTemplates({
      status: TemplateStatus.ACTIVE,
    });
    return result.templates;
  }
}

export default ShippingTemplateService;
