/**
 * WeChat Authentication Service Unit Tests
 * 
 * Tests WeChat OAuth integration and user info validation.
 * 
 * **Validates: Requirements 2.1, 2.2**
 */

import { WechatAuthService, WechatUserInfo } from "./wechat-auth.service";

describe("WechatAuthService", () => {
  let wechatAuthService: WechatAuthService;

  beforeAll(() => {
    // Set WeChat credentials for testing
    process.env.WECHAT_APP_ID = "test_app_id";
    process.env.WECHAT_APP_SECRET = "test_app_secret";
  });

  beforeEach(() => {
    wechatAuthService = new WechatAuthService();
  });

  describe("validateUserInfo", () => {
    it("should validate correct user info", () => {
      const userInfo: WechatUserInfo = {
        nickName: "测试用户",
        avatarUrl: "https://example.com/avatar.jpg",
        gender: 1,
        country: "中国",
        province: "北京",
        city: "北京市",
        language: "zh_CN",
      };

      const result = wechatAuthService.validateUserInfo(userInfo);

      expect(result).toBe(true);
    });

    it("should validate minimal user info", () => {
      const userInfo: WechatUserInfo = {
        nickName: "测试用户",
        avatarUrl: "https://example.com/avatar.jpg",
      };

      const result = wechatAuthService.validateUserInfo(userInfo);

      expect(result).toBe(true);
    });

    it("should reject user info without nickName", () => {
      const userInfo = {
        avatarUrl: "https://example.com/avatar.jpg",
      } as WechatUserInfo;

      const result = wechatAuthService.validateUserInfo(userInfo);

      expect(result).toBe(false);
    });

    it("should reject user info without avatarUrl", () => {
      const userInfo = {
        nickName: "测试用户",
      } as WechatUserInfo;

      const result = wechatAuthService.validateUserInfo(userInfo);

      expect(result).toBe(false);
    });

    it("should reject null user info", () => {
      const result = wechatAuthService.validateUserInfo(null as any);

      expect(result).toBe(false);
    });

    it("should reject undefined user info", () => {
      const result = wechatAuthService.validateUserInfo(undefined as any);

      expect(result).toBe(false);
    });

    it("should reject user info with invalid nickName type", () => {
      const userInfo = {
        nickName: 123,
        avatarUrl: "https://example.com/avatar.jpg",
      } as any;

      const result = wechatAuthService.validateUserInfo(userInfo);

      expect(result).toBe(false);
    });

    it("should reject user info with invalid avatarUrl type", () => {
      const userInfo = {
        nickName: "测试用户",
        avatarUrl: 123,
      } as any;

      const result = wechatAuthService.validateUserInfo(userInfo);

      expect(result).toBe(false);
    });

    it("should reject empty nickName", () => {
      const userInfo: WechatUserInfo = {
        nickName: "",
        avatarUrl: "https://example.com/avatar.jpg",
      };

      const result = wechatAuthService.validateUserInfo(userInfo);

      expect(result).toBe(false);
    });

    it("should reject empty avatarUrl", () => {
      const userInfo: WechatUserInfo = {
        nickName: "测试用户",
        avatarUrl: "",
      };

      const result = wechatAuthService.validateUserInfo(userInfo);

      expect(result).toBe(false);
    });
  });

  describe("createCustomerMetadata", () => {
    it("should create complete metadata from auth result and user info", () => {
      const wechatAuth = {
        openid: "test_openid_123",
        session_key: "test_session_key",
        unionid: "test_unionid_456",
      };

      const userInfo: WechatUserInfo = {
        nickName: "测试用户",
        avatarUrl: "https://example.com/avatar.jpg",
        gender: 1,
        country: "中国",
        province: "北京",
        city: "北京市",
        language: "zh_CN",
      };

      const metadata = wechatAuthService.createCustomerMetadata(wechatAuth, userInfo);

      expect(metadata).toEqual({
        wechat_openid: "test_openid_123",
        wechat_unionid: "test_unionid_456",
        wechat_session_key: "test_session_key",
        nickname: "测试用户",
        avatar_url: "https://example.com/avatar.jpg",
        gender: 1,
        country: "中国",
        province: "北京",
        city: "北京市",
        language: "zh_CN",
      });
    });

    it("should create metadata without optional fields", () => {
      const wechatAuth = {
        openid: "test_openid_123",
        session_key: "test_session_key",
      };

      const userInfo: WechatUserInfo = {
        nickName: "测试用户",
        avatarUrl: "https://example.com/avatar.jpg",
      };

      const metadata = wechatAuthService.createCustomerMetadata(wechatAuth, userInfo);

      expect(metadata).toEqual({
        wechat_openid: "test_openid_123",
        wechat_unionid: undefined,
        wechat_session_key: "test_session_key",
        nickname: "测试用户",
        avatar_url: "https://example.com/avatar.jpg",
        gender: undefined,
        country: undefined,
        province: undefined,
        city: undefined,
        language: undefined,
      });
    });

    it("should preserve all user info fields in metadata", () => {
      const wechatAuth = {
        openid: "test_openid",
        session_key: "test_key",
      };

      const userInfo: WechatUserInfo = {
        nickName: "用户",
        avatarUrl: "https://example.com/avatar.jpg",
        gender: 2,
        country: "China",
        province: "Shanghai",
        city: "Shanghai",
        language: "en",
      };

      const metadata = wechatAuthService.createCustomerMetadata(wechatAuth, userInfo);

      expect(metadata.nickname).toBe(userInfo.nickName);
      expect(metadata.avatar_url).toBe(userInfo.avatarUrl);
      expect(metadata.gender).toBe(userInfo.gender);
      expect(metadata.country).toBe(userInfo.country);
      expect(metadata.province).toBe(userInfo.province);
      expect(metadata.city).toBe(userInfo.city);
      expect(metadata.language).toBe(userInfo.language);
    });
  });

  describe("constructor", () => {
    it("should throw error if WECHAT_APP_ID is not configured", () => {
      delete process.env.WECHAT_APP_ID;

      expect(() => {
        new WechatAuthService();
      }).toThrow("WeChat credentials are not configured");

      // Restore for other tests
      process.env.WECHAT_APP_ID = "test_app_id";
    });

    it("should throw error if WECHAT_APP_SECRET is not configured", () => {
      delete process.env.WECHAT_APP_SECRET;

      expect(() => {
        new WechatAuthService();
      }).toThrow("WeChat credentials are not configured");

      // Restore for other tests
      process.env.WECHAT_APP_SECRET = "test_app_secret";
    });
  });
});
