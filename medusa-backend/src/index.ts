/**
 * Medusa Backend Entry Point
 * 
 * This file serves as the main entry point for the Medusa backend service.
 * It exports custom configurations, loaders, and extensions.
 */

// API routes temporarily disabled for debugging
// export * from "./api";
export { Role, Permission } from "./models";
export * from "./services/_exports";
export * from "./repositories";
// Subscribers are auto-loaded by Medusa, no need to export
