/**
 * RBAC Service Unit Tests
 * 
 * Tests role-based access control functionality.
 * 
 * **Validates: Requirements 12.1, 12.2, 12.3, 12.4, 12.5, 12.6**
 */

import { RbacService } from "./rbac.service";

describe("RbacService", () => {
  let rbacService: RbacService;
  let mockManager: any;
  let mockCustomerRepository: any;

  beforeEach(() => {
    // Mock customer repository
    mockCustomerRepository = {
      findOne: jest.fn(),
      update: jest.fn(),
    };

    // Mock entity manager
    mockManager = {
      getRepository: jest.fn().mockReturnValue(mockCustomerRepository),
    };

    rbacService = new RbacService(mockManager);
  });

  describe("getUserRoles", () => {
    it("should return empty array for non-internal user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: false,
        },
      });

      const roles = await rbacService.getUserRoles("user_123");

      expect(roles).toEqual([]);
    });

    it("should return empty array for user without roles", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: [],
        },
      });

      const roles = await rbacService.getUserRoles("user_123");

      expect(roles).toEqual([]);
    });

    it("should return Admin role for admin user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Admin"],
        },
      });

      const roles = await rbacService.getUserRoles("user_123");

      expect(roles).toHaveLength(1);
      expect(roles[0].name).toBe("Admin");
      expect(roles[0].description).toBe("Full system access with all permissions");
      expect(roles[0].permissions.length).toBeGreaterThan(0);
    });

    it("should return Operations role for operations user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Operations"],
        },
      });

      const roles = await rbacService.getUserRoles("user_123");

      expect(roles).toHaveLength(1);
      expect(roles[0].name).toBe("Operations");
      expect(roles[0].description).toBe("Product, marketing, and order management");
    });

    it("should return Finance role for finance user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Finance"],
        },
      });

      const roles = await rbacService.getUserRoles("user_123");

      expect(roles).toHaveLength(1);
      expect(roles[0].name).toBe("Finance");
      expect(roles[0].description).toBe("Order reconciliation and invoice management");
    });

    it("should return multiple roles for user with multiple roles", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Admin", "Operations"],
        },
      });

      const roles = await rbacService.getUserRoles("user_123");

      expect(roles).toHaveLength(2);
      expect(roles.map((r) => r.name)).toContain("Admin");
      expect(roles.map((r) => r.name)).toContain("Operations");
    });

    it("should return empty array for non-existent user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue(null);

      const roles = await rbacService.getUserRoles("non_existent");

      expect(roles).toEqual([]);
    });
  });

  describe("getUserPermissions", () => {
    it("should return all admin permissions for admin user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Admin"],
        },
      });

      const permissions = await rbacService.getUserPermissions("user_123");

      expect(permissions.length).toBeGreaterThan(0);
      expect(permissions.some((p) => p.name === "products:*")).toBe(true);
      expect(permissions.some((p) => p.name === "orders:*")).toBe(true);
      expect(permissions.some((p) => p.name === "customers:*")).toBe(true);
    });

    it("should return operations permissions for operations user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Operations"],
        },
      });

      const permissions = await rbacService.getUserPermissions("user_123");

      expect(permissions.some((p) => p.name === "products:read")).toBe(true);
      expect(permissions.some((p) => p.name === "products:write")).toBe(true);
      expect(permissions.some((p) => p.name === "orders:read")).toBe(true);
      expect(permissions.some((p) => p.name === "marketing:read")).toBe(true);
    });

    it("should return finance permissions for finance user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Finance"],
        },
      });

      const permissions = await rbacService.getUserPermissions("user_123");

      expect(permissions.some((p) => p.name === "orders:read")).toBe(true);
      expect(permissions.some((p) => p.name === "finance:read")).toBe(true);
      expect(permissions.some((p) => p.name === "finance:write")).toBe(true);
    });

    it("should remove duplicate permissions for users with multiple roles", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Operations", "Finance"],
        },
      });

      const permissions = await rbacService.getUserPermissions("user_123");

      // Both roles have "orders:read", should only appear once
      const ordersReadCount = permissions.filter((p) => p.name === "orders:read").length;
      expect(ordersReadCount).toBe(1);
    });
  });

  describe("hasPermission", () => {
    it("should return true for exact permission match", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Operations"],
        },
      });

      const result = await rbacService.hasPermission("user_123", "products:read");

      expect(result).toBe(true);
    });

    it("should return true for wildcard permission", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Admin"],
        },
      });

      const result = await rbacService.hasPermission("user_123", "products:delete");

      expect(result).toBe(true); // Admin has products:*
    });

    it("should return false for missing permission", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Finance"],
        },
      });

      const result = await rbacService.hasPermission("user_123", "products:write");

      expect(result).toBe(false);
    });

    it("should return false for non-internal user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: false,
        },
      });

      const result = await rbacService.hasPermission("user_123", "products:read");

      expect(result).toBe(false);
    });
  });

  describe("hasAnyPermission", () => {
    it("should return true if user has any of the permissions", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Operations"],
        },
      });

      const result = await rbacService.hasAnyPermission("user_123", [
        "products:read",
        "finance:write",
      ]);

      expect(result).toBe(true);
    });

    it("should return false if user has none of the permissions", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Finance"],
        },
      });

      const result = await rbacService.hasAnyPermission("user_123", [
        "products:write",
        "marketing:write",
      ]);

      expect(result).toBe(false);
    });
  });

  describe("hasAllPermissions", () => {
    it("should return true if user has all permissions", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Operations"],
        },
      });

      const result = await rbacService.hasAllPermissions("user_123", [
        "products:read",
        "orders:read",
      ]);

      expect(result).toBe(true);
    });

    it("should return false if user is missing any permission", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Finance"],
        },
      });

      const result = await rbacService.hasAllPermissions("user_123", [
        "orders:read",
        "products:write",
      ]);

      expect(result).toBe(false);
    });
  });

  describe("assignRole", () => {
    it("should assign role to user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: [],
        },
      });

      await rbacService.assignRole("user_123", "Operations");

      expect(mockCustomerRepository.update).toHaveBeenCalledWith("user_123", {
        metadata: {
          is_internal: true,
          roles: ["Operations"],
        },
      });
    });

    it("should not duplicate role if already assigned", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Operations"],
        },
      });

      await rbacService.assignRole("user_123", "Operations");

      expect(mockCustomerRepository.update).not.toHaveBeenCalled();
    });

    it("should throw error for non-existent user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue(null);

      await expect(rbacService.assignRole("non_existent", "Admin")).rejects.toThrow(
        "User not found"
      );
    });
  });

  describe("removeRole", () => {
    it("should remove role from user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Admin", "Operations"],
        },
      });

      await rbacService.removeRole("user_123", "Operations");

      expect(mockCustomerRepository.update).toHaveBeenCalledWith("user_123", {
        metadata: {
          is_internal: true,
          roles: ["Admin"],
        },
      });
    });

    it("should handle removing non-existent role gracefully", async () => {
      mockCustomerRepository.findOne.mockResolvedValue({
        id: "user_123",
        metadata: {
          is_internal: true,
          roles: ["Admin"],
        },
      });

      await rbacService.removeRole("user_123", "Operations");

      expect(mockCustomerRepository.update).toHaveBeenCalledWith("user_123", {
        metadata: {
          is_internal: true,
          roles: ["Admin"],
        },
      });
    });

    it("should throw error for non-existent user", async () => {
      mockCustomerRepository.findOne.mockResolvedValue(null);

      await expect(rbacService.removeRole("non_existent", "Admin")).rejects.toThrow(
        "User not found"
      );
    });
  });

  describe("getAllRoles", () => {
    it("should return all preset roles", async () => {
      const roles = await rbacService.getAllRoles();

      expect(roles).toHaveLength(3);
      expect(roles.map((r) => r.name)).toContain("Admin");
      expect(roles.map((r) => r.name)).toContain("Operations");
      expect(roles.map((r) => r.name)).toContain("Finance");
    });

    it("should include permissions for each role", async () => {
      const roles = await rbacService.getAllRoles();

      roles.forEach((role) => {
        expect(role.permissions).toBeDefined();
        expect(Array.isArray(role.permissions)).toBe(true);
        expect(role.permissions.length).toBeGreaterThan(0);
      });
    });
  });
});
