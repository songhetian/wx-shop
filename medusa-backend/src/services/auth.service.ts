/**
 * Authentication Service
 * 
 * Orchestrates authentication flows for both WeChat and admin login.
 * Manages user creation, login attempts, account lockout, and token generation.
 * 
 * **Validates: Requirements 1.2, 2.1, 2.2, 2.5, 2.6**
 */

import { Customer, CustomerService } from "@medusajs/medusa";
import { EntityManager } from "typeorm";
import bcrypt from "bcrypt";
import { JwtService, TokenPair } from "./jwt.service";
import { WechatAuthService, WechatUserInfo } from "./wechat-auth.service";
import { RbacService } from "./rbac.service";
import { UserContext } from "../types";

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: {
    id: string;
    email?: string;
    nickname?: string;
    avatar?: string;
    isInternal: boolean;
    roles: string[];
  };
}

export interface LoginAttempt {
  userId: string;
  attempts: number;
  lockedUntil?: Date;
}

export class AuthService {
  private readonly jwtService: JwtService;
  private readonly wechatAuthService: WechatAuthService;
  private readonly rbacService: RbacService;
  private readonly customerService: CustomerService;
  private readonly manager: EntityManager;
  private readonly loginAttempts: Map<string, LoginAttempt> = new Map();
  private readonly maxLoginAttempts = 5;
  private readonly lockoutDuration = 30 * 60 * 1000; // 30 minutes

  constructor(
    customerService: CustomerService,
    rbacService: RbacService,
    manager: EntityManager
  ) {
    this.customerService = customerService;
    this.rbacService = rbacService;
    this.manager = manager;
    this.jwtService = new JwtService();
    this.wechatAuthService = new WechatAuthService();
  }

  /**
   * WeChat mini-program authentication
   * **Validates: Requirements 2.1, 2.2**
   */
  async wechatAuth(code: string, userInfo: WechatUserInfo): Promise<AuthResult> {
    // Validate user info
    if (!this.wechatAuthService.validateUserInfo(userInfo)) {
      throw new Error("Invalid WeChat user info");
    }

    // Exchange code for session
    const wechatAuth = await this.wechatAuthService.code2Session(code);

    // Find or create customer
    let customer = await this.findCustomerByWechatOpenId(wechatAuth.openid);

    if (!customer) {
      customer = await this.createWechatCustomer(wechatAuth, userInfo);
    } else {
      // Update customer info
      customer = await this.updateWechatCustomer(customer, wechatAuth, userInfo);
    }

    // Get user roles and permissions
    const roles = await this.rbacService.getUserRoles(customer.id);
    const permissions = await this.rbacService.getUserPermissions(customer.id);

    // Generate tokens
    const userContext: UserContext = {
      userId: customer.id,
      email: customer.email,
      isInternal: customer.metadata?.is_internal === true,
      roles: roles.map((r) => r.name),
      permissions: permissions.map((p) => p.name),
    };

    const tokens = this.jwtService.generateTokenPair(userContext);

    return {
      ...tokens,
      user: {
        id: customer.id,
        email: customer.email,
        nickname: customer.metadata?.nickname as string,
        avatar: customer.metadata?.avatar_url as string,
        isInternal: userContext.isInternal,
        roles: userContext.roles,
      },
    };
  }

  /**
   * Admin login with username and password
   * **Validates: Requirements 2.5, 2.6**
   */
  async adminLogin(email: string, password: string): Promise<AuthResult> {
    // Check if account is locked
    const lockStatus = this.checkAccountLock(email);
    if (lockStatus.isLocked && lockStatus.lockedUntil) {
      const remainingMinutes = Math.ceil(
        (lockStatus.lockedUntil.getTime() - Date.now()) / 60000
      );
      throw new Error(
        `Account is locked due to too many failed login attempts. Please try again in ${remainingMinutes} minutes.`
      );
    }

    // Find customer by email
    const customer = await this.customerService.retrieveByEmail(email).catch(() => null);

    if (!customer) {
      this.recordFailedLogin(email);
      throw new Error("Invalid email or password");
    }

    // Verify customer is internal user
    if (customer.metadata?.is_internal !== true) {
      throw new Error("Access denied. Admin portal is for internal users only.");
    }

    // Verify password
    const passwordHash = customer.metadata?.password_hash as string;
    if (!passwordHash) {
      this.recordFailedLogin(email);
      throw new Error("Invalid email or password");
    }

    const isPasswordValid = await bcrypt.compare(password, passwordHash);
    if (!isPasswordValid) {
      this.recordFailedLogin(email);
      throw new Error("Invalid email or password");
    }

    // Check if account is active
    if (customer.metadata?.status === "inactive") {
      throw new Error("Account is disabled. Please contact administrator.");
    }

    // Clear login attempts
    this.clearLoginAttempts(email);

    // Get user roles and permissions
    const roles = await this.rbacService.getUserRoles(customer.id);
    const permissions = await this.rbacService.getUserPermissions(customer.id);

    // Generate tokens
    const userContext: UserContext = {
      userId: customer.id,
      email: customer.email,
      isInternal: true,
      roles: roles.map((r) => r.name),
      permissions: permissions.map((p) => p.name),
    };

    const tokens = this.jwtService.generateTokenPair(userContext);

    return {
      ...tokens,
      user: {
        id: customer.id,
        email: customer.email,
        nickname: customer.metadata?.nickname as string,
        avatar: customer.metadata?.avatar_url as string,
        isInternal: true,
        roles: userContext.roles,
      },
    };
  }

  /**
   * Refresh access token
   */
  async refreshToken(refreshToken: string): Promise<TokenPair> {
    return this.jwtService.refreshAccessToken(refreshToken);
  }

  /**
   * Verify access token
   */
  async verifyToken(token: string): Promise<UserContext> {
    const payload = this.jwtService.verifyToken(token);

    return {
      userId: payload.userId,
      email: payload.email,
      isInternal: payload.isInternal,
      roles: payload.roles,
      permissions: payload.permissions,
    };
  }

  /**
   * Find customer by WeChat OpenID
   */
  private async findCustomerByWechatOpenId(openid: string): Promise<Customer | null> {
    const customers = await this.customerService.list({
      metadata: { wechat_openid: openid },
    });

    return customers.length > 0 ? customers[0] : null;
  }

  /**
   * Create new customer from WeChat auth
   */
  private async createWechatCustomer(
    wechatAuth: any,
    userInfo: WechatUserInfo
  ): Promise<Customer> {
    const metadata = this.wechatAuthService.createCustomerMetadata(wechatAuth, userInfo);

    return await this.customerService.create({
      email: `wechat_${wechatAuth.openid}@weixin-shop.local`,
      metadata: {
        ...metadata,
        is_internal: false,
        status: "active",
      },
    });
  }

  /**
   * Update existing customer with latest WeChat info
   */
  private async updateWechatCustomer(
    customer: Customer,
    wechatAuth: any,
    userInfo: WechatUserInfo
  ): Promise<Customer> {
    const metadata = this.wechatAuthService.createCustomerMetadata(wechatAuth, userInfo);

    return await this.customerService.update(customer.id, {
      metadata: {
        ...customer.metadata,
        ...metadata,
      },
    });
  }

  /**
   * Check if account is locked
   */
  private checkAccountLock(email: string): { isLocked: boolean; lockedUntil?: Date } {
    const attempt = this.loginAttempts.get(email);

    if (!attempt || !attempt.lockedUntil) {
      return { isLocked: false };
    }

    if (attempt.lockedUntil.getTime() > Date.now()) {
      return { isLocked: true, lockedUntil: attempt.lockedUntil };
    }

    // Lock expired, clear attempts
    this.clearLoginAttempts(email);
    return { isLocked: false };
  }

  /**
   * Record failed login attempt
   */
  private recordFailedLogin(email: string): void {
    const attempt = this.loginAttempts.get(email) || { userId: email, attempts: 0 };
    attempt.attempts += 1;

    if (attempt.attempts >= this.maxLoginAttempts) {
      attempt.lockedUntil = new Date(Date.now() + this.lockoutDuration);
    }

    this.loginAttempts.set(email, attempt);
  }

  /**
   * Clear login attempts
   */
  private clearLoginAttempts(email: string): void {
    this.loginAttempts.delete(email);
  }

  /**
   * Hash password for storage
   */
  static async hashPassword(password: string): Promise<string> {
    const saltRounds = 10;
    return await bcrypt.hash(password, saltRounds);
  }
}

export default AuthService;
