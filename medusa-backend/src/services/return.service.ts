/**
 * Return Service
 * 
 * Handles after-sales return/refund requests.
 * Manages return workflow, refund processing, and inventory recovery.
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager } from "typeorm";
import { Return, ReturnType, ReturnStatus, ReturnReason } from "../models/return";
import { ReturnItem } from "../models/return-item";
import { Order, OrderStatus } from "../models/order";
import InventoryService from "./inventory.service";
import { CouponService } from "./coupon.service";
import { WechatSubscriptionService } from "./wechat-subscription.service";

interface CreateReturnDto {
  order_id: string;
  customer_id: string;
  return_type: ReturnType;
  reason: ReturnReason;
  description?: string;
  evidence_images?: string[];
  refund_amount: number;
  items: ReturnItemDto[];
  return_shipping_provider_id?: string;
  return_tracking_number?: string;
  metadata?: any;
}

interface ReturnItemDto {
  item_id: string;
  variant_id: string;
  quantity: number;
  title: string;
  unit_price: number;
}

interface ApproveReturnDto {
  admin_note?: string;
  approved_by: string;
}

interface RejectReturnDto {
  admin_note: string;
  rejected_by: string;
}

interface ConfirmReceiptDto {
  confirmed_by: string;
  note?: string;
}

interface ReturnFilters {
  order_id?: string;
  customer_id?: string;
  status?: ReturnStatus;
  return_type?: ReturnType;
}

interface ReturnListResult {
  returns: Return[];
  count: number;
}

class ReturnService extends TransactionBaseService {
  private inventoryService: InventoryService;
  private couponService: CouponService;
  private wechatSubscriptionService: WechatSubscriptionService;
  private eventBusService: any;

  constructor(container: any) {
    super(container);
    this.inventoryService = container.inventoryService;
    this.couponService = container.couponService;
    this.wechatSubscriptionService = new WechatSubscriptionService();
    this.eventBusService = container.eventBusService;
  }

  /**
   * Create return request (submit after-sales application)
   * 需求: 10.1
   */
  async createReturn(data: CreateReturnDto): Promise<Return> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const orderRepo = manager.getRepository(Order);
      const returnRepo = manager.getRepository(Return);
      const returnItemRepo = manager.getRepository(ReturnItem);

      // Validate order exists and belongs to customer
      const order = await orderRepo.findOne({
        where: { id: data.order_id },
        relations: ["items"],
      });

      if (!order) {
        throw new Error("Order not found");
      }

      if (order.customer_id !== data.customer_id) {
        throw new Error("Order does not belong to this customer");
      }

      // Validate order is paid
      if (order.payment_status !== "captured") {
        throw new Error("Cannot create return for unpaid order");
      }

      // Validate order is not already cancelled
      if (order.custom_status === OrderStatus.CANCELLED) {
        throw new Error("Cannot create return for cancelled order");
      }

      // Check if there's already a pending return for this order
      const existingReturn = await returnRepo.findOne({
        where: {
          order_id: data.order_id,
          status: ReturnStatus.PENDING,
        },
      });

      if (existingReturn) {
        throw new Error("There is already a pending return request for this order");
      }

      // Validate items belong to order
      const orderItemIds = order.items.map((item: any) => item.id);
      for (const returnItem of data.items) {
        if (!orderItemIds.includes(returnItem.item_id)) {
          throw new Error(`Item ${returnItem.item_id} not found in order`);
        }
      }

      // Validate refund amount
      if (data.refund_amount <= 0) {
        throw new Error("Refund amount must be greater than 0");
      }

      if (data.refund_amount > order.total) {
        throw new Error("Refund amount cannot exceed order total");
      }

      // For return_and_refund type, require shipping info
      if (data.return_type === ReturnType.RETURN_AND_REFUND) {
        if (!data.return_shipping_provider_id || !data.return_tracking_number) {
          throw new Error(
            "Shipping provider and tracking number are required for return and refund"
          );
        }
      }

      // Create return request
      const returnRequest = returnRepo.create({
        order_id: data.order_id,
        customer_id: data.customer_id,
        return_type: data.return_type,
        status: ReturnStatus.PENDING,
        reason: data.reason,
        description: data.description,
        evidence_images: data.evidence_images,
        refund_amount: data.refund_amount,
        return_shipping_provider_id: data.return_shipping_provider_id,
        return_tracking_number: data.return_tracking_number,
        metadata: data.metadata,
      });

      const savedReturn = await returnRepo.save(returnRequest);

      // Create return items
      const returnItems = data.items.map((item) =>
        returnItemRepo.create({
          return_id: savedReturn.id,
          item_id: item.item_id,
          variant_id: item.variant_id,
          quantity: item.quantity,
          title: item.title,
          unit_price: item.unit_price,
          total: item.unit_price * item.quantity,
        })
      );

      await returnItemRepo.save(returnItems);

      // Reload with relations
      const completeReturn = await returnRepo.findOne({
        where: { id: savedReturn.id },
        relations: ["items", "order", "return_shipping_provider"],
      });

      // Emit return.requested event for admin notification
      await this.eventBusService.emit("return.requested", {
        id: completeReturn!.id,
      });

      return completeReturn!;
    });
  }

  /**
   * Get return by ID
   */
  async getReturn(returnId: string): Promise<Return> {
    const returnRepo = this.manager_.getRepository(Return);

    const returnRequest = await returnRepo.findOne({
      where: { id: returnId },
      relations: ["items", "order", "return_shipping_provider"],
    });

    if (!returnRequest) {
      throw new Error("Return request not found");
    }

    return returnRequest;
  }

  /**
   * List returns with filters
   */
  async listReturns(
    filters: ReturnFilters = {},
    options: { limit?: number; offset?: number } = {}
  ): Promise<ReturnListResult> {
    const returnRepo = this.manager_.getRepository(Return);

    const queryBuilder = returnRepo
      .createQueryBuilder("return")
      .leftJoinAndSelect("return.items", "items")
      .leftJoinAndSelect("return.order", "order")
      .leftJoinAndSelect("return.return_shipping_provider", "provider");

    // Apply filters
    if (filters.order_id) {
      queryBuilder.andWhere("return.order_id = :orderId", {
        orderId: filters.order_id,
      });
    }

    if (filters.customer_id) {
      queryBuilder.andWhere("return.customer_id = :customerId", {
        customerId: filters.customer_id,
      });
    }

    if (filters.status) {
      queryBuilder.andWhere("return.status = :status", {
        status: filters.status,
      });
    }

    if (filters.return_type) {
      queryBuilder.andWhere("return.return_type = :returnType", {
        returnType: filters.return_type,
      });
    }

    // Apply pagination
    const limit = options.limit || 20;
    const offset = options.offset || 0;

    queryBuilder
      .take(limit)
      .skip(offset)
      .orderBy("return.created_at", "DESC");

    const [returns, count] = await queryBuilder.getManyAndCount();

    return { returns, count };
  }

  /**
   * Approve return request
   * 需求: 10.3
   */
  async approveReturn(
    returnId: string,
    data: ApproveReturnDto
  ): Promise<Return> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const returnRepo = manager.getRepository(Return);

      const returnRequest = await returnRepo.findOne({
        where: { id: returnId },
        relations: ["items", "order", "order.customer"],
      });

      if (!returnRequest) {
        throw new Error("Return request not found");
      }

      if (returnRequest.status !== ReturnStatus.PENDING) {
        throw new Error(
          `Cannot approve return with status: ${returnRequest.status}`
        );
      }

      // Update return status
      returnRequest.status = ReturnStatus.APPROVED;
      returnRequest.admin_note = data.admin_note;
      returnRequest.approved_by = data.approved_by;
      returnRequest.approved_at = new Date();

      const updatedReturn = await returnRepo.save(returnRequest);

      // Send return approved notification (Requirement 13.3)
      if (returnRequest.order && returnRequest.order.customer) {
        const openid = this.wechatSubscriptionService.getOpenidFromCustomer(returnRequest.order.customer);
        if (openid) {
          try {
            await this.wechatSubscriptionService.sendReturnApprovedNotification(
              updatedReturn,
              openid
            );
          } catch (error: unknown) {
            console.error(`Failed to send return approved notification for return ${returnId}:`, error);
            // Don't fail the approval if notification fails
          }
        }
      }

      return updatedReturn;
    });
  }

  /**
   * Reject return request
   * 需求: 10.3
   */
  async rejectReturn(
    returnId: string,
    data: RejectReturnDto
  ): Promise<Return> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const returnRepo = manager.getRepository(Return);

      const returnRequest = await returnRepo.findOne({
        where: { id: returnId },
        relations: ["order", "order.customer"],
      });

      if (!returnRequest) {
        throw new Error("Return request not found");
      }

      if (returnRequest.status !== ReturnStatus.PENDING) {
        throw new Error(
          `Cannot reject return with status: ${returnRequest.status}`
        );
      }

      if (!data.admin_note) {
        throw new Error("Rejection reason is required");
      }

      // Update return status
      returnRequest.status = ReturnStatus.REJECTED;
      returnRequest.admin_note = data.admin_note;
      returnRequest.rejected_at = new Date();

      const updatedReturn = await returnRepo.save(returnRequest);

      // Send return rejected notification (Requirement 13.3)
      if (returnRequest.order && returnRequest.order.customer) {
        const openid = this.wechatSubscriptionService.getOpenidFromCustomer(returnRequest.order.customer);
        if (openid) {
          try {
            await this.wechatSubscriptionService.sendReturnRejectedNotification(
              updatedReturn,
              data.admin_note,
              openid
            );
          } catch (error: unknown) {
            console.error(`Failed to send return rejected notification for return ${returnId}:`, error);
            // Don't fail the rejection if notification fails
          }
        }
      }

      return updatedReturn;
    });
  }

  /**
   * Confirm goods received (admin confirms receipt of returned goods)
   * 需求: 10.5
   */
  async confirmReceipt(
    returnId: string,
    data: ConfirmReceiptDto
  ): Promise<Return> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const returnRepo = manager.getRepository(Return);

      const returnRequest = await returnRepo.findOne({
        where: { id: returnId },
        relations: ["items", "order"],
      });

      if (!returnRequest) {
        throw new Error("Return request not found");
      }

      if (returnRequest.status !== ReturnStatus.APPROVED) {
        throw new Error(
          `Cannot confirm receipt for return with status: ${returnRequest.status}`
        );
      }

      if (returnRequest.return_type === ReturnType.REFUND_ONLY) {
        throw new Error(
          "Cannot confirm receipt for refund-only return type"
        );
      }

      // Update return status
      returnRequest.status = ReturnStatus.GOODS_RETURNED;
      returnRequest.goods_returned_at = new Date();
      if (data.note) {
        returnRequest.admin_note = data.note;
      }

      const updatedReturn = await returnRepo.save(returnRequest);

      // Trigger refund process
      await this.processRefund(returnId, manager);

      return updatedReturn;
    });
  }

  /**
   * Process refund
   * 需求: 10.5, 10.6
   */
  async processRefund(
    returnId: string,
    manager?: EntityManager
  ): Promise<Return> {
    const executeRefund = async (mgr: EntityManager) => {
      const returnRepo = mgr.getRepository(Return);
      const orderRepo = mgr.getRepository(Order);

      const returnRequest = await returnRepo.findOne({
        where: { id: returnId },
        relations: ["items", "order"],
      });

      if (!returnRequest) {
        throw new Error("Return request not found");
      }

      // Validate status
      const validStatuses = [ReturnStatus.APPROVED, ReturnStatus.GOODS_RETURNED];
      if (!validStatuses.includes(returnRequest.status)) {
        throw new Error(
          `Cannot process refund for return with status: ${returnRequest.status}`
        );
      }

      // For refund_only, can refund immediately after approval
      // For return_and_refund, must wait for goods_returned status
      if (
        returnRequest.return_type === ReturnType.RETURN_AND_REFUND &&
        returnRequest.status !== ReturnStatus.GOODS_RETURNED
      ) {
        throw new Error(
          "Cannot process refund until goods are returned"
        );
      }

      // TODO: Call payment gateway to process refund
      // This would integrate with WeChat payment refund API
      const refundTransactionId = `refund_${Date.now()}_${Math.random()
        .toString(36)
        .substring(7)}`;

      // Update return status
      returnRequest.status = ReturnStatus.REFUNDED;
      returnRequest.refunded_at = new Date();
      returnRequest.refund_transaction_id = refundTransactionId;

      await returnRepo.save(returnRequest);

      // Restore inventory (需求 10.6)
      if (!returnRequest.inventory_restored) {
        await this.restoreInventory(returnRequest, mgr);
      }

      // Return coupon (需求 10.6)
      if (!returnRequest.coupon_returned) {
        await this.returnCoupon(returnRequest, mgr);
      }

      // Update order status
      const order = returnRequest.order;
      order.custom_status = OrderStatus.CANCELLED;
      await orderRepo.save(order);

      // Mark as completed
      returnRequest.status = ReturnStatus.COMPLETED;
      returnRequest.completed_at = new Date();

      return await returnRepo.save(returnRequest);
    };

    if (manager) {
      return await executeRefund(manager);
    } else {
      return await this.atomicPhase_(executeRefund);
    }
  }

  /**
   * Restore inventory for returned items
   * 需求: 10.6
   */
  private async restoreInventory(
    returnRequest: Return,
    manager: EntityManager
  ): Promise<void> {
    const returnRepo = manager.getRepository(Return);

    // Prepare items for inventory restoration
    const inventoryItems = returnRequest.items.map(item => ({
      variantId: item.variant_id,
      quantity: item.quantity,
    }));

    await this.inventoryService
      .withTransaction(manager)
      .restoreInventory(inventoryItems, returnRequest.order_id);

    returnRequest.inventory_restored = true;
    await returnRepo.save(returnRequest);
  }

  /**
   * Return coupon according to rules
   * 需求: 10.6
   */
  private async returnCoupon(
    returnRequest: Return,
    manager: EntityManager
  ): Promise<void> {
    const returnRepo = manager.getRepository(Return);

    // TODO: Implement coupon return logic
    // This would check if order used coupons and return them according to business rules
    // For now, just mark as returned
    returnRequest.coupon_returned = true;
    await returnRepo.save(returnRequest);
  }

  /**
   * Cancel return request (user cancels pending request)
   * 需求: 10.7
   */
  async cancelReturn(returnId: string, customerId: string): Promise<Return> {
    return await this.atomicPhase_(async (manager: EntityManager) => {
      const returnRepo = manager.getRepository(Return);

      const returnRequest = await returnRepo.findOne({
        where: { id: returnId },
      });

      if (!returnRequest) {
        throw new Error("Return request not found");
      }

      // Verify ownership
      if (returnRequest.customer_id !== customerId) {
        throw new Error("You do not have permission to cancel this return");
      }

      // Can only cancel pending returns
      if (returnRequest.status !== ReturnStatus.PENDING) {
        throw new Error(
          `Cannot cancel return with status: ${returnRequest.status}. Only pending returns can be cancelled.`
        );
      }

      returnRequest.status = ReturnStatus.CANCELLED;
      returnRequest.cancelled_at = new Date();

      return await returnRepo.save(returnRequest);
    });
  }

  /**
   * Get returns by order ID
   */
  async getReturnsByOrder(orderId: string): Promise<Return[]> {
    const result = await this.listReturns({ order_id: orderId });
    return result.returns;
  }

  /**
   * Get returns by customer ID
   */
  async getReturnsByCustomer(customerId: string): Promise<Return[]> {
    const result = await this.listReturns({ customer_id: customerId });
    return result.returns;
  }
}

export default ReturnService;
