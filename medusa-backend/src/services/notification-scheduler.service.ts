/**
 * Notification Scheduler Service
 * 
 * Handles scheduled notifications:
 * - Coupon expiry reminders (3 days before expiration)
 * - Admin notifications for new orders
 * - Admin notifications for new after-sales requests
 * 
 * **Validates: Requirements 13.4, 13.5, 13.6**
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager } from "typeorm";
import { WechatSubscriptionService } from "./wechat-subscription.service";
import { CustomerCoupon, CustomerCouponStatus } from "../models/customer-coupon";
import { Coupon } from "../models/coupon";

type InjectedDependencies = {
  manager: EntityManager;
  wechatSubscriptionService: WechatSubscriptionService;
  customerService: any;
  eventBusService: any;
};

export interface AdminNotification {
  id: string;
  type: "new_order" | "new_return";
  title: string;
  message: string;
  data: any;
  created_at: Date;
  read: boolean;
}

export class NotificationSchedulerService extends TransactionBaseService {
  private readonly wechatSubscriptionService_: WechatSubscriptionService;
  private readonly customerService_: any;
  private readonly eventBusService_: any;
  
  // In-memory storage for admin notifications (in production, use Redis or database)
  private adminNotifications: AdminNotification[] = [];

  constructor(container: InjectedDependencies) {
    super(container);
    this.wechatSubscriptionService_ = container.wechatSubscriptionService;
    this.customerService_ = container.customerService;
    this.eventBusService_ = container.eventBusService;
  }

  /**
   * Check and send coupon expiry reminders
   * Requirement 13.4: Send reminder 3 days before coupon expiration
   * 
   * This method should be called by a cron job daily
   */
  async sendCouponExpiryReminders(): Promise<void> {
    const manager = this.activeManager_;

    try {
      // Calculate date range: 3 days from now (with 1 day buffer)
      const threeDaysFromNow = new Date();
      threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
      threeDaysFromNow.setHours(0, 0, 0, 0);

      const fourDaysFromNow = new Date(threeDaysFromNow);
      fourDaysFromNow.setDate(fourDaysFromNow.getDate() + 1);

      // Find customer coupons that are:
      // 1. Available (not used or expired)
      // 2. Expiring in 3 days
      const expiringCoupons = await manager
        .createQueryBuilder(CustomerCoupon, "cc")
        .leftJoinAndSelect("cc.coupon", "coupon")
        .leftJoinAndSelect("cc.customer", "customer")
        .where("cc.status = :status", { status: CustomerCouponStatus.AVAILABLE })
        .andWhere("coupon.valid_until >= :startDate", { startDate: threeDaysFromNow })
        .andWhere("coupon.valid_until < :endDate", { endDate: fourDaysFromNow })
        .andWhere("coupon.is_active = :isActive", { isActive: true })
        .getMany();

      console.log(`Found ${expiringCoupons.length} coupons expiring in 3 days`);

      // Send notifications
      let successCount = 0;
      let failureCount = 0;

      for (const customerCoupon of expiringCoupons) {
        try {
          const openid = this.wechatSubscriptionService_.getOpenidFromCustomer(
            customerCoupon.customer
          );

          if (!openid) {
            console.warn(
              `No WeChat openid found for customer ${customerCoupon.customer_id}, skipping coupon expiry notification`
            );
            failureCount++;
            continue;
          }

          await this.wechatSubscriptionService_.sendCouponExpiringNotification(
            customerCoupon.coupon,
            customerCoupon,
            openid
          );

          successCount++;
          console.log(
            `Sent coupon expiry reminder to customer ${customerCoupon.customer_id} for coupon ${customerCoupon.coupon.code}`
          );
        } catch (error: unknown) {
          failureCount++;
          console.error(
            `Failed to send coupon expiry notification for customer ${customerCoupon.customer_id}:`,
            error
          );
        }
      }

      console.log(
        `Coupon expiry reminders completed: ${successCount} sent, ${failureCount} failed`
      );
    } catch (error: unknown) {
      console.error("Failed to process coupon expiry reminders:", error);
      throw error;
    }
  }

  /**
   * Create admin notification for new order
   * Requirement 13.5: Notify admin when new order is created
   */
  async createNewOrderNotification(order: any): Promise<void> {
    const notification: AdminNotification = {
      id: `order_${order.id}_${Date.now()}`,
      type: "new_order",
      title: "新订单提醒",
      message: `订单号 ${order.display_id} 已创建，金额 ¥${(order.total / 100).toFixed(2)}`,
      data: {
        order_id: order.id,
        display_id: order.display_id,
        total: order.total,
        customer_id: order.customer_id,
      },
      created_at: new Date(),
      read: false,
    };

    this.adminNotifications.unshift(notification);

    // Keep only last 100 notifications
    if (this.adminNotifications.length > 100) {
      this.adminNotifications = this.adminNotifications.slice(0, 100);
    }

    // Emit event for real-time notification (can be used with WebSocket)
    this.eventBusService_.emit("admin.notification.new_order", notification);

    console.log(`Created admin notification for new order ${order.display_id}`);
  }

  /**
   * Create admin notification for new after-sales request
   * Requirement 13.6: Notify admin when new after-sales request is created
   */
  async createNewReturnNotification(returnRequest: any): Promise<void> {
    const notification: AdminNotification = {
      id: `return_${returnRequest.id}_${Date.now()}`,
      type: "new_return",
      title: "新售后申请",
      message: `售后申请 ${returnRequest.id} 已提交，类型：${
        returnRequest.refund_only ? "仅退款" : "退货退款"
      }，金额 ¥${(returnRequest.refund_amount / 100).toFixed(2)}`,
      data: {
        return_id: returnRequest.id,
        order_id: returnRequest.order_id,
        refund_amount: returnRequest.refund_amount,
        refund_only: returnRequest.refund_only,
      },
      created_at: new Date(),
      read: false,
    };

    this.adminNotifications.unshift(notification);

    // Keep only last 100 notifications
    if (this.adminNotifications.length > 100) {
      this.adminNotifications = this.adminNotifications.slice(0, 100);
    }

    // Emit event for real-time notification (can be used with WebSocket)
    this.eventBusService_.emit("admin.notification.new_return", notification);

    console.log(`Created admin notification for new return request ${returnRequest.id}`);
  }

  /**
   * Get all admin notifications
   */
  async getAdminNotifications(options?: {
    limit?: number;
    offset?: number;
    unreadOnly?: boolean;
  }): Promise<{ notifications: AdminNotification[]; total: number }> {
    let notifications = this.adminNotifications;

    // Filter unread only
    if (options?.unreadOnly) {
      notifications = notifications.filter((n) => !n.read);
    }

    const total = notifications.length;

    // Apply pagination
    const offset = options?.offset || 0;
    const limit = options?.limit || 20;
    notifications = notifications.slice(offset, offset + limit);

    return {
      notifications,
      total,
    };
  }

  /**
   * Mark notification as read
   */
  async markNotificationAsRead(notificationId: string): Promise<void> {
    const notification = this.adminNotifications.find((n) => n.id === notificationId);

    if (notification) {
      notification.read = true;
      console.log(`Marked notification ${notificationId} as read`);
    }
  }

  /**
   * Mark all notifications as read
   */
  async markAllNotificationsAsRead(): Promise<void> {
    this.adminNotifications.forEach((n) => {
      n.read = true;
    });

    console.log("Marked all notifications as read");
  }

  /**
   * Get unread notification count
   */
  async getUnreadCount(): Promise<number> {
    return this.adminNotifications.filter((n) => !n.read).length;
  }

  /**
   * Clear old notifications (older than 30 days)
   */
  async clearOldNotifications(): Promise<void> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const beforeCount = this.adminNotifications.length;
    this.adminNotifications = this.adminNotifications.filter(
      (n) => n.created_at > thirtyDaysAgo
    );
    const afterCount = this.adminNotifications.length;

    console.log(`Cleared ${beforeCount - afterCount} old notifications`);
  }
}

export default NotificationSchedulerService;
