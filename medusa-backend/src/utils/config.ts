/**
 * Configuration Utilities
 * 
 * Helper functions for parsing and validating configuration values.
 * Implements configuration parsing for environment variables.
 */

/**
 * Configuration interface
 */
export interface AppConfig {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  redisUrl: string;
  jwtSecret: string;
  cookieSecret: string;
  adminCors: string;
  storeCors: string;
}

/**
 * Parse environment variables into typed configuration object
 * 
 * @returns Parsed configuration object
 * @throws Error if required configuration is missing
 */
export function parseConfig(): AppConfig {
  const requiredEnvVars = [
    "JWT_SECRET",
    "COOKIE_SECRET",
    "DATABASE_HOST",
    "DATABASE_PORT",
    "DATABASE_USERNAME",
    "DATABASE_PASSWORD",
    "DATABASE_NAME",
  ];

  // Validate required environment variables
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      throw new Error(`Missing required environment variable: ${envVar}`);
    }
  }

  // Build database URL
  const databaseUrl = `mysql://${process.env.DATABASE_USERNAME}:${process.env.DATABASE_PASSWORD}@${process.env.DATABASE_HOST}:${process.env.DATABASE_PORT}/${process.env.DATABASE_NAME}`;

  // Build Redis URL
  const redisUrl =
    process.env.REDIS_URL ||
    `redis://${process.env.REDIS_HOST || "localhost"}:${
      process.env.REDIS_PORT || "6379"
    }`;

  return {
    nodeEnv: process.env.NODE_ENV || "development",
    port: parseInt(process.env.PORT || "9000", 10),
    databaseUrl,
    redisUrl,
    jwtSecret: process.env.JWT_SECRET!,
    cookieSecret: process.env.COOKIE_SECRET!,
    adminCors: process.env.ADMIN_CORS || "http://localhost:7001",
    storeCors: process.env.STORE_CORS || "http://localhost:8000",
  };
}

/**
 * Format configuration object to .env file format
 * 
 * @param config Configuration object
 * @returns .env formatted string
 */
export function formatConfigToEnv(config: Record<string, any>): string {
  return Object.entries(config)
    .map(([key, value]) => {
      // Convert camelCase to SCREAMING_SNAKE_CASE
      const envKey = key.replace(/([A-Z])/g, "_$1").toUpperCase();
      
      // Format value based on type to preserve type information
      let formattedValue: string;
      if (typeof value === "string") {
        // Always quote strings to preserve them exactly, including empty strings
        // and strings that might be confused with other types
        formattedValue = `"${value}"`;
      } else {
        formattedValue = String(value);
      }
      
      return `${envKey}=${formattedValue}`;
    })
    .join("\n");
}

/**
 * Parse .env file content to configuration object
 * 
 * @param envContent .env file content
 * @returns Parsed configuration object
 */
export function parseEnvToConfig(envContent: string): Record<string, any> {
  const config: Record<string, any> = {};

  const lines = envContent.split("\n");
  for (const line of lines) {
    const trimmedLine = line.trim();

    // Skip empty lines and comments
    if (!trimmedLine || trimmedLine.startsWith("#")) {
      continue;
    }

    // Parse key=value
    const equalIndex = trimmedLine.indexOf("=");
    if (equalIndex === -1) {
      continue;
    }

    const key = trimmedLine.substring(0, equalIndex).trim();
    const value = trimmedLine.substring(equalIndex + 1).trim();

    // Convert SCREAMING_SNAKE_CASE to camelCase
    const camelKey = key
      .toLowerCase()
      .replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());

    // Parse value type
    config[camelKey] = parseValue(value);
  }

  return config;
}

/**
 * Parse string value to appropriate type
 */
function parseValue(value: string): any {
  // Remove quotes if present (but only if properly paired)
  if (
    (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
    (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
  ) {
    return value.slice(1, -1);
  }

  // Parse boolean
  if (value === "true") return true;
  if (value === "false") return false;

  // Parse number
  if (/^\d+$/.test(value)) {
    return parseInt(value, 10);
  }

  return value;
}
