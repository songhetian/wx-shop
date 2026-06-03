/**
 * Configuration Parser Property-Based Tests
 * 
 * Property-based tests for configuration parsing and formatting functions.
 * Tests the round-trip property: parse(format(config)) ≈ config
 */

import * as fc from "fast-check";
import { formatConfigToEnv, parseEnvToConfig } from "./config";

// Generator for valid configuration keys (camelCase identifiers)
const configKeyArbitrary = fc
  .stringMatching(/^[a-z][a-zA-Z0-9]*$/)
  .filter((key) => key.length > 0 && key.length <= 50);

// Generator for string values (no newlines, reasonable length)
const stringValueArbitrary = fc
  .string()
  .filter((s) => !s.includes("\n") && s.length <= 200)
  .map((s) => s.trim())
  .filter((s) => s.length > 0);

// Generator for numeric values
const numericValueArbitrary = fc.integer({ min: 0, max: 999999 });

// Generator for boolean values
const booleanValueArbitrary = fc.boolean();

// Generator for URL-like strings
const urlValueArbitrary = fc
  .tuple(
    fc.constantFrom("http", "https", "mysql", "redis"),
    fc.domain(),
    fc.integer({ min: 1000, max: 65535 })
  )
  .map(([protocol, domain, port]) => `${protocol}://${domain}:${port}`);

// Generator for configuration values (mixed types)
const configValueArbitrary = fc.oneof(
  stringValueArbitrary,
  numericValueArbitrary,
  booleanValueArbitrary,
  urlValueArbitrary
);

// Generator for configuration objects
const configObjectArbitrary = fc.dictionary(
  configKeyArbitrary,
  configValueArbitrary,
  { minKeys: 1, maxKeys: 20 }
);

describe("Configuration Parser Property-Based Tests", () => {
  /**
   * **Validates: Requirements 21.5**
   * 
   * Property 10: Configuration Round-Trip Property
   * 
   * For any valid configuration object, parsing it, formatting it to .env format,
   * and parsing again should produce an equivalent configuration object.
   * 
   * Formally: parse(format(config)) ≈ config
   */
  describe("Property 10: Configuration Round-Trip Property", () => {
    it("should maintain data integrity through format -> parse cycle", () => {
      fc.assert(
        fc.property(configObjectArbitrary, (originalConfig) => {
          // Format to .env
          const envString = formatConfigToEnv(originalConfig);

          // Parse back to config
          const parsedConfig = parseEnvToConfig(envString);

          // Verify all keys and values match
          const originalKeys = Object.keys(originalConfig).sort();
          const parsedKeys = Object.keys(parsedConfig).sort();

          // Check that all keys are present
          expect(parsedKeys).toEqual(originalKeys);

          // Check that all values match (with type coercion awareness)
          for (const key of originalKeys) {
            const originalValue = originalConfig[key];
            const parsedValue = parsedConfig[key];

            // Handle type conversions that occur during .env serialization
            if (typeof originalValue === "number") {
              expect(parsedValue).toBe(originalValue);
            } else if (typeof originalValue === "boolean") {
              expect(parsedValue).toBe(originalValue);
            } else {
              expect(parsedValue).toBe(String(originalValue));
            }
          }
        }),
        { numRuns: 100 }
      );
    });

    it("should handle edge cases: empty strings, special characters", () => {
      fc.assert(
        fc.property(
          fc.dictionary(
            configKeyArbitrary,
            fc.oneof(
              fc.constant(""),
              fc.constant("true"),
              fc.constant("false"),
              fc.constant("0"),
              fc.constant("123"),
              fc.stringMatching(/^[a-zA-Z0-9_\-\.@]+$/)
            ),
            { minKeys: 1, maxKeys: 10 }
          ),
          (config) => {
            const envString = formatConfigToEnv(config);
            const parsedConfig = parseEnvToConfig(envString);

            // Empty strings should be filtered out during parsing
            const nonEmptyConfig = Object.fromEntries(
              Object.entries(config).filter(([_, v]) => v !== "")
            );

            for (const key of Object.keys(nonEmptyConfig)) {
              const originalValue = config[key];
              const parsedValue = parsedConfig[key];

              // With the fix, string "true", "false", and numeric strings
              // are quoted during formatting, so they remain strings after parsing
              expect(parsedValue).toBe(originalValue);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should handle numeric values correctly", () => {
      fc.assert(
        fc.property(
          fc.dictionary(configKeyArbitrary, numericValueArbitrary, {
            minKeys: 1,
            maxKeys: 10,
          }),
          (config) => {
            const envString = formatConfigToEnv(config);
            const parsedConfig = parseEnvToConfig(envString);

            for (const key of Object.keys(config)) {
              expect(parsedConfig[key]).toBe(config[key]);
              expect(typeof parsedConfig[key]).toBe("number");
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should handle boolean values correctly", () => {
      fc.assert(
        fc.property(
          fc.dictionary(configKeyArbitrary, booleanValueArbitrary, {
            minKeys: 1,
            maxKeys: 10,
          }),
          (config) => {
            const envString = formatConfigToEnv(config);
            const parsedConfig = parseEnvToConfig(envString);

            for (const key of Object.keys(config)) {
              expect(parsedConfig[key]).toBe(config[key]);
              expect(typeof parsedConfig[key]).toBe("boolean");
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should handle URL-like strings correctly", () => {
      fc.assert(
        fc.property(
          fc.dictionary(configKeyArbitrary, urlValueArbitrary, {
            minKeys: 1,
            maxKeys: 5,
          }),
          (config) => {
            const envString = formatConfigToEnv(config);
            const parsedConfig = parseEnvToConfig(envString);

            for (const key of Object.keys(config)) {
              expect(parsedConfig[key]).toBe(config[key]);
              expect(typeof parsedConfig[key]).toBe("string");
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should handle mixed type configurations", () => {
      fc.assert(
        fc.property(
          fc.record({
            stringValue: stringValueArbitrary,
            numericValue: numericValueArbitrary,
            booleanValue: booleanValueArbitrary,
            urlValue: urlValueArbitrary,
          }),
          (config) => {
            const envString = formatConfigToEnv(config);
            const parsedConfig = parseEnvToConfig(envString);

            expect(parsedConfig.stringValue).toBe(config.stringValue);
            expect(parsedConfig.numericValue).toBe(config.numericValue);
            expect(parsedConfig.booleanValue).toBe(config.booleanValue);
            expect(parsedConfig.urlValue).toBe(config.urlValue);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should preserve key-value count through round-trip", () => {
      fc.assert(
        fc.property(configObjectArbitrary, (config) => {
          const envString = formatConfigToEnv(config);
          const parsedConfig = parseEnvToConfig(envString);

          // Filter out empty string values as they are skipped during parsing
          const nonEmptyConfig = Object.fromEntries(
            Object.entries(config).filter(([_, v]) => v !== "")
          );

          expect(Object.keys(parsedConfig).length).toBe(
            Object.keys(nonEmptyConfig).length
          );
        }),
        { numRuns: 100 }
      );
    });

    it("should handle camelCase to SCREAMING_SNAKE_CASE conversion", () => {
      fc.assert(
        fc.property(
          fc.record({
            databaseUrl: stringValueArbitrary,
            redisUrl: stringValueArbitrary,
            jwtSecret: stringValueArbitrary,
            nodeEnv: stringValueArbitrary,
          }),
          (config) => {
            const envString = formatConfigToEnv(config);

            // Verify the env string contains SCREAMING_SNAKE_CASE keys
            expect(envString).toContain("DATABASE_URL=");
            expect(envString).toContain("REDIS_URL=");
            expect(envString).toContain("JWT_SECRET=");
            expect(envString).toContain("NODE_ENV=");

            // Verify round-trip
            const parsedConfig = parseEnvToConfig(envString);
            expect(parsedConfig.databaseUrl).toBe(config.databaseUrl);
            expect(parsedConfig.redisUrl).toBe(config.redisUrl);
            expect(parsedConfig.jwtSecret).toBe(config.jwtSecret);
            expect(parsedConfig.nodeEnv).toBe(config.nodeEnv);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Edge Cases and Boundary Conditions", () => {
    it("should handle configuration with single key-value pair", () => {
      fc.assert(
        fc.property(
          configKeyArbitrary,
          configValueArbitrary,
          (key, value) => {
            const config = { [key]: value };
            const envString = formatConfigToEnv(config);
            const parsedConfig = parseEnvToConfig(envString);

            expect(Object.keys(parsedConfig).length).toBe(1);
            expect(parsedConfig[key]).toBeDefined();
          }
        ),
        { numRuns: 50 }
      );
    });

    it("should handle configuration with maximum allowed keys", () => {
      fc.assert(
        fc.property(
          fc.dictionary(configKeyArbitrary, configValueArbitrary, {
            minKeys: 20,
            maxKeys: 20,
          }),
          (config) => {
            const envString = formatConfigToEnv(config);
            const parsedConfig = parseEnvToConfig(envString);

            expect(Object.keys(parsedConfig).length).toBeLessThanOrEqual(20);
          }
        ),
        { numRuns: 50 }
      );
    });

    it("should handle values with equals signs", () => {
      const config = {
        connectionString: "mysql://user:pass=word@localhost:3306/db",
        apiKey: "key=value=test",
      };

      const envString = formatConfigToEnv(config);
      const parsedConfig = parseEnvToConfig(envString);

      // The parser should handle the first = as the delimiter
      // and treat the rest as part of the value
      expect(parsedConfig.connectionString).toBeDefined();
      expect(parsedConfig.apiKey).toBeDefined();
    });

    it("should handle values with special characters", () => {
      const config = {
        password: "p@ssw0rd!#$%",
        apiEndpoint: "https://api.example.com/v1/endpoint?key=value",
      };

      const envString = formatConfigToEnv(config);
      const parsedConfig = parseEnvToConfig(envString);

      expect(parsedConfig.password).toBe(config.password);
      expect(parsedConfig.apiEndpoint).toBe(config.apiEndpoint);
    });
  });
});
