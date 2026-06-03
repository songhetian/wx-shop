/**
 * Enhanced RBAC Service
 * 
 * Manages roles, permissions, and access control using database tables.
 * Implements three preset roles: Admin, Operations, and Finance.
 * Supports custom role creation and permission assignment.
 * 
 * **Validates: Requirements 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7**
 */

import { EntityManager } from "typeorm";
import { Role } from "../models/role";
import { Permission } from "../models/permission";
import { AdminUser } from "../models/admin-user";
import { generateEntityId } from "@medusajs/medusa/dist/utils";
import * as bcrypt from "bcrypt";

export interface CreateRoleInput {
  name: string;
  description?: string;
  permissionIds: string[];
}

export interface UpdateRoleInput {
  name?: string;
  description?: string;
  permissionIds?: string[];
}

export interface CreateAdminUserInput {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  roleIds: string[];
}

export interface AssignPermissionsInput {
  roleId: string;
  permissionIds: string[];
}

export class RbacEnhancedService {
  private readonly manager: EntityManager;

  // Preset roles configuration
  private readonly presetRoles = {
    admin: {
      name: "Admin",
      description: "Full system access with all permissions",
      permissions: [
        { resource: "products", action: "*" },
        { resource: "orders", action: "*" },
        { resource: "customers", action: "*" },
        { resource: "marketing", action: "*" },
        { resource: "finance", action: "*" },
        { resource: "settings", action: "*" },
        { resource: "users", action: "*" },
        { resource: "roles", action: "*" },
      ],
    },
    operations: {
      name: "Operations",
      description: "Product, marketing, and order management",
      permissions: [
        { resource: "products", action: "read" },
        { resource: "products", action: "write" },
        { resource: "products", action: "delete" },
        { resource: "orders", action: "read" },
        { resource: "orders", action: "write" },
        { resource: "orders", action: "fulfill" },
        { resource: "marketing", action: "read" },
        { resource: "marketing", action: "write" },
        { resource: "customers", action: "read" },
      ],
    },
    finance: {
      name: "Finance",
      description: "Order reconciliation and invoice management",
      permissions: [
        { resource: "orders", action: "read" },
        { resource: "finance", action: "read" },
        { resource: "finance", action: "write" },
        { resource: "finance", action: "export" },
        { resource: "customers", action: "read" },
      ],
    },
  };

  constructor(manager: EntityManager) {
    this.manager = manager;
  }

  /**
   * Initialize preset roles and permissions
   */
  async initializePresetRoles(): Promise<void> {
    const roleRepo = this.manager.getRepository(Role);
    const permissionRepo = this.manager.getRepository(Permission);

    for (const [key, roleData] of Object.entries(this.presetRoles)) {
      // Check if role already exists
      const existingRole = await roleRepo.findOne({
        where: { name: roleData.name },
      });

      if (existingRole) {
        continue;
      }

      // Create permissions
      const permissions: Permission[] = [];
      for (const permData of roleData.permissions) {
        const permName = `${permData.resource}:${permData.action}`;
        
        let permission = await permissionRepo.findOne({
          where: { name: permName },
        });

        if (!permission) {
          permission = permissionRepo.create({
            id: generateEntityId("", "perm"),
            name: permName,
            resource: permData.resource,
            action: permData.action,
            description: `${permData.action} access to ${permData.resource}`,
          });
          await permissionRepo.save(permission);
        }

        permissions.push(permission);
      }

      // Create role
      const role = roleRepo.create({
        id: generateEntityId("", "role"),
        name: roleData.name,
        description: roleData.description,
        is_preset: true,
        permissions,
      });

      await roleRepo.save(role);
      console.log(`Initialized preset role: ${roleData.name}`);
    }
  }

  /**
   * Create a new role
   */
  async createRole(input: CreateRoleInput): Promise<Role> {
    const roleRepo = this.manager.getRepository(Role);
    const permissionRepo = this.manager.getRepository(Permission);

    // Check if role name already exists
    const existing = await roleRepo.findOne({
      where: { name: input.name },
    });

    if (existing) {
      throw new Error(`Role with name "${input.name}" already exists`);
    }

    // Get permissions
    const permissions = await permissionRepo.findByIds(input.permissionIds);

    if (permissions.length !== input.permissionIds.length) {
      throw new Error("Some permissions not found");
    }

    // Create role
    const role = roleRepo.create({
      id: generateEntityId("", "role"),
      name: input.name,
      description: input.description,
      is_preset: false,
      permissions,
    });

    return await roleRepo.save(role);
  }

  /**
   * Update a role
   */
  async updateRole(roleId: string, input: UpdateRoleInput): Promise<Role> {
    const roleRepo = this.manager.getRepository(Role);
    const permissionRepo = this.manager.getRepository(Permission);

    const role = await roleRepo.findOne({
      where: { id: roleId },
      relations: ["permissions"],
    });

    if (!role) {
      throw new Error("Role not found");
    }

    if (role.is_preset) {
      throw new Error("Cannot modify preset roles");
    }

    // Update basic fields
    if (input.name) {
      role.name = input.name;
    }
    if (input.description !== undefined) {
      role.description = input.description;
    }

    // Update permissions
    if (input.permissionIds) {
      const permissions = await permissionRepo.findByIds(input.permissionIds);
      if (permissions.length !== input.permissionIds.length) {
        throw new Error("Some permissions not found");
      }
      role.permissions = permissions;
    }

    return await roleRepo.save(role);
  }

  /**
   * Delete a role
   */
  async deleteRole(roleId: string): Promise<void> {
    const roleRepo = this.manager.getRepository(Role);
    const role = await roleRepo.findOne({ where: { id: roleId } });

    if (!role) {
      throw new Error("Role not found");
    }

    if (role.is_preset) {
      throw new Error("Cannot delete preset roles");
    }

    await roleRepo.remove(role);
  }

  /**
   * Get all roles
   */
  async getAllRoles(): Promise<Role[]> {
    const roleRepo = this.manager.getRepository(Role);
    return await roleRepo.find({ relations: ["permissions"] });
  }

  /**
   * Get role by ID
   */
  async getRoleById(roleId: string): Promise<Role | null> {
    const roleRepo = this.manager.getRepository(Role);
    return await roleRepo.findOne({
      where: { id: roleId },
      relations: ["permissions"],
    });
  }

  /**
   * Assign permissions to a role
   */
  async assignPermissions(input: AssignPermissionsInput): Promise<Role> {
    const roleRepo = this.manager.getRepository(Role);
    const permissionRepo = this.manager.getRepository(Permission);

    const role = await roleRepo.findOne({
      where: { id: input.roleId },
      relations: ["permissions"],
    });

    if (!role) {
      throw new Error("Role not found");
    }

    if (role.is_preset) {
      throw new Error("Cannot modify permissions of preset roles");
    }

    const permissions = await permissionRepo.findByIds(input.permissionIds);
    if (permissions.length !== input.permissionIds.length) {
      throw new Error("Some permissions not found");
    }

    role.permissions = permissions;
    return await roleRepo.save(role);
  }

  /**
   * Get all permissions
   */
  async getAllPermissions(): Promise<Permission[]> {
    const permissionRepo = this.manager.getRepository(Permission);
    return await permissionRepo.find();
  }

  /**
   * Create admin user
   */
  async createAdminUser(input: CreateAdminUserInput): Promise<AdminUser> {
    const adminUserRepo = this.manager.getRepository(AdminUser);
    const roleRepo = this.manager.getRepository(Role);

    // Check if email already exists
    const existing = await adminUserRepo.findOne({
      where: { email: input.email },
    });

    if (existing) {
      throw new Error(`Admin user with email "${input.email}" already exists`);
    }

    // Get roles
    const roles = await roleRepo.findByIds(input.roleIds);
    if (roles.length !== input.roleIds.length) {
      throw new Error("Some roles not found");
    }

    // Hash password
    const passwordHash = await bcrypt.hash(input.password, 10);

    // Create admin user
    const adminUser = adminUserRepo.create({
      id: generateEntityId("", "admin"),
      email: input.email,
      password_hash: passwordHash,
      first_name: input.firstName,
      last_name: input.lastName,
      roles,
    });

    return await adminUserRepo.save(adminUser);
  }

  /**
   * Get admin user by ID
   */
  async getAdminUserById(userId: string): Promise<AdminUser | null> {
    const adminUserRepo = this.manager.getRepository(AdminUser);
    return await adminUserRepo.findOne({
      where: { id: userId },
      relations: ["roles", "roles.permissions"],
    });
  }

  /**
   * Get admin user by email
   */
  async getAdminUserByEmail(email: string): Promise<AdminUser | null> {
    const adminUserRepo = this.manager.getRepository(AdminUser);
    return await adminUserRepo.findOne({
      where: { email },
      relations: ["roles", "roles.permissions"],
    });
  }

  /**
   * Assign roles to admin user
   */
  async assignRolesToAdminUser(userId: string, roleIds: string[]): Promise<AdminUser> {
    const adminUserRepo = this.manager.getRepository(AdminUser);
    const roleRepo = this.manager.getRepository(Role);

    const adminUser = await adminUserRepo.findOne({
      where: { id: userId },
      relations: ["roles"],
    });

    if (!adminUser) {
      throw new Error("Admin user not found");
    }

    const roles = await roleRepo.findByIds(roleIds);
    if (roles.length !== roleIds.length) {
      throw new Error("Some roles not found");
    }

    adminUser.roles = roles;
    return await adminUserRepo.save(adminUser);
  }

  /**
   * Check if user has permission
   */
  async hasPermission(userId: string, permissionName: string): Promise<boolean> {
    const adminUser = await this.getAdminUserById(userId);
    if (!adminUser) {
      return false;
    }

    // Check if user is disabled
    if (adminUser.status === "disabled") {
      return false;
    }

    // Check if account is locked
    if (adminUser.locked_until && adminUser.locked_until > new Date()) {
      return false;
    }

    // Get all permissions from user's roles
    const permissions = adminUser.roles.flatMap((role) => role.permissions);

    // Check for exact match
    if (permissions.some((p) => p.name === permissionName)) {
      return true;
    }

    // Check for wildcard permissions
    const [resource, action] = permissionName.split(":");
    if (permissions.some((p) => p.name === `${resource}:*`)) {
      return true;
    }

    return false;
  }

  /**
   * Get user permissions
   */
  async getUserPermissions(userId: string): Promise<Permission[]> {
    const adminUser = await this.getAdminUserById(userId);
    if (!adminUser) {
      return [];
    }

    const permissions = adminUser.roles.flatMap((role) => role.permissions);

    // Remove duplicates
    const uniquePermissions = permissions.filter(
      (permission, index, self) =>
        index === self.findIndex((p) => p.name === permission.name)
    );

    return uniquePermissions;
  }
}

export default RbacEnhancedService;
