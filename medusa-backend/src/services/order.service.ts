/**
 * Order Service
 * 
 * Handles order creation, status management, and auto-cancellation.
 * Implements idempotency for order creation and 30-minute auto-cancel.
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager } from "typeorm";
import { Order, OrderStatus } from "../models/order";
import { Cart } from "../models/cart";
import { UserContext } from "../types";
import Redis from "ioredis";
import InventoryService from "./inventory.service";
import { WechatSubscriptionService } from "./wechat-subscription.service";

interface CreateOrderDto {
  cart_id: string;
  shipping_address: {
    first_name: string;
    last_name: string;
    phone: string;
    address_1: string;
    city: string;
    province: string;
    postal_code: string;
    country_code?: string;
  };
  idempotency_key: string;
}

interface OrderFilters {
  status?: OrderStatus[];
  customer_id?: string;
  date_from?: Date;
  date_to?: Date;
}

interface OrderListResult {
  orders: Order[];
  count: number;
}

class OrderService extends TransactionBaseService {
  private redis: Redis;
  private inventoryService: InventoryService;
  private wechatSubscriptionService: WechatSubscriptionService;
  private eventBusService: any;
  private readonly IDEMPOTENCY_TTL = 24 * 60 * 60; // 24 hours

  constructor(container: any) {
    super(container);
    this.redis = container.redisClient;
    this.inventoryService = container.inventoryService;
    this.wechatSubscriptionService = new WechatSubscriptionService();
    this.eventBusService = container.eventBusService;
  }

  /**
   * Create order from cart with idempotency
   */
  async createOrder(
    data: CreateOrderDto,
    userContext: UserContext
  ): Promise<Order> {
    // Check idempotency
    const existingOrder = await this.checkIdempotency(data.idempotency_key);
    if (existingOrder) {
      return existingOrder;
    }

    return await this.atomicPhase_(async (manager: EntityManager) => {
      const cartRepo = manager.getRepository(Cart);
      const orderRepo = manager.getRepository(Order);

      // Get cart with items
      const cart = await cartRepo.findOne({
        where: { id: data.cart_id },
        relations: ["items", "items.variant", "customer", "region"],
      });

      if (!cart) {
        throw new Error("Cart not found");
      }

      if (!cart.items || cart.items.length === 0) {
        throw new Error("Cart is empty");
      }

      // Validate inventory for all items
      for (const item of cart.items) {
        const variant = item.variant;
        if (variant.inventory_quantity < item.quantity) {
          throw new Error(
            `Insufficient inventory for ${item.title}. Available: ${variant.inventory_quantity}, Requested: ${item.quantity}`
          );
        }
      }

      // Reserve inventory
      const reservationItems = cart.items.map((item: any) => ({
        variantId: item.variant_id,
        quantity: item.quantity,
      }));

      const reservation = await this.inventoryService.reserveInventory(
        reservationItems
      );

      try {
        // Create order
        const order = orderRepo.create({
          customer_id: cart.customer_id,
          email: cart.email,
          cart_id: cart.id,
          region_id: cart.region_id,
          currency_code: (cart as any).currency_code || "CNY",
          custom_status: OrderStatus.PENDING,
          idempotency_key: data.idempotency_key,
          subtotal: cart.subtotal,
          discount_total: cart.discount_total || 0,
          shipping_total: cart.shipping_total || 0,
          total: cart.total,
          custom_metadata: {
            source: "mini-program",
            reservation_id: reservation.reservationId,
            ...cart.custom_metadata,
          },
        });

        // Save order
        const savedOrder = await orderRepo.save(order);

        // Create shipping address
        const addressRepo = manager.getRepository("address");
        const shippingAddress = addressRepo.create({
          ...data.shipping_address,
          country_code: data.shipping_address.country_code || "CN",
        });
        const savedAddress = await addressRepo.save(shippingAddress);

        // Update order with address
        savedOrder.shipping_address_id = savedAddress.id;
        await orderRepo.save(savedOrder);

        // Create order items
        const orderItemRepo = manager.getRepository("order_item");
        for (const cartItem of cart.items) {
          const orderItem = orderItemRepo.create({
            order_id: savedOrder.id,
            variant_id: cartItem.variant_id,
            title: cartItem.title,
            quantity: cartItem.quantity,
            unit_price: cartItem.unit_price,
            total: cartItem.unit_price * cartItem.quantity,
            metadata: cartItem.metadata,
          });
          await orderItemRepo.save(orderItem);
        }

        // Mark cart as completed
        cart.completed_at = new Date();
        await cartRepo.save(cart);

        // Store idempotency key
        await this.storeIdempotency(data.idempotency_key, savedOrder);

        // Schedule auto-cancel job
        await this.scheduleAutoCancel(savedOrder.id);

        // Reload order with relations
        const completeOrder = await orderRepo.findOne({
          where: { id: savedOrder.id },
          relations: ["items", "shipping_address", "customer"],
        });

        // Emit order.placed event for admin notification
        await this.eventBusService.emit("order.placed", {
          id: completeOrder!.id,
        });

        return completeOrder!;
      } catch (error: unknown) {
        // Release inventory reservation on error
        await this.inventoryService.releaseReservation(
          reservation.reservationId
        );
        throw error;
      }
    });
  }

  /**
   * Get order by ID
   */
  async getOrder(orderId: string, userContext: UserContext): Promise<Order> {
    const orderRepo = this.manager_.getRepository(Order);

    const order = await orderRepo.findOne({
      where: { id: orderId },
      relations: ["items", "items.variant", "shipping_address", "customer"],
    });

    if (!order) {
      throw new Error("Order not found");
    }

    // Check access permission
    if (
      !userContext.roles.includes("admin") &&
      order.customer_id !== userContext.userId
    ) {
      throw new Error("Unauthorized access to order");
    }

    return order;
  }

  /**
   * List orders with filters
   */
  async listOrders(
    filters: OrderFilters,
    options: { limit?: number; offset?: number } = {}
  ): Promise<OrderListResult> {
    const orderRepo = this.manager_.getRepository(Order);

    const queryBuilder = orderRepo
      .createQueryBuilder("order")
      .leftJoinAndSelect("order.items", "items")
      .leftJoinAndSelect("order.customer", "customer")
      .leftJoinAndSelect("order.shipping_address", "shipping_address");

    // Apply filters
    if (filters.status && filters.status.length > 0) {
      queryBuilder.andWhere("order.custom_status IN (:...statuses)", {
        statuses: filters.status,
      });
    }

    if (filters.customer_id) {
      queryBuilder.andWhere("order.customer_id = :customerId", {
        customerId: filters.customer_id,
      });
    }

    if (filters.date_from) {
      queryBuilder.andWhere("order.created_at >= :dateFrom", {
        dateFrom: filters.date_from,
      });
    }

    if (filters.date_to) {
      queryBuilder.andWhere("order.created_at <= :dateTo", {
        dateTo: filters.date_to,
      });
    }

    // Apply pagination
    const limit = options.limit || 20;
    const offset = options.offset || 0;

    queryBuilder.take(limit).skip(offset).orderBy("order.created_at", "DESC");

    const [orders, count] = await queryBuilder.getManyAndCount();

    return { orders, count };
  }

  /**
   * Update order status
   */
  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    userContext: UserContext
  ): Promise<Order> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const orderRepo = manager.getRepository(Order);

      const order = await orderRepo.findOne({
        where: { id: orderId },
        relations: ["items", "customer"],
      });

      if (!order) {
        throw new Error("Order not found");
      }

      // Validate status transition
      this.validateStatusTransition(order.custom_status, status);

      const oldStatus = order.custom_status;
      order.custom_status = status;

      // Handle status-specific logic
      if (status === OrderStatus.CANCELLED) {
        // Release inventory
        const reservationId = order.custom_metadata?.reservation_id;
        if (reservationId) {
          await this.inventoryService.releaseReservation(reservationId);
        }
      } else if (status === OrderStatus.CONFIRMED) {
        // Confirm inventory reservation (deduct from available stock)
        const reservationId = order.custom_metadata?.reservation_id;
        if (reservationId) {
          await this.inventoryService.confirmReservation(reservationId);
        }

        // Send payment success notification (Requirement 13.1)
        if (order.customer) {
          const openid = this.wechatSubscriptionService.getOpenidFromCustomer(order.customer);
          if (openid) {
            try {
              await this.wechatSubscriptionService.sendOrderPaidNotification(order, openid);
            } catch (error: unknown) {
              console.error(`Failed to send order paid notification for order ${orderId}:`, error);
              // Don't fail the order update if notification fails
            }
          }
        }
      } else if (status === OrderStatus.COMPLETED) {
        // Send order delivered notification (Requirement 13.1)
        if (order.customer) {
          const openid = this.wechatSubscriptionService.getOpenidFromCustomer(order.customer);
          if (openid) {
            try {
              await this.wechatSubscriptionService.sendOrderDeliveredNotification(order, openid);
            } catch (error: unknown) {
              console.error(`Failed to send order delivered notification for order ${orderId}:`, error);
              // Don't fail the order update if notification fails
            }
          }
        }
      }

      await orderRepo.save(order);

      return order;
    });
  }

  /**
   * Cancel order
   */
  async cancelOrder(
    orderId: string,
    reason: string,
    userContext: UserContext
  ): Promise<Order> {
    return await this.updateOrderStatus(
      orderId,
      OrderStatus.CANCELLED,
      userContext
    );
  }

  /**
   * Auto-cancel unpaid orders after 30 minutes
   */
  async autoCancelExpiredOrders(): Promise<void> {
    const orderRepo = this.manager_.getRepository(Order);

    const expiredOrders = await orderRepo
      .createQueryBuilder("order")
      .where("order.custom_status = :status", { status: OrderStatus.PENDING })
      .andWhere("order.auto_cancel_at <= :now", { now: new Date() })
      .getMany();

    for (const order of expiredOrders) {
      try {
        await this.updateOrderStatus(
          order.id,
          OrderStatus.CANCELLED,
          { userId: "system", isInternal: true, roles: ["system"], permissions: [] }
        );
      } catch (error: unknown) {
        console.error(`Failed to auto-cancel order ${order.id}:`, error);
      }
    }
  }

  /**
   * Validate status transition
   */
  private validateStatusTransition(
    currentStatus: OrderStatus,
    newStatus: OrderStatus
  ): void {
    const validTransitions: Record<OrderStatus, OrderStatus[]> = {
      [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
      [OrderStatus.CONFIRMED]: [OrderStatus.COMPLETED, OrderStatus.CANCELLED],
      [OrderStatus.CANCELLED]: [], // Cannot transition from cancelled
      [OrderStatus.COMPLETED]: [], // Cannot transition from completed
    };

    const allowedStatuses = validTransitions[currentStatus] || [];
    if (!allowedStatuses.includes(newStatus)) {
      throw new Error(
        `Invalid status transition from ${currentStatus} to ${newStatus}`
      );
    }
  }

  /**
   * Check idempotency key
   */
  private async checkIdempotency(key: string): Promise<Order | null> {
    const cacheKey = `idempotency:order:${key}`;
    const cached = await this.redis.get(cacheKey);

    if (cached) {
      const orderId = JSON.parse(cached);
      const orderRepo = this.manager_.getRepository(Order);
      return await orderRepo.findOne({
        where: { id: orderId },
        relations: ["items", "shipping_address"],
      });
    }

    return null;
  }

  /**
   * Store idempotency key
   */
  private async storeIdempotency(key: string, order: Order): Promise<void> {
    const cacheKey = `idempotency:order:${key}`;
    await this.redis.setex(
      cacheKey,
      this.IDEMPOTENCY_TTL,
      JSON.stringify(order.id)
    );
  }

  /**
   * Schedule auto-cancel job
   */
  private async scheduleAutoCancel(orderId: string): Promise<void> {
    // Store in Redis sorted set for scheduled jobs
    const score = Date.now() + 30 * 60 * 1000; // 30 minutes from now
    await this.redis.zadd("scheduled:order:cancel", score, orderId);
  }
}

export default OrderService;
