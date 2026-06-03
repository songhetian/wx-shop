/**
 * WeChat Subscription Message Service
 * 
 * Handles WeChat subscription message notifications for order status changes,
 * logistics updates, and after-sales review results.
 * 
 * **Validates: Requirements 13.1, 13.2, 13.3**
 */

import axios from "axios";
import { Order } from "../models/order";
import { Fulfillment } from "../models/fulfillment";
import { Return } from "../models/return";

export interface WechatAccessTokenResponse {
  access_token: string;
  expires_in: number;
  errcode?: number;
  errmsg?: string;
}

export interface SubscriptionMessageData {
  touser: string;
  template_id: string;
  page?: string;
  data: Record<string, { value: string }>;
  miniprogram_state?: "developer" | "trial" | "formal";
  lang?: "zh_CN" | "en_US";
}

export interface SendMessageResponse {
  errcode: number;
  errmsg: string;
  msgid?: number;
}

export enum MessageTemplate {
  ORDER_PAID = "ORDER_PAID",
  ORDER_SHIPPED = "ORDER_SHIPPED",
  ORDER_DELIVERED = "ORDER_DELIVERED",
  LOGISTICS_UPDATE = "LOGISTICS_UPDATE",
  RETURN_APPROVED = "RETURN_APPROVED",
  RETURN_REJECTED = "RETURN_REJECTED",
  COUPON_EXPIRING = "COUPON_EXPIRING",
}

export class WechatSubscriptionService {
  private readonly appId: string;
  private readonly appSecret: string;
  private readonly accessTokenUrl = "https://api.weixin.qq.com/cgi-bin/token";
  private readonly sendMessageUrl = "https://api.weixin.qq.com/cgi-bin/message/subscribe/send";
  
  // Template IDs should be configured in environment or database
  private readonly templateIds: Record<MessageTemplate, string> = {
    [MessageTemplate.ORDER_PAID]: process.env.WECHAT_TEMPLATE_ORDER_PAID || "",
    [MessageTemplate.ORDER_SHIPPED]: process.env.WECHAT_TEMPLATE_ORDER_SHIPPED || "",
    [MessageTemplate.ORDER_DELIVERED]: process.env.WECHAT_TEMPLATE_ORDER_DELIVERED || "",
    [MessageTemplate.LOGISTICS_UPDATE]: process.env.WECHAT_TEMPLATE_LOGISTICS_UPDATE || "",
    [MessageTemplate.RETURN_APPROVED]: process.env.WECHAT_TEMPLATE_RETURN_APPROVED || "",
    [MessageTemplate.RETURN_REJECTED]: process.env.WECHAT_TEMPLATE_RETURN_REJECTED || "",
    [MessageTemplate.COUPON_EXPIRING]: process.env.WECHAT_TEMPLATE_COUPON_EXPIRING || "",
  };

  private accessToken: string | null = null;
  private tokenExpiresAt: number = 0;

  constructor() {
    this.appId = process.env.WECHAT_APP_ID || '';
    this.appSecret = process.env.WECHAT_APP_SECRET || '';

    if (!this.appId || !this.appSecret) {
      throw new Error("WeChat credentials are not configured");
    }
  }

  /**
   * Get WeChat access token (with caching)
   */
  async getAccessToken(): Promise<string> {
    // Return cached token if still valid
    if (this.accessToken && Date.now() < this.tokenExpiresAt) {
      return this.accessToken;
    }

    try {
      const response = await axios.get<WechatAccessTokenResponse>(this.accessTokenUrl, {
        params: {
          grant_type: "client_credential",
          appid: this.appId,
          secret: this.appSecret,
        },
        timeout: 5000,
      });

      const data = response.data;

      if (data.errcode) {
        throw new Error(`Failed to get access token: ${data.errmsg} (code: ${data.errcode})`);
      }

      if (!data.access_token) {
        throw new Error("Invalid access token response");
      }

      // Cache token with 10 minutes buffer before expiration
      this.accessToken = data.access_token;
      this.tokenExpiresAt = Date.now() + (data.expires_in - 600) * 1000;

      return this.accessToken;
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        throw new Error(`Failed to connect to WeChat API: ${(error as Error).message}`);
      }
      throw error;
    }
  }

  /**
   * Send subscription message to user
   */
  async sendSubscriptionMessage(
    openid: string,
    template: MessageTemplate,
    data: Record<string, string>,
    page?: string
  ): Promise<SendMessageResponse> {
    const templateId = this.templateIds[template];
    
    if (!templateId) {
      throw new Error(`Template ID not configured for ${template}`);
    }

    const accessToken = await this.getAccessToken();

    // Format data according to WeChat API requirements
    const formattedData: Record<string, { value: string }> = {};
    for (const [key, value] of Object.entries(data)) {
      formattedData[key] = { value };
    }

    const messageData: SubscriptionMessageData = {
      touser: openid,
      template_id: templateId,
      data: formattedData,
      miniprogram_state: process.env.NODE_ENV === "production" ? "formal" : "developer",
      lang: "zh_CN",
    };

    if (page) {
      messageData.page = page;
    }

    try {
      const response = await axios.post<SendMessageResponse>(
        this.sendMessageUrl,
        messageData,
        {
          params: { access_token: accessToken },
          timeout: 5000,
        }
      );

      const result = response.data;

      if (result.errcode !== 0) {
        throw new Error(`Failed to send message: ${result.errmsg} (code: ${result.errcode})`);
      }

      return result;
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        throw new Error(`Failed to send subscription message: ${(error as Error).message}`);
      }
      throw error;
    }
  }

  /**
   * Send order paid notification
   * Requirement 13.1: Order status change notification
   */
  async sendOrderPaidNotification(order: Order, openid: string): Promise<void> {
    const data = {
      character_string1: order.display_id.toString(),
      amount2: `¥${(order.total / 100).toFixed(2)}`,
      date3: new Date(order.created_at).toLocaleString("zh-CN"),
      thing4: "订单支付成功，我们将尽快为您发货",
    };

    await this.sendSubscriptionMessage(
      openid,
      MessageTemplate.ORDER_PAID,
      data,
      `/pages/order/detail?id=${order.id}`
    );
  }

  /**
   * Send order shipped notification
   * Requirement 13.1: Order status change notification
   */
  async sendOrderShippedNotification(
    order: Order,
    fulfillment: Fulfillment,
    openid: string
  ): Promise<void> {
    const providerName = fulfillment.shipping_provider?.name || "快递";
    
    const data = {
      character_string1: order.display_id.toString(),
      thing2: providerName,
      character_string3: fulfillment.tracking_number || "",
      thing4: "您的订单已发货，请注意查收",
    };

    await this.sendSubscriptionMessage(
      openid,
      MessageTemplate.ORDER_SHIPPED,
      data,
      `/pages/order/logistics?id=${order.id}`
    );
  }

  /**
   * Send order delivered notification
   * Requirement 13.1: Order status change notification
   */
  async sendOrderDeliveredNotification(order: Order, openid: string): Promise<void> {
    const data = {
      character_string1: order.display_id.toString(),
      date2: new Date().toLocaleString("zh-CN"),
      thing3: "您的订单已签收，感谢您的购买",
    };

    await this.sendSubscriptionMessage(
      openid,
      MessageTemplate.ORDER_DELIVERED,
      data,
      `/pages/order/detail?id=${order.id}`
    );
  }

  /**
   * Send logistics update notification
   * Requirement 13.2: Logistics status update notification
   */
  async sendLogisticsUpdateNotification(
    order: Order,
    fulfillment: Fulfillment,
    statusText: string,
    openid: string
  ): Promise<void> {
    const providerName = fulfillment.shipping_provider?.name || "快递";
    
    const data = {
      character_string1: fulfillment.tracking_number || "",
      thing2: statusText,
      date3: new Date().toLocaleString("zh-CN"),
      thing4: providerName,
    };

    await this.sendSubscriptionMessage(
      openid,
      MessageTemplate.LOGISTICS_UPDATE,
      data,
      `/pages/order/logistics?id=${order.id}`
    );
  }

  /**
   * Send return approved notification
   * Requirement 13.3: After-sales review result notification
   */
  async sendReturnApprovedNotification(
    returnRequest: Return,
    openid: string
  ): Promise<void> {
    const data = {
      character_string1: returnRequest.id,
      phrase2: "审核通过",
      amount3: `¥${(returnRequest.refund_amount / 100).toFixed(2)}`,
      thing4: "您的退款申请已通过，退款将在3-5个工作日内到账",
    };

    await this.sendSubscriptionMessage(
      openid,
      MessageTemplate.RETURN_APPROVED,
      data,
      `/pages/return/detail?id=${returnRequest.id}`
    );
  }

  /**
   * Send return rejected notification
   * Requirement 13.3: After-sales review result notification
   */
  async sendReturnRejectedNotification(
    returnRequest: Return,
    reason: string,
    openid: string
  ): Promise<void> {
    const data = {
      character_string1: returnRequest.id,
      phrase2: "审核拒绝",
      thing3: reason.substring(0, 20), // WeChat limits text length
      thing4: "如有疑问，请联系客服",
    };

    await this.sendSubscriptionMessage(
      openid,
      MessageTemplate.RETURN_REJECTED,
      data,
      `/pages/return/detail?id=${returnRequest.id}`
    );
  }

  /**
   * Send coupon expiring notification
   * Requirement 13.4: Coupon expiry reminder (3 days before expiration)
   */
  async sendCouponExpiringNotification(
    coupon: any,
    customerCoupon: any,
    openid: string
  ): Promise<void> {
    const expiryDate = new Date(coupon.valid_until);
    const daysLeft = Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    
    const data = {
      thing1: coupon.title.substring(0, 20),
      amount2: coupon.type === "fixed" ? `¥${(coupon.value / 100).toFixed(2)}` : `${coupon.value}%`,
      date3: expiryDate.toLocaleDateString("zh-CN"),
      thing4: `您的优惠券还有${daysLeft}天过期，请尽快使用`,
    };

    await this.sendSubscriptionMessage(
      openid,
      MessageTemplate.COUPON_EXPIRING,
      data,
      `/pages/coupon/list`
    );
  }

  /**
   * Get user's openid from customer metadata
   */
  getOpenidFromCustomer(customer: any): string | null {
    if (!customer || !customer.metadata) {
      return null;
    }

    return customer.metadata.wechat_openid || null;
  }
}

export default WechatSubscriptionService;
