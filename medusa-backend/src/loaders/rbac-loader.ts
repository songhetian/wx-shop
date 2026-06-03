/**
 * RBAC Loader
 * 
 * Initializes RBAC system on application startup.
 * Creates preset roles and permissions if they don't exist.
 * 
 * **Validates: Requirements 12.1, 12.2, 12.3**
 */

import { MedusaContainer } from "@medusajs/medusa/dist/types/global";
import { RbacEnhancedService } from "../services/rbac-enhanced.service";

export default async (container: MedusaContainer): Promise<void> => {
  try {
    const manager = container.resolve("manager");
    const rbacService = new RbacEnhancedService(manager);

    console.log("Initializing RBAC system...");
    await rbacService.initializePresetRoles();
    console.log("RBAC system initialized successfully");
  } catch (error: unknown) {
    console.error("Failed to initialize RBAC system:", error);
    // Don't throw error to prevent application startup failure
  }
};
