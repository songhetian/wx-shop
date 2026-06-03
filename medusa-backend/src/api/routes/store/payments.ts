/**
 * Payment Routes
 * 
 * Handles payment-related API endpoints including WeChat payment callback.
 * 
 * **Task 6.1: WeChat Payment Integration**
 * **Requirements: 7.1, 7.2, 7.3, 7.4**
 */

import { Router } from "express";
import { Request, Response } from "express";
import WechatPaymentService from "../../../services/wechat-payment.service";

const router = Router();

/**
 * POST /store/payments/create
 * 
 * Create a WeChat payment for an order
 * 
 * **Requirement 7.1: Generate WeChat JSAPI payment parameters**
 */
router.post("/create", async (req: Request, res: Response) => {
  try {
    const { orderId, openid } = req.body;

    if (!orderId || !openid) {
      return res.status(400).json({
        error: {
          code: "INVALID_REQUEST",
          message: "orderId and openid are required",
        },
      });
    }

    const wechatPaymentService: WechatPaymentService = req.scope.resolve(
      "wechatPaymentService"
    );

    const paymentParams = await wechatPaymentService.createPayment(
      orderId,
      openid
    );

    return res.status(200).json({
      data: {
        payment: paymentParams,
      },
    });
  } catch (error: unknown) {
    console.error("Payment creation error:", error);
    return res.status(500).json({
      error: {
        code: "PAYMENT_CREATION_FAILED",
        message: (error as Error).message || "Failed to create payment",
      },
    });
  }
});

/**
 * POST /store/payments/wechat/callback
 * 
 * Handle WeChat payment callback notification
 * 
 * **Requirement 7.3, 7.4: Process payment callback with validation**
 * **Requirement 30.1-30.8: Enhanced idempotency and logging**
 */
router.post("/wechat/callback", async (req: Request, res: Response) => {
  try {
    const wechatPaymentService: WechatPaymentService = req.scope.resolve(
      "wechatPaymentService"
    );

    // Parse XML callback data (WeChat sends XML format)
    const callbackData = parseWechatXml(req.body);

    // Process payment callback
    const result = await wechatPaymentService.processPaymentCallback(
      callbackData
    );

    // Return success response to WeChat
    const successXml = `
      <xml>
        <return_code><![CDATA[SUCCESS]]></return_code>
        <return_msg><![CDATA[OK]]></return_msg>
      </xml>
    `;

    res.set("Content-Type", "application/xml");
    return res.status(200).send(successXml);
  } catch (error: unknown) {
    console.error("Payment callback error:", error);

    // **Requirement 30.7: Return failure to trigger WeChat retry**
    const failureXml = `
      <xml>
        <return_code><![CDATA[FAIL]]></return_code>
        <return_msg><![CDATA[${(error as Error).message || "Processing failed"}]]></return_msg>
      </xml>
    `;

    res.set("Content-Type", "application/xml");
    return res.status(200).send(failureXml);
  }
});

/**
 * GET /store/payments/:orderId/status
 * 
 * Query payment status for an order
 */
router.get("/:orderId/status", async (req: Request, res: Response) => {
  try {
    const { orderId } = req.params;

    const wechatPaymentService: WechatPaymentService = req.scope.resolve(
      "wechatPaymentService"
    );

    const status = await wechatPaymentService.queryPaymentStatus(orderId);

    return res.status(200).json({
      data: {
        status,
      },
    });
  } catch (error: unknown) {
    console.error("Payment status query error:", error);
    return res.status(500).json({
      error: {
        code: "PAYMENT_QUERY_FAILED",
        message: (error as Error).message || "Failed to query payment status",
      },
    });
  }
});

/**
 * Helper function to parse WeChat XML callback
 */
function parseWechatXml(xml: string): any {
  const obj: Record<string, any> = {};
  const regex = /<(\w+)>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/\1>/g;
  let match;

  while ((match = regex.exec(xml)) !== null) {
    obj[match[1]] = match[2];
  }

  return obj;
}

export default router;
