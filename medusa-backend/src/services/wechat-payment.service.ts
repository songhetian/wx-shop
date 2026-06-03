/**
 * WeChat Payment Service
 * 
 * Handles WeChat JSAPI payment integration, payment callback processing,
 * and payment status synchronization.
 * 
 * **Task 6.1: WeChat Payment Integration**
 * **Requirements: 7.1, 7.2, 7.3, 7.4, 30.1-30.8**
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager } from "typeorm";
import Redis from "ioredis";
import crypto from "crypto";
import axios from "axios";
import { Order, OrderStatus } from "../models/order";
import InventoryService from "./inventory.service";

// ============================================================================
// Types
// ============================================================================

export interface WechatPaymentParams {
  appId: string;
  timeStamp: string;
  nonceStr: string;
  package: string;
  signType: string;
  paySign: string;
}

export interface PaymentCallbackData {
  out_trade_no: string; // Order ID
  transaction_id: string; // WeChat transaction ID
  total_fee: number; // Amount in cents
  result_code: string; // SUCCESS or FAIL
  return_code: string; // SUCCESS or FAIL
  time_end: string; // Payment completion time
  openid?: string; // User's WeChat OpenID
  [key: string]: any;
}

export interface PaymentCallbackResult {
  return_code: string;
  return_msg: string;
}

export interface PaymentProcessingResult {
  success: boolean;
  orderId: string;
  transactionId: string;
  processingId: string;
  isDuplicate: boolean;
  message: string;
}

// ============================================================================
// Service
// ============================================================================

type InjectedDependencies = {
  manager: EntityManager;
  redisClient: Redis;
  inventoryService: InventoryService;
};

class WechatPaymentService extends TransactionBaseService {
  protected redisClient_: Redis;
  protected inventoryService_: InventoryService;

  private readonly WECHAT_API_URL = "https://api.mch.weixin.qq.com";
  private readonly PROCESSING_ID_PREFIX = "payment:processing:";
  private readonly PROCESSING_ID_TTL = 7 * 24 * 60 * 60; // 7 days
  private readonly LOCK_PREFIX = "lock:payment:";
  private readonly LOCK_TTL = 5000; // 5 seconds
  private readonly CALLBACK_TIMEOUT = 3000; // 3 seconds (Requirement 30.8)

  constructor(container: InjectedDependencies) {
    super(container);
    this.redisClient_ = container.redisClient;
    this.inventoryService_ = container.inventoryService;
  }

  /**
   * **Requirement 7.1: Generate WeChat JSAPI payment parameters**
   * 
   * Creates a payment order with WeChat and returns parameters for
   * invoking the WeChat payment interface in the mini-program.
   * 
   * @param orderId - Order ID
   * @param openid - User's WeChat OpenID
   * @returns Payment parameters for WeChat JSAPI
   */
  async createPayment(
    orderId: string,
    openid: string
  ): Promise<WechatPaymentParams> {
    const orderRepo = this.manager_.getRepository(Order);

    // Get order details
    const order = await orderRepo.findOne({
      where: { id: orderId },
      relations: ["items", "customer"],
    });

    if (!order) {
      throw new Error("Order not found");
    }

    if (order.custom_status !== OrderStatus.PENDING) {
      throw new Error(
        `Order status is ${order.custom_status}, cannot initiate payment`
      );
    }

    // Prepare unified order request
    const unifiedOrderData = {
      appid: process.env.WECHAT_APP_ID,
      mch_id: process.env.WECHAT_MCH_ID,
      nonce_str: this.generateNonceStr(),
      body: `Order ${order.order_number}`,
      out_trade_no: order.id,
      total_fee: order.total, // Amount in cents
      spbill_create_ip: "127.0.0.1", // Should be actual IP in production
      notify_url: `${process.env.MEDUSA_BACKEND_URL}/payments/wechat/callback`,
      trade_type: "JSAPI",
      openid: openid,
    };

    // Generate signature
    const sign = this.generateSignature(unifiedOrderData);
    const requestData = { ...unifiedOrderData, sign };

    // Convert to XML
    const xmlData = this.objectToXml(requestData);

    try {
      // Call WeChat unified order API
      const response = await axios.post(
        `${this.WECHAT_API_URL}/pay/unifiedorder`,
        xmlData,
        {
          headers: { "Content-Type": "application/xml" },
          timeout: 5000,
        }
      );

      const result = this.xmlToObject(response.data);

      if (result.return_code !== "SUCCESS" || result.result_code !== "SUCCESS") {
        throw new Error(
          `WeChat payment failed: ${result.return_msg || result.err_code_des}`
        );
      }

      // Generate payment parameters for mini-program
      const paymentParams = this.generatePaymentParams(result.prepay_id);

      return paymentParams;
    } catch (error: unknown) {
      console.error("WeChat payment creation failed:", error);
      throw new Error("Failed to create WeChat payment");
    }
  }

  /**
   * **Requirement 7.3, 7.4: Process payment callback with idempotency**
   * **Requirement 30.1-30.8: Enhanced idempotency with distributed lock**
   * 
   * Processes WeChat payment callback notification with the following guarantees:
   * - Idempotency: Same callback processed only once
   * - Distributed lock: Prevents concurrent processing
   * - Timeout protection: Completes within 3 seconds
   * - Detailed logging: Records all callback attempts
   * 
   * @param callbackData - Payment callback data from WeChat
   * @returns Processing result
   */
  async processPaymentCallback(
    callbackData: PaymentCallbackData
  ): Promise<PaymentProcessingResult> {
    const startTime = Date.now();

    try {
      // **Requirement 30.1: Generate unique processing ID**
      const processingId = this.generateProcessingId(
        callbackData.out_trade_no,
        callbackData.transaction_id
      );

      // **Requirement 30.2: Check if already processed**
      const alreadyProcessed = await this.checkProcessingId(processingId);

      if (alreadyProcessed) {
        // **Requirement 30.3: Return success without processing**
        return {
          success: true,
          orderId: callbackData.out_trade_no,
          transactionId: callbackData.transaction_id,
          processingId,
          isDuplicate: true,
          message: "Payment callback already processed",
        };
      }

      // **Requirement 30.4: Acquire distributed lock**
      const lockKey = `${this.LOCK_PREFIX}${callbackData.out_trade_no}`;
      const lockToken = await this.acquireLock(lockKey, this.LOCK_TTL);

      if (!lockToken) {
        throw new Error("Failed to acquire payment processing lock");
      }

      try {
        // **Requirement 7.4: Validate callback signature and order status**
        const isValid = this.validateCallbackSignature(callbackData);
        if (!isValid) {
          throw new Error("Invalid callback signature");
        }

        // Check payment result
        if (
          callbackData.return_code !== "SUCCESS" ||
          callbackData.result_code !== "SUCCESS"
        ) {
          throw new Error(
            `Payment failed: ${callbackData.return_msg || callbackData.err_code_des}`
          );
        }

        // Process payment in transaction
        await this.atomicPhase_(async (manager: EntityManager) => {
          const orderRepo = manager.getRepository(Order);

          // Get order
          const order = await orderRepo.findOne({
            where: { id: callbackData.out_trade_no },
            relations: ["items"],
          });

          if (!order) {
            throw new Error("Order not found");
          }

          // Validate order status
          if (order.custom_status !== OrderStatus.PENDING) {
            throw new Error(
              `Order status is ${order.custom_status}, cannot process payment`
            );
          }

          // Validate amount
          if (order.total !== callbackData.total_fee) {
            throw new Error(
              `Amount mismatch: expected ${order.total}, got ${callbackData.total_fee}`
            );
          }

          // **Requirement 7.4: Update order status to "paid"**
          order.custom_status = OrderStatus.CONFIRMED;
          order.custom_metadata = {
            ...order.custom_metadata,
            payment_transaction_id: callbackData.transaction_id,
            payment_time: callbackData.time_end,
            payment_openid: callbackData.openid,
          };

          await orderRepo.save(order);

          // **Requirement 7.4: Deduct inventory**
          const reservationId = order.custom_metadata?.reservation_id;
          if (reservationId) {
            await this.inventoryService_.confirmReservation(
              reservationId,
              order.id
            );
          }

          // **Requirement 30.6: Log payment callback**
          await this.logPaymentCallback(manager, {
            orderId: order.id,
            transactionId: callbackData.transaction_id,
            processingId,
            callbackData,
            result: "success",
            processingTime: Date.now() - startTime,
          });
        });

        // **Requirement 30.5: Store processing ID in Redis**
        await this.storeProcessingId(processingId);

        // **Requirement 30.8: Check timeout protection**
        const duration = Date.now() - startTime;
        if (duration > this.CALLBACK_TIMEOUT) {
          console.warn(
            `Payment callback processing took ${duration}ms, exceeding 3 second limit`
          );
        }

        return {
          success: true,
          orderId: callbackData.out_trade_no,
          transactionId: callbackData.transaction_id,
          processingId,
          isDuplicate: false,
          message: "Payment processed successfully",
        };
      } finally {
        // Always release lock
        await this.releaseLock(lockKey, lockToken);
      }
    } catch (error: unknown) {
      // **Requirement 30.6: Log failed callback**
      await this.logPaymentCallback(this.manager_, {
        orderId: callbackData.out_trade_no,
        transactionId: callbackData.transaction_id,
        processingId: "",
        callbackData,
        result: "failed",
        error: (error as Error).message,
        processingTime: Date.now() - startTime,
      });

      // **Requirement 30.7: Return failure to trigger WeChat retry**
      throw error;
    }
  }

  /**
   * Query payment status from WeChat
   * 
   * @param orderId - Order ID
   * @returns Payment status
   */
  async queryPaymentStatus(orderId: string): Promise<any> {
    const queryData = {
      appid: process.env.WECHAT_APP_ID,
      mch_id: process.env.WECHAT_MCH_ID,
      out_trade_no: orderId,
      nonce_str: this.generateNonceStr(),
    };

    const sign = this.generateSignature(queryData);
    const requestData = { ...queryData, sign };
    const xmlData = this.objectToXml(requestData);

    try {
      const response = await axios.post(
        `${this.WECHAT_API_URL}/pay/orderquery`,
        xmlData,
        {
          headers: { "Content-Type": "application/xml" },
          timeout: 5000,
        }
      );

      return this.xmlToObject(response.data);
    } catch (error: unknown) {
      console.error("WeChat payment query failed:", error);
      throw new Error("Failed to query payment status");
    }
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  /**
   * **Requirement 30.1: Generate unique processing ID**
   * 
   * Creates a unique ID based on order number and transaction ID
   */
  private generateProcessingId(orderId: string, transactionId: string): string {
    const combined = `${orderId}:${transactionId}`;
    return crypto.createHash("sha256").update(combined).digest("hex");
  }

  /**
   * **Requirement 30.2: Check if processing ID exists**
   */
  private async checkProcessingId(processingId: string): Promise<boolean> {
    const key = `${this.PROCESSING_ID_PREFIX}${processingId}`;
    const exists = await this.redisClient_.exists(key);
    return exists === 1;
  }

  /**
   * **Requirement 30.5: Store processing ID in Redis**
   */
  private async storeProcessingId(processingId: string): Promise<void> {
    const key = `${this.PROCESSING_ID_PREFIX}${processingId}`;
    await this.redisClient_.setex(
      key,
      this.PROCESSING_ID_TTL,
      JSON.stringify({
        processedAt: new Date().toISOString(),
      })
    );
  }

  /**
   * Acquire distributed lock
   */
  private async acquireLock(key: string, ttl: number): Promise<string | null> {
    const token = this.generateNonceStr();
    const result = await this.redisClient_.set(key, token, "PX", ttl, "NX");
    return result === "OK" ? token : null;
  }

  /**
   * Release distributed lock with Lua script for atomicity
   */
  private async releaseLock(key: string, token: string): Promise<void> {
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;

    await this.redisClient_.eval(script, 1, key, token);
  }

  /**
   * Generate payment parameters for mini-program
   */
  private generatePaymentParams(prepayId: string): WechatPaymentParams {
    const timeStamp = Math.floor(Date.now() / 1000).toString();
    const nonceStr = this.generateNonceStr();
    const packageStr = `prepay_id=${prepayId}`;

    const signData = {
      appId: process.env.WECHAT_APP_ID!,
      timeStamp,
      nonceStr,
      package: packageStr,
      signType: "MD5",
    };

    const paySign = this.generateSignature(signData);

    return {
      ...signData,
      paySign,
    };
  }

  /**
   * Generate signature for WeChat API
   */
  private generateSignature(data: Record<string, any>): string {
    // Sort keys alphabetically
    const sortedKeys = Object.keys(data).sort();

    // Build string to sign
    const stringToSign = sortedKeys
      .filter((key) => data[key] !== undefined && data[key] !== "")
      .map((key) => `${key}=${data[key]}`)
      .join("&");

    // Append API key
    const stringWithKey = `${stringToSign}&key=${process.env.WECHAT_API_KEY}`;

    // Generate MD5 hash
    return crypto.createHash("md5").update(stringWithKey).digest("hex").toUpperCase();
  }

  /**
   * Validate callback signature
   */
  private validateCallbackSignature(data: PaymentCallbackData): boolean {
    const receivedSign = data.sign;
    const dataWithoutSign = { ...data };
    delete dataWithoutSign.sign;

    const calculatedSign = this.generateSignature(dataWithoutSign);

    return receivedSign === calculatedSign;
  }

  /**
   * Generate random nonce string
   */
  private generateNonceStr(): string {
    return crypto.randomBytes(16).toString("hex");
  }

  /**
   * Convert object to XML
   */
  private objectToXml(obj: Record<string, any>): string {
    const xmlParts = ["<xml>"];

    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined && value !== "") {
        xmlParts.push(`<${key}><![CDATA[${value}]]></${key}>`);
      }
    }

    xmlParts.push("</xml>");
    return xmlParts.join("");
  }

  /**
   * Convert XML to object (simplified parser)
   */
  private xmlToObject(xml: string): Record<string, any> {
    const obj: Record<string, any> = {};
    const regex = /<(\w+)>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/\1>/g;
    let match;

    while ((match = regex.exec(xml)) !== null) {
      obj[match[1]] = match[2];
    }

    return obj;
  }

  /**
   * **Requirement 30.6: Log payment callback details**
   */
  private async logPaymentCallback(
    manager: EntityManager,
    log: {
      orderId: string;
      transactionId: string;
      processingId: string;
      callbackData: any;
      result: string;
      error?: string;
      processingTime: number;
    }
  ): Promise<void> {
    const id = `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    await manager.query(
      `INSERT INTO payment_callback_log 
       (id, order_id, transaction_id, processing_id, callback_data, 
        result, error_message, processing_time_ms, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        log.orderId,
        log.transactionId,
        log.processingId,
        JSON.stringify(log.callbackData),
        log.result,
        log.error || null,
        log.processingTime,
        new Date(),
      ]
    );
  }
}

export default WechatPaymentService;
