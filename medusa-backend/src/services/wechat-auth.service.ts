/**
 * WeChat Authentication Service
 * 
 * Handles WeChat mini-program OAuth authentication.
 * Integrates with WeChat API to verify authorization codes and retrieve user information.
 * 
 * **Validates: Requirements 2.1, 2.2**
 */

import axios from "axios";
import { Customer } from "@medusajs/medusa";

export interface WechatUserInfo {
  nickName: string;
  avatarUrl: string;
  gender?: number;
  country?: string;
  province?: string;
  city?: string;
  language?: string;
}

export interface WechatAuthResult {
  openid: string;
  session_key: string;
  unionid?: string;
  errcode?: number;
  errmsg?: string;
}

export class WechatAuthService {
  private readonly appId: string;
  private readonly appSecret: string;
  private readonly authUrl = "https://api.weixin.qq.com/sns/jscode2session";

  constructor() {
    this.appId = process.env.WECHAT_APP_ID || '';
    this.appSecret = process.env.WECHAT_APP_SECRET || '';

    if (!this.appId || !this.appSecret) {
      throw new Error("WeChat credentials are not configured");
    }
  }

  /**
   * Exchange WeChat authorization code for session information
   */
  async code2Session(code: string): Promise<WechatAuthResult> {
    try {
      const response = await axios.get(this.authUrl, {
        params: {
          appid: this.appId,
          secret: this.appSecret,
          js_code: code,
          grant_type: "authorization_code",
        },
        timeout: 5000,
      });

      const data = response.data as WechatAuthResult;

      if (data.errcode) {
        throw new Error(`WeChat API error: ${data.errmsg} (code: ${data.errcode})`);
      }

      if (!data.openid) {
        throw new Error("Invalid WeChat authorization code");
      }

      return data;
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        throw new Error(`Failed to connect to WeChat API: ${(error as Error).message}`);
      }
      throw error;
    }
  }

  /**
   * Validate WeChat user info structure
   */
  validateUserInfo(userInfo: WechatUserInfo): boolean {
    if (!userInfo || typeof userInfo !== "object") {
      return false;
    }

    if (!userInfo.nickName || typeof userInfo.nickName !== "string") {
      return false;
    }

    if (!userInfo.avatarUrl || typeof userInfo.avatarUrl !== "string") {
      return false;
    }

    return true;
  }

  /**
   * Create customer metadata from WeChat user info
   */
  createCustomerMetadata(
    wechatAuth: WechatAuthResult,
    userInfo: WechatUserInfo
  ): Record<string, any> {
    return {
      wechat_openid: wechatAuth.openid,
      wechat_unionid: wechatAuth.unionid,
      wechat_session_key: wechatAuth.session_key,
      nickname: userInfo.nickName,
      avatar_url: userInfo.avatarUrl,
      gender: userInfo.gender,
      country: userInfo.country,
      province: userInfo.province,
      city: userInfo.city,
      language: userInfo.language,
    };
  }
}

export default WechatAuthService;
