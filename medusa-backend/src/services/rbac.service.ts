/**
 * Role-Based Access Control (RBAC) Service
 * 
 * Manages roles, permissions, and access control.
 * Implements three preset roles: Admin, Operations, and Finance.
 * 
 * **Validates: Requirements 12.1, 12.2, 12.3, 12.4, 12.5, 12.6**
 */

import { EntityManager } from "typeorm";

export interface Role {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Permission {
  id: string;
  name: string;
  resource: string;
  action: string;
  description: string;
}

export interface UserRole {
  userId: string;
  roleId: string;
  assignedAt: Date;
}

export class RbacService {
  private readonly manager: EntityManager;
  
  // Preset roles with their permissions
  private readonly presetRoles = {
    admin: {
      name: "Admin",
      description: "Full system access with all permissions",
      permissions: [
        "products:*",
        "orders:*",
        "customers:*",
        "marketing:*",
        "finance:*",
        "settings:*",
        "users:*",
        "roles:*",
      ],
    },
    operations: {
      name: "Operations",
      description: "Product, marketing, and order management",
      permissions: [
        "products:read",
        "products:write",
        "products:delete",
        "orders:read",
        "orders:write",
        "orders:fulfill",
        "marketing:read",
        "marketing:write",
        "customers:read",
      ],
    },
    finance: {
      name: "Finance",
      description: "Order reconciliation and invoice management",
      permissions: [
        "orders:read",
        "finance:read",
        "finance:write",
        "finance:export",
        "customers:read",
      ],
    },
  };

  constructor(manager: EntityManager) {
    this.manager = manager;
  }

  /**
   * Initialize preset roles
   * Should be called during system setup
   */
  async initializePresetRoles(): Promise<void> {
    for (const [key, roleData] of Object.entries(this.presetRoles)) {
      await this.createRoleIfNotExists(key, roleData);
    }
  }

  /**
   * Get user roles
   */
  async getUserRoles(userId: string): Promise<Role[]> {
    // In a real implementation, this would query the database
    // For now, return default role based on user metadata
    const customer = await this.manager
      .getRepository("Customer")
      .findOne({ where: { id: userId } });

    if (!customer) {
      return [];
    }

    const isInternal = customer.metadata?.is_internal === true;
    const roleNames = customer.metadata?.roles as string[] || [];

    if (!isInternal) {
      return [];
    }

    // Map role names to role objects
    const roles: Role[] = [];
    for (const roleName of roleNames) {
      const roleKey = roleName.toLowerCase();
      const presetRole = (this.presetRoles as any)[roleKey];
      if (presetRole) {
        roles.push({
          id: roleKey,
          name: presetRole.name,
          description: presetRole.description,
          permissions: this.parsePermissions(presetRole.permissions),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
    }

    return roles;
  }

  /**
   * Get user permissions
   */
  async getUserPermissions(userId: string): Promise<Permission[]> {
    const roles = await this.getUserRoles(userId);
    const permissions: Permission[] = [];

    for (const role of roles) {
      permissions.push(...role.permissions);
    }

    // Remove duplicates
    const uniquePermissions = permissions.filter(
      (permission, index, self) =>
        index === self.findIndex((p) => p.name === permission.name)
    );

    return uniquePermissions;
  }

  /**
   * Check if user has permission
   */
  async hasPermission(userId: string, permission: string): Promise<boolean> {
    const permissions = await this.getUserPermissions(userId);

    // Check for exact match
    if (permissions.some((p) => p.name === permission)) {
      return true;
    }

    // Check for wildcard permissions
    const [resource, action] = permission.split(":");
    if (permissions.some((p) => p.name === `${resource}:*`)) {
      return true;
    }

    return false;
  }

  /**
   * Check if user has any of the specified permissions
   */
  async hasAnyPermission(userId: string, permissions: string[]): Promise<boolean> {
    for (const permission of permissions) {
      if (await this.hasPermission(userId, permission)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Check if user has all of the specified permissions
   */
  async hasAllPermissions(userId: string, permissions: string[]): Promise<boolean> {
    for (const permission of permissions) {
      if (!(await this.hasPermission(userId, permission))) {
        return false;
      }
    }
    return true;
  }

  /**
   * Assign role to user
   */
  async assignRole(userId: string, roleName: string): Promise<void> {
    const customer = await this.manager
      .getRepository("Customer")
      .findOne({ where: { id: userId } });

    if (!customer) {
      throw new Error("User not found");
    }

    const roles = (customer.metadata?.roles as string[]) || [];
    if (!roles.includes(roleName)) {
      roles.push(roleName);
      await this.manager.getRepository("Customer").update(userId, {
        metadata: {
          ...customer.metadata,
          roles,
        },
      });
    }
  }

  /**
   * Remove role from user
   */
  async removeRole(userId: string, roleName: string): Promise<void> {
    const customer = await this.manager
      .getRepository("Customer")
      .findOne({ where: { id: userId } });

    if (!customer) {
      throw new Error("User not found");
    }

    const roles = (customer.metadata?.roles as string[]) || [];
    const updatedRoles = roles.filter((r) => r !== roleName);

    await this.manager.getRepository("Customer").update(userId, {
      metadata: {
        ...customer.metadata,
        roles: updatedRoles,
      },
    });
  }

  /**
   * Get all available roles
   */
  async getAllRoles(): Promise<Role[]> {
    const roles: Role[] = [];

    for (const [key, roleData] of Object.entries(this.presetRoles)) {
      roles.push({
        id: key,
        name: roleData.name,
        description: roleData.description,
        permissions: this.parsePermissions(roleData.permissions),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    return roles;
  }

  /**
   * Parse permission strings into Permission objects
   */
  private parsePermissions(permissionStrings: string[]): Permission[] {
    return permissionStrings.map((permStr) => {
      const [resource, action] = permStr.split(":");
      return {
        id: permStr,
        name: permStr,
        resource,
        action,
        description: `${action} access to ${resource}`,
      };
    });
  }

  /**
   * Create role if it doesn't exist
   */
  private async createRoleIfNotExists(
    key: string,
    roleData: { name: string; description: string; permissions: string[] }
  ): Promise<void> {
    // In a real implementation, this would create the role in the database
    // For now, roles are stored in user metadata
    console.log(`Initialized role: ${roleData.name}`);
  }
}

export default RbacService;
