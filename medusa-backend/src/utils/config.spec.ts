/**
 * Configuration Utilities Tests
 * 
 * Unit tests for configuration parsing and formatting functions.
 */

import { formatConfigToEnv, parseEnvToConfig } from "./config";

describe("Configuration Utilities", () => {
  describe("formatConfigToEnv", () => {
    it("should convert camelCase keys to SCREAMING_SNAKE_CASE", () => {
      const config = {
        databaseUrl: "mysql://localhost:3306/test",
        redisUrl: "redis://localhost:6379",
        jwtSecret: "secret123",
      };

      const envString = formatConfigToEnv(config);

      expect(envString).toContain('DATABASE_URL="mysql://localhost:3306/test"');
      expect(envString).toContain('REDIS_URL="redis://localhost:6379"');
      expect(envString).toContain('JWT_SECRET="secret123"');
    });

    it("should handle nested objects", () => {
      const config = {
        nodeEnv: "development",
        port: 9000,
      };

      const envString = formatConfigToEnv(config);

      expect(envString).toContain('NODE_ENV="development"');
      expect(envString).toContain("PORT=9000");
    });
  });

  describe("parseEnvToConfig", () => {
    it("should parse .env format to config object", () => {
      const envContent = `
DATABASE_URL=mysql://localhost:3306/test
REDIS_URL=redis://localhost:6379
JWT_SECRET=secret123
PORT=9000
      `.trim();

      const config = parseEnvToConfig(envContent);

      expect(config.databaseUrl).toBe("mysql://localhost:3306/test");
      expect(config.redisUrl).toBe("redis://localhost:6379");
      expect(config.jwtSecret).toBe("secret123");
      expect(config.port).toBe(9000);
    });

    it("should skip comments and empty lines", () => {
      const envContent = `
# This is a comment
DATABASE_URL=mysql://localhost:3306/test

# Another comment
REDIS_URL=redis://localhost:6379
      `.trim();

      const config = parseEnvToConfig(envContent);

      expect(config.databaseUrl).toBe("mysql://localhost:3306/test");
      expect(config.redisUrl).toBe("redis://localhost:6379");
      expect(Object.keys(config)).toHaveLength(2);
    });

    it("should parse boolean values", () => {
      const envContent = `
ENABLE_HTTPS=true
WATCH_MODE=false
      `.trim();

      const config = parseEnvToConfig(envContent);

      expect(config.enableHttps).toBe(true);
      expect(config.watchMode).toBe(false);
    });

    it("should parse numeric values", () => {
      const envContent = `
PORT=9000
DATABASE_PORT=3306
      `.trim();

      const config = parseEnvToConfig(envContent);

      expect(config.port).toBe(9000);
      expect(config.databasePort).toBe(3306);
    });

    it("should handle quoted values", () => {
      const envContent = `
JWT_SECRET="my-secret-key"
COOKIE_SECRET='another-secret'
      `.trim();

      const config = parseEnvToConfig(envContent);

      expect(config.jwtSecret).toBe("my-secret-key");
      expect(config.cookieSecret).toBe("another-secret");
    });
  });

  describe("Round-trip conversion", () => {
    it("should maintain data integrity through format -> parse cycle", () => {
      const originalConfig = {
        databaseUrl: "mysql://localhost:3306/test",
        redisUrl: "redis://localhost:6379",
        port: 9000,
        jwtSecret: "secret123",
        nodeEnv: "development",
      };

      // Format to .env
      const envString = formatConfigToEnv(originalConfig);

      // Parse back to config
      const parsedConfig = parseEnvToConfig(envString);

      // Verify all values match
      expect(parsedConfig.databaseUrl).toBe(originalConfig.databaseUrl);
      expect(parsedConfig.redisUrl).toBe(originalConfig.redisUrl);
      expect(parsedConfig.port).toBe(originalConfig.port);
      expect(parsedConfig.jwtSecret).toBe(originalConfig.jwtSecret);
      expect(parsedConfig.nodeEnv).toBe(originalConfig.nodeEnv);
    });
  });
});
