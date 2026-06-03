/**
 * Fulfillment Service
 * 
 * Handles order fulfillment, shipping, and logistics tracking.
 * Integrates with external logistics APIs for real-time tracking.
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager } from "typeorm";
import { Fulfillment, FulfillmentStatus, TrackingTrace } from "../models/fulfillment";
import { Order, OrderStatus } from "../models/order";
import ShippingProviderService from "./shipping-provider.service";
import { WechatSubscriptionService } from "./wechat-subscription.service";

interface CreateFulfillmentDto {
  order_id: string;
  shipping_provider_id: string;
  tracking_number: string;
  items: FulfillmentItemDto[];
  shipper_name?: string;
  shipper_phone?: string;
  shipping_note?: string;
}

interface FulfillmentItemDto {
  item_id: string;
  quantity: number;
}

interface UpdateTrackingDto {
  tracking_number?: string;
  shipping_provider_id?: string;
  fulfillment_status?: FulfillmentStatus;
  estimated_delivery_at?: Date;
}

interface FulfillmentFilters {
  order_id?: string;
  shipping_provider_id?: string;
  fulfillment_status?: FulfillmentStatus;
  tracking_number?: string;
}

interface FulfillmentListResult {
  fulfillments: Fulfillment[];
  count: number;
}

class FulfillmentService extends TransactionBaseService {
  private shippingProviderService: ShippingProviderService;
  private wechatSubscriptionService: WechatSubscriptionService;

  constructor(container: any) {
    super(container);
    this.shippingProviderService = container.shippingProviderService;
    this.wechatSubscriptionService = new WechatSubscriptionService();
  }

  /**
   * Create fulfillment (ship order)
   */
  async createFulfillment(
    data: CreateFulfillmentDto
  ): Promise<Fulfillment> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const orderRepo = manager.getRepository(Order);
      const fulfillmentRepo = manager.getRepository(Fulfillment);

      // Get order
      const order = await orderRepo.findOne({
        where: { id: data.order_id },
        relations: ["items"],
      });

      if (!order) {
        throw new Error("Order not found");
      }

      // Validate order status
      if (order.custom_status !== OrderStatus.CONFIRMED) {
        throw new Error(
          `Cannot fulfill order with status: ${order.custom_status}. Order must be confirmed first.`
        );
      }

      // Validate shipping provider
      const provider = await this.shippingProviderService.getProvider(
        data.shipping_provider_id
      );

      if (provider.status !== "active") {
        throw new Error(
          `Shipping provider "${provider.name}" is not active`
        );
      }

      // Validate items
      const orderItemIds = order.items.map((item: any) => item.id);
      for (const fulfillmentItem of data.items) {
        if (!orderItemIds.includes(fulfillmentItem.item_id)) {
          throw new Error(
            `Item ${fulfillmentItem.item_id} not found in order`
          );
        }
      }

      // Create fulfillment
      const fulfillment = fulfillmentRepo.create({
        order_id: data.order_id,
        shipping_provider_id: data.shipping_provider_id,
        tracking_number: data.tracking_number,
        fulfillment_status: FulfillmentStatus.SHIPPED,
        shipped_at: new Date(),
        custom_metadata: {
          shipper_name: data.shipper_name,
          shipper_phone: data.shipper_phone,
          shipping_note: data.shipping_note,
        },
        data: {
          items: data.items,
        } as any,
      });

      const savedFulfillment = await fulfillmentRepo.save(fulfillment);

      // Update order fulfillment status
      order.fulfillment_status = "fulfilled" as any;
      await orderRepo.save(order);

      // Reload with relations
      const completeFulfillment = await fulfillmentRepo.findOne({
        where: { id: savedFulfillment.id },
        relations: ["shipping_provider", "order", "order.customer"],
      });

      // Send order shipped notification (Requirement 13.1)
      if (completeFulfillment && completeFulfillment.order && completeFulfillment.order.customer) {
        const openid = this.wechatSubscriptionService.getOpenidFromCustomer(completeFulfillment.order.customer);
        if (openid) {
          try {
            // Add provider name to fulfillment for notification
            if (completeFulfillment.shipping_provider) {
              (completeFulfillment as any).provider_name = completeFulfillment.shipping_provider.name;
            }
            await this.wechatSubscriptionService.sendOrderShippedNotification(
              completeFulfillment.order as any,
              completeFulfillment,
              openid
            );
          } catch (error: unknown) {
            console.error(`Failed to send order shipped notification for order ${data.order_id}:`, error);
            // Don't fail the fulfillment if notification fails
          }
        }
      }

      return completeFulfillment!;
    });
  }

  /**
   * Get fulfillment by ID
   */
  async getFulfillment(fulfillmentId: string): Promise<Fulfillment> {
    const fulfillmentRepo = this.manager_.getRepository(Fulfillment);

    const fulfillment = await fulfillmentRepo.findOne({
      where: { id: fulfillmentId },
      relations: ["shipping_provider", "order"],
    });

    if (!fulfillment) {
      throw new Error("Fulfillment not found");
    }

    return fulfillment;
  }

  /**
   * Get fulfillment by tracking number
   */
  async getFulfillmentByTrackingNumber(
    trackingNumber: string
  ): Promise<Fulfillment> {
    const fulfillmentRepo = this.manager_.getRepository(Fulfillment);

    const fulfillment = await fulfillmentRepo.findOne({
      where: { tracking_number: trackingNumber },
      relations: ["shipping_provider", "order"],
    });

    if (!fulfillment) {
      throw new Error(
        `Fulfillment with tracking number "${trackingNumber}" not found`
      );
    }

    return fulfillment;
  }

  /**
   * List fulfillments with filters
   */
  async listFulfillments(
    filters: FulfillmentFilters = {},
    options: { limit?: number; offset?: number } = {}
  ): Promise<FulfillmentListResult> {
    const fulfillmentRepo = this.manager_.getRepository(Fulfillment);

    const queryBuilder = fulfillmentRepo
      .createQueryBuilder("fulfillment")
      .leftJoinAndSelect("fulfillment.shipping_provider", "provider")
      .leftJoinAndSelect("fulfillment.order", "order");

    // Apply filters
    if (filters.order_id) {
      queryBuilder.andWhere("fulfillment.order_id = :orderId", {
        orderId: filters.order_id,
      });
    }

    if (filters.shipping_provider_id) {
      queryBuilder.andWhere(
        "fulfillment.shipping_provider_id = :providerId",
        { providerId: filters.shipping_provider_id }
      );
    }

    if (filters.fulfillment_status) {
      queryBuilder.andWhere("fulfillment.fulfillment_status = :status", {
        status: filters.fulfillment_status,
      });
    }

    if (filters.tracking_number) {
      queryBuilder.andWhere("fulfillment.tracking_number = :trackingNumber", {
        trackingNumber: filters.tracking_number,
      });
    }

    // Apply pagination
    const limit = options.limit || 20;
    const offset = options.offset || 0;

    queryBuilder
      .take(limit)
      .skip(offset)
      .orderBy("fulfillment.created_at", "DESC");

    const [fulfillments, count] = await queryBuilder.getManyAndCount();

    return { fulfillments, count };
  }

  /**
   * Update fulfillment tracking information
   */
  async updateTracking(
    fulfillmentId: string,
    data: UpdateTrackingDto
  ): Promise<Fulfillment> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const fulfillmentRepo = manager.getRepository(Fulfillment);

      const fulfillment = await fulfillmentRepo.findOne({
        where: { id: fulfillmentId },
      });

      if (!fulfillment) {
        throw new Error("Fulfillment not found");
      }

      // Update fields
      if (data.tracking_number !== undefined) {
        fulfillment.tracking_number = data.tracking_number;
      }

      if (data.shipping_provider_id !== undefined) {
        // Validate provider
        await this.shippingProviderService.getProvider(
          data.shipping_provider_id
        );
        fulfillment.shipping_provider_id = data.shipping_provider_id;
      }

      if (data.fulfillment_status !== undefined) {
        fulfillment.fulfillment_status = data.fulfillment_status;

        // Update timestamps based on status
        if (data.fulfillment_status === FulfillmentStatus.DELIVERED) {
          fulfillment.delivered_at = new Date();
        }
      }

      if (data.estimated_delivery_at !== undefined) {
        fulfillment.estimated_delivery_at = data.estimated_delivery_at;
      }

      return await fulfillmentRepo.save(fulfillment);
    });
  }

  /**
   * Query logistics tracking information from external API
   * This is a placeholder - actual implementation depends on specific logistics provider APIs
   */
  async queryTracking(fulfillmentId: string): Promise<Fulfillment> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const fulfillmentRepo = manager.getRepository(Fulfillment);

      const fulfillment = await fulfillmentRepo.findOne({
        where: { id: fulfillmentId },
        relations: ["shipping_provider", "order", "order.customer"],
      });

      if (!fulfillment) {
        throw new Error("Fulfillment not found");
      }

      if (!fulfillment.tracking_number) {
        throw new Error("Tracking number not set for this fulfillment");
      }

      if (!fulfillment.shipping_provider) {
        throw new Error("Shipping provider not set for this fulfillment");
      }

      const previousStatus = fulfillment.fulfillment_status;

      // Call external logistics API
      const trackingInfo = await this.callLogisticsAPI(
        fulfillment.shipping_provider,
        fulfillment.tracking_number
      );

      // Update fulfillment with tracking info
      fulfillment.tracking_info = trackingInfo;
      if (!fulfillment.tracking_info) {
        fulfillment.tracking_info = {};
      }
      fulfillment.tracking_info.last_updated_at = new Date().toISOString();

      // Update status based on tracking info
      if (trackingInfo.traces && trackingInfo.traces.length > 0) {
        const latestTrace = trackingInfo.traces[0];
        fulfillment.fulfillment_status = this.mapTrackingStatusToFulfillmentStatus(
          latestTrace.status
        );

        // Update delivered timestamp if delivered
        if (fulfillment.fulfillment_status === FulfillmentStatus.DELIVERED) {
          fulfillment.delivered_at = new Date(latestTrace.time);
        }
      }

      const savedFulfillment = await fulfillmentRepo.save(fulfillment);

      // Send logistics update notification if status changed (Requirement 13.2)
      if (previousStatus !== savedFulfillment.fulfillment_status && fulfillment.order && fulfillment.order.customer) {
        const openid = this.wechatSubscriptionService.getOpenidFromCustomer(fulfillment.order.customer);
        if (openid) {
          try {
            // Add provider name to fulfillment for notification
            if (fulfillment.shipping_provider) {
              (savedFulfillment as any).provider_name = fulfillment.shipping_provider.name;
            }
            
            // Get status text from latest trace
            const statusText = trackingInfo.traces && trackingInfo.traces.length > 0
              ? trackingInfo.traces[0].description
              : "物流状态已更新";

            await this.wechatSubscriptionService.sendLogisticsUpdateNotification(
              fulfillment.order as any,
              savedFulfillment,
              statusText,
              openid
            );
          } catch (error: unknown) {
            console.error(`Failed to send logistics update notification for fulfillment ${fulfillmentId}:`, error);
            // Don't fail the tracking query if notification fails
          }
        }
      }

      return savedFulfillment;
    });
  }

  /**
   * Call external logistics API to get tracking information
   * This is a placeholder implementation
   */
  private async callLogisticsAPI(
    provider: any,
    trackingNumber: string
  ): Promise<any> {
    // TODO: Implement actual API calls based on provider
    // Different providers (SF Express, YTO, ZTO, etc.) have different APIs
    
    // For now, return mock data
    const mockTraces: TrackingTrace[] = [
      {
        time: new Date().toISOString(),
        status: "in_transit",
        location: "北京市朝阳区",
        description: "快件已到达北京市朝阳区分拨中心",
      },
      {
        time: new Date(Date.now() - 3600000).toISOString(),
        status: "shipped",
        location: "上海市浦东新区",
        description: "快件已从上海市浦东新区发出",
      },
    ];

    return {
      traces: mockTraces,
      provider_code: provider.code,
      tracking_number: trackingNumber,
    };
  }

  /**
   * Map logistics provider status to fulfillment status
   */
  private mapTrackingStatusToFulfillmentStatus(
    trackingStatus: string
  ): FulfillmentStatus {
    const statusMap: Record<string, FulfillmentStatus> = {
      shipped: FulfillmentStatus.SHIPPED,
      in_transit: FulfillmentStatus.IN_TRANSIT,
      out_for_delivery: FulfillmentStatus.OUT_FOR_DELIVERY,
      delivered: FulfillmentStatus.DELIVERED,
      failed: FulfillmentStatus.FAILED,
      returned: FulfillmentStatus.RETURNED,
    };

    return statusMap[trackingStatus] || FulfillmentStatus.IN_TRANSIT;
  }

  /**
   * Cancel fulfillment
   */
  async cancelFulfillment(fulfillmentId: string): Promise<Fulfillment> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const fulfillmentRepo = manager.getRepository(Fulfillment);
      const orderRepo = manager.getRepository(Order);

      const fulfillment = await fulfillmentRepo.findOne({
        where: { id: fulfillmentId },
        relations: ["order"],
      });

      if (!fulfillment) {
        throw new Error("Fulfillment not found");
      }

      if (fulfillment.fulfillment_status === FulfillmentStatus.DELIVERED) {
        throw new Error("Cannot cancel delivered fulfillment");
      }

      fulfillment.canceled_at = new Date();
      await fulfillmentRepo.save(fulfillment);

      // Update order fulfillment status
      const order = fulfillment.order;
      if (order) {
        order.fulfillment_status = "not_fulfilled" as any;
        await orderRepo.save(order);
      }

      return fulfillment;
    });
  }

  /**
   * Get fulfillments by order ID
   */
  async getFulfillmentsByOrder(orderId: string): Promise<Fulfillment[]> {
    const result = await this.listFulfillments({ order_id: orderId });
    return result.fulfillments;
  }
}

export default FulfillmentService;
