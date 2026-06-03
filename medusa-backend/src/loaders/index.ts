/**
 * Custom Loaders
 * 
 * Loaders are functions that run during application startup.
 * They initialize services, connections, and configurations.
 */

import { MedusaContainer } from "@medusajs/medusa/dist/types/global";
import { Logger } from "@medusajs/medusa";
import rbacLoader from "./rbac-loader";

/**
 * Custom loader for initializing application-specific services
 */
export default async (container: MedusaContainer): Promise<void> => {
  const logger: Logger = container.resolve("logger");

  try {
    logger.info("Starting custom loaders...");

    // Initialize Redis connection
    await initializeRedis(container, logger);

    // Initialize custom services
    await initializeCustomServices(container, logger);

    logger.info("Custom loaders completed successfully");
  } catch (error: unknown) {
    logger.error("Error in custom loaders:", error);
    throw error;
  }
};

/**
 * Initialize Redis connection and verify connectivity
 */
async function initializeRedis(
  container: MedusaContainer,
  logger: Logger
): Promise<void> {
  try {
    const redisClient = container.resolve("redisClient");
    
    // Test Redis connection
    await redisClient.ping();
    
    logger.info("Redis connection established successfully");
  } catch (error: unknown) {
    logger.warn("Redis connection failed, some features may be unavailable");
  }
}

/**
 * Initialize custom services
 */
async function initializeCustomServices(
  container: MedusaContainer,
  logger: Logger
): Promise<void> {
  // Initialize RBAC system - temporarily disabled for debugging
  // try {
  //   await rbacLoader(container);
  // } catch (error: unknown) {
  //   logger.error("Failed to initialize RBAC system:", error);
  // }

  logger.info("Custom services initialized");
}
