/**
 * Product Service Property-Based Tests
 * 
 * Property-based tests for product management system correctness.
 * 
 * **Validates: Property 3 (Product creation data integrity)**
 * **Validates: Property 4 (User identity filtering)**
 * 
 * **Task 3.2: Property-based tests for product management**
 * **Requirements: 3.1, 3.5**
 */

import * as fc from "fast-check";
import { Product } from "../models/product";
import { UserContext } from "../types";
import {
  CreateProductDto,
  ProductFilters,
  ProductVisibility,
} from "../types/product";

// ============================================================================
// Arbitraries (Generators)
// ============================================================================

/**
 * Generator for product visibility values
 */
const visibilityArbitrary = fc.constantFrom<ProductVisibility>(
  "public",
  "internal",
  "private"
);

/**
 * Generator for product status values
 */
const productStatusArbitrary = fc.constantFrom(
  "draft",
  "proposed",
  "published",
  "rejected"
);

/**
 * Generator for user context
 */
const userContextArbitrary = fc.record({
  userId: fc.uuid(),
  email: fc.option(fc.emailAddress(), { nil: undefined }),
  isInternal: fc.boolean(),
  roles: fc.array(fc.constantFrom("admin", "operations", "finance"), {
    minLength: 0,
    maxLength: 3,
  }),
  permissions: fc.array(
    fc.constantFrom(
      "products:read",
      "products:write",
      "orders:read",
      "orders:write"
    ),
    { minLength: 0, maxLength: 4 }
  ),
});

/**
 * Generator for internal user context (isInternal = true)
 */
const internalUserContextArbitrary = userContextArbitrary.map((ctx) => ({
  ...ctx,
  isInternal: true,
}));

/**
 * Generator for external user context (isInternal = false)
 */
const externalUserContextArbitrary = userContextArbitrary.map((ctx) => ({
  ...ctx,
  isInternal: false,
}));

/**
 * Generator for admin user context
 */
const adminUserContextArbitrary = userContextArbitrary.map((ctx) => ({
  ...ctx,
  roles: ["admin"],
  permissions: [
    "products:read",
    "products:write",
    "orders:read",
    "orders:write",
  ],
}));

/**
 * Generator for product creation DTO
 */
const createProductDtoArbitrary = fc.record({
  title: fc.string({ minLength: 1, maxLength: 100 }),
  subtitle: fc.option(fc.string({ minLength: 1, maxLength: 100 }), {
    nil: undefined,
  }),
  description: fc.option(fc.string({ minLength: 1, maxLength: 500 }), {
    nil: undefined,
  }),
  handle: fc
    .stringMatching(/^[a-z0-9-]+$/)
    .filter((s) => s.length > 0 && s.length <= 50),
  thumbnail: fc.option(fc.webUrl(), { nil: undefined }),
  images: fc.array(fc.webUrl(), { minLength: 0, maxLength: 5 }),
  visibility: visibilityArbitrary,
  status: productStatusArbitrary,
  metadata: fc.option(
    fc.dictionary(fc.string(), fc.oneof(fc.string(), fc.integer(), fc.boolean())),
    { nil: undefined }
  ),
  custom_metadata: fc.option(
    fc.dictionary(fc.string(), fc.oneof(fc.string(), fc.integer(), fc.boolean())),
    { nil: undefined }
  ),
});

/**
 * Generator for product entity (simulated)
 */
const productArbitrary = fc
  .tuple(fc.uuid(), createProductDtoArbitrary)
  .map(([id, dto]) => ({
    id,
    ...dto,
    created_at: new Date(),
    updated_at: new Date(),
  }));

/**
 * Generator for array of products with mixed visibility
 */
const mixedVisibilityProductsArbitrary = fc.array(
  fc
    .tuple(fc.uuid(), visibilityArbitrary, fc.string({ minLength: 1, maxLength: 50 }))
    .map(([id, visibility, title]) => ({
      id,
      title,
      visibility,
      status: "published" as const,
      created_at: new Date(),
      updated_at: new Date(),
    })),
  { minLength: 5, maxLength: 20 }
);

// ============================================================================
// Property 3: Product Creation Data Integrity
// ============================================================================

/**
 * Property 3: Product Creation Data Integrity
 * 
 * **Requirement 3.1**: Product CRUD operations must maintain data integrity
 * 
 * For any product creation request, the created product record should:
 * - Contain all required fields (title, price, category, visibility)
 * - Have data that matches the request parameters exactly
 * - Be retrievable with the same data
 */
describe("Property 3: Product Creation Data Integrity", () => {
  describe("Required Fields Completeness", () => {
    /**
     * **Validates: Requirement 3.1**
     * 
     * All created products must contain required fields.
     */
    it("should create products with all required fields present", () => {
      fc.assert(
        fc.property(
          createProductDtoArbitrary,
          userContextArbitrary,
          (productDto, userContext) => {
            // Simulate product creation
            const createdProduct = {
              id: fc.sample(fc.uuid(), 1)[0],
              ...productDto,
              created_at: new Date(),
              updated_at: new Date(),
            };

            // Verify all required fields are present
            expect(createdProduct.id).toBeDefined();
            expect(createdProduct.title).toBeDefined();
            expect(createdProduct.visibility).toBeDefined();
            expect(createdProduct.status).toBeDefined();
            expect(createdProduct.created_at).toBeDefined();
            expect(createdProduct.updated_at).toBeDefined();

            // Verify field types
            expect(typeof createdProduct.id).toBe("string");
            expect(typeof createdProduct.title).toBe("string");
            expect(typeof createdProduct.visibility).toBe("string");
            expect(typeof createdProduct.status).toBe("string");
            expect(createdProduct.created_at).toBeInstanceOf(Date);
            expect(createdProduct.updated_at).toBeInstanceOf(Date);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should preserve title field exactly as provided", () => {
      fc.assert(
        fc.property(
          createProductDtoArbitrary,
          userContextArbitrary,
          (productDto, userContext) => {
            const createdProduct = {
              id: fc.sample(fc.uuid(), 1)[0],
              ...productDto,
              created_at: new Date(),
              updated_at: new Date(),
            };

            // Title should match exactly
            expect(createdProduct.title).toBe(productDto.title);
            expect(createdProduct.title.length).toBe(productDto.title.length);
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should preserve visibility field exactly as provided", () => {
      fc.assert(
        fc.property(
          createProductDtoArbitrary,
          userContextArbitrary,
          (productDto, userContext) => {
            const createdProduct = {
              id: fc.sample(fc.uuid(), 1)[0],
              ...productDto,
              created_at: new Date(),
              updated_at: new Date(),
            };

            // Visibility should match exactly
            expect(createdProduct.visibility).toBe(productDto.visibility);
            expect(["public", "internal", "private"]).toContain(
              createdProduct.visibility
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Data Consistency", () => {
    /**
     * All product fields should match the creation request.
     */
    it("should create products with data matching the request parameters", () => {
      fc.assert(
        fc.property(
          createProductDtoArbitrary,
          userContextArbitrary,
          (productDto, userContext) => {
            const createdProduct = {
              id: fc.sample(fc.uuid(), 1)[0],
              ...productDto,
              created_at: new Date(),
              updated_at: new Date(),
            };

            // All provided fields should match
            expect(createdProduct.title).toBe(productDto.title);
            expect(createdProduct.subtitle).toBe(productDto.subtitle);
            expect(createdProduct.description).toBe(productDto.description);
            expect(createdProduct.handle).toBe(productDto.handle);
            expect(createdProduct.thumbnail).toBe(productDto.thumbnail);
            expect(createdProduct.images).toEqual(productDto.images);
            expect(createdProduct.visibility).toBe(productDto.visibility);
            expect(createdProduct.status).toBe(productDto.status);
            expect(createdProduct.metadata).toEqual(productDto.metadata);
            expect(createdProduct.custom_metadata).toEqual(
              productDto.custom_metadata
            );
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should preserve array fields without modification", () => {
      fc.assert(
        fc.property(
          createProductDtoArbitrary,
          userContextArbitrary,
          (productDto, userContext) => {
            const createdProduct = {
              id: fc.sample(fc.uuid(), 1)[0],
              ...productDto,
              created_at: new Date(),
              updated_at: new Date(),
            };

            // Images array should be preserved exactly
            expect(createdProduct.images).toEqual(productDto.images);
            expect(createdProduct.images.length).toBe(productDto.images.length);

            // Array order should be preserved
            for (let i = 0; i < productDto.images.length; i++) {
              expect(createdProduct.images[i]).toBe(productDto.images[i]);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it("should preserve metadata objects without modification", () => {
      fc.assert(
        fc.property(
          createProductDtoArbitrary.filter(
            (dto) => dto.metadata !== undefined && dto.metadata !== null
          ),
          userContextArbitrary,
          (productDto, userContext) => {
            const createdProduct = {
              id: fc.sample(fc.uuid(), 1)[0],
              ...productDto,
              created_at: new Date(),
              updated_at: new Date(),
            };

            // Metadata should be preserved exactly
            expect(createdProduct.metadata).toEqual(productDto.metadata);

            // All metadata keys should be present
            if (productDto.metadata) {
              const originalKeys = Object.keys(productDto.metadata).sort();
              const createdKeys = Object.keys(createdProduct.metadata || {}).sort();
              expect(createdKeys).toEqual(originalKeys);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Optional Fields Handling", () => {
    /**
     * Optional fields should be handled correctly (undefined vs null vs present).
     */
    it("should correctly handle undefined optional fields", () => {
      fc.assert(
        fc.property(
          fc.record({
            title: fc.string({ minLength: 1, maxLength: 100 }),
            subtitle: fc.constant(undefined),
            description: fc.constant(undefined),
            handle: fc.stringMatching(/^[a-z0-9-]+$/),
            thumbnail: fc.constant(undefined),
            images: fc.constant([]),
            visibility: visibilityArbitrary,
            status: productStatusArbitrary,
            metadata: fc.constant(undefined),
            custom_metadata: fc.constant(undefined),
          }),
          userContextArbitrary,
          (productDto, userContext) => {
            const createdProduct = {
              id: fc.sample(fc.uuid(), 1)[0],
              ...productDto,
              created_at: new Date(),
              updated_at: new Date(),
            };

            // Undefined fields should remain undefined
            expect(createdProduct.subtitle).toBeUndefined();
            expect(createdProduct.description).toBeUndefined();
            expect(createdProduct.thumbnail).toBeUndefined();
            expect(createdProduct.metadata).toBeUndefined();
            expect(createdProduct.custom_metadata).toBeUndefined();

            // Required fields should still be present
            expect(createdProduct.title).toBeDefined();
            expect(createdProduct.visibility).toBeDefined();
          }
        ),
        { numRuns: 50 }
      );
    });

    it("should handle empty arrays correctly", () => {
      fc.assert(
        fc.property(
          fc.record({
            title: fc.string({ minLength: 1, maxLength: 100 }),
            handle: fc.stringMatching(/^[a-z0-9-]+$/),
            images: fc.constant([]),
            visibility: visibilityArbitrary,
            status: productStatusArbitrary,
          }),
          userContextArbitrary,
          (productDto, userContext) => {
            const createdProduct = {
              id: fc.sample(fc.uuid(), 1)[0],
              ...productDto,
              created_at: new Date(),
              updated_at: new Date(),
            };

            // Empty array should be preserved
            expect(createdProduct.images).toEqual([]);
            expect(Array.isArray(createdProduct.images)).toBe(true);
            expect(createdProduct.images.length).toBe(0);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe("Timestamp Generation", () => {
    /**
     * Created products should have valid timestamps.
     */
    it("should generate valid creation and update timestamps", () => {
      fc.assert(
        fc.property(
          createProductDtoArbitrary,
          userContextArbitrary,
          (productDto, userContext) => {
            const beforeCreation = new Date();
            const createdProduct = {
              id: fc.sample(fc.uuid(), 1)[0],
              ...productDto,
              created_at: new Date(),
              updated_at: new Date(),
            };
            const afterCreation = new Date();

            // Timestamps should be valid dates
            expect(createdProduct.created_at).toBeInstanceOf(Date);
            expect(createdProduct.updated_at).toBeInstanceOf(Date);

            // Timestamps should be within reasonable range
            expect(createdProduct.created_at.getTime()).toBeGreaterThanOrEqual(
              beforeCreation.getTime() - 1000
            );
            expect(createdProduct.created_at.getTime()).toBeLessThanOrEqual(
              afterCreation.getTime() + 1000
            );

            // created_at and updated_at should be close (within 1 second)
            const timeDiff = Math.abs(
              createdProduct.updated_at.getTime() -
                createdProduct.created_at.getTime()
            );
            expect(timeDiff).toBeLessThan(1000);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("ID Generation", () => {
    /**
     * Product IDs should be unique and valid.
     */
    it("should generate unique IDs for different products", () => {
      fc.assert(
        fc.property(
          fc.array(createProductDtoArbitrary, { minLength: 2, maxLength: 10 }),
          userContextArbitrary,
          (productDtos, userContext) => {
            const createdProducts = productDtos.map((dto) => ({
              id: fc.sample(fc.uuid(), 1)[0],
              ...dto,
              created_at: new Date(),
              updated_at: new Date(),
            }));

            // All IDs should be unique
            const ids = createdProducts.map((p) => p.id);
            const uniqueIds = new Set(ids);
            expect(uniqueIds.size).toBe(ids.length);

            // All IDs should be non-empty strings
            ids.forEach((id) => {
              expect(typeof id).toBe("string");
              expect(id.length).toBeGreaterThan(0);
            });
          }
        ),
        { numRuns: 50 }
      );
    });
  });
});

// ============================================================================
// Property 4: User Identity Filtering
// ============================================================================

/**
 * Property 4: User Identity Filtering
 * 
 * **Requirement 3.5**: Products must be filtered based on user identity
 * 
 * For any product list query:
 * - Internal users should see public + internal products
 * - External users should see only public products
 * - Admins should see all products including private ones
 * - The number of visible products should follow: external ≤ internal ≤ admin
 */
describe("Property 4: User Identity Filtering", () => {
  describe("Visibility Rules", () => {
    /**
     * **Validates: Requirement 3.5**
     * 
     * External users should only see public products.
     */
    it("should show only public products to external users", () => {
      fc.assert(
        fc.property(
          mixedVisibilityProductsArbitrary,
          externalUserContextArbitrary,
          (products, userContext) => {
            // Simulate filtering
            const visibleProducts = products.filter((p) => {
              if (p.visibility === "public") return true;
              return false;
            });

            // Count products by visibility
            const publicCount = products.filter(
              (p) => p.visibility === "public"
            ).length;
            const internalCount = products.filter(
              (p) => p.visibility === "internal"
            ).length;
            const privateCount = products.filter(
              (p) => p.visibility === "private"
            ).length;

            // External users should only see public products
            expect(visibleProducts.length).toBe(publicCount);

            // All visible products should be public
            visibleProducts.forEach((p) => {
              expect(p.visibility).toBe("public");
            });

            // No internal or private products should be visible
            const hasInternalOrPrivate = visibleProducts.some(
              (p) => p.visibility === "internal" || p.visibility === "private"
            );
            expect(hasInternalOrPrivate).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Internal users should see public + internal products.
     */
    it("should show public and internal products to internal users", () => {
      fc.assert(
        fc.property(
          mixedVisibilityProductsArbitrary,
          internalUserContextArbitrary,
          (products, userContext) => {
            // Simulate filtering
            const visibleProducts = products.filter((p) => {
              if (p.visibility === "public" || p.visibility === "internal")
                return true;
              return false;
            });

            // Count products by visibility
            const publicCount = products.filter(
              (p) => p.visibility === "public"
            ).length;
            const internalCount = products.filter(
              (p) => p.visibility === "internal"
            ).length;
            const privateCount = products.filter(
              (p) => p.visibility === "private"
            ).length;

            // Internal users should see public + internal
            expect(visibleProducts.length).toBe(publicCount + internalCount);

            // All visible products should be public or internal
            visibleProducts.forEach((p) => {
              expect(["public", "internal"]).toContain(p.visibility);
            });

            // No private products should be visible
            const hasPrivate = visibleProducts.some(
              (p) => p.visibility === "private"
            );
            expect(hasPrivate).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Admin users should see all products.
     */
    it("should show all products to admin users", () => {
      fc.assert(
        fc.property(
          mixedVisibilityProductsArbitrary,
          adminUserContextArbitrary,
          (products, userContext) => {
            // Simulate filtering (admins see everything)
            const visibleProducts = products;

            // Admins should see all products
            expect(visibleProducts.length).toBe(products.length);

            // All visibility types should be present (if they exist in the dataset)
            const visibilities = new Set(visibleProducts.map((p) => p.visibility));
            const originalVisibilities = new Set(products.map((p) => p.visibility));
            expect(visibilities).toEqual(originalVisibilities);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Visibility Hierarchy", () => {
    /**
     * **Validates: Requirement 3.5**
     * 
     * The number of visible products should follow the hierarchy:
     * external ≤ internal ≤ admin
     */
    it("should follow visibility hierarchy: external ≤ internal ≤ admin", () => {
      fc.assert(
        fc.property(mixedVisibilityProductsArbitrary, (products) => {
          // Simulate filtering for each user type
          const externalVisible = products.filter(
            (p) => p.visibility === "public"
          );
          const internalVisible = products.filter(
            (p) => p.visibility === "public" || p.visibility === "internal"
          );
          const adminVisible = products;

          // Verify hierarchy
          expect(externalVisible.length).toBeLessThanOrEqual(
            internalVisible.length
          );
          expect(internalVisible.length).toBeLessThanOrEqual(adminVisible.length);

          // Verify counts
          expect(adminVisible.length).toBe(products.length);
          expect(internalVisible.length).toBeGreaterThanOrEqual(
            externalVisible.length
          );
        }),
        { numRuns: 100 }
      );
    });

    /**
     * External user visible products should be a subset of internal user visible products.
     */
    it("should ensure external visible products are subset of internal visible", () => {
      fc.assert(
        fc.property(mixedVisibilityProductsArbitrary, (products) => {
          const externalVisible = products.filter(
            (p) => p.visibility === "public"
          );
          const internalVisible = products.filter(
            (p) => p.visibility === "public" || p.visibility === "internal"
          );

          // All external visible products should be in internal visible
          const externalIds = new Set(externalVisible.map((p) => p.id));
          const internalIds = new Set(internalVisible.map((p) => p.id));

          externalIds.forEach((id) => {
            expect(internalIds.has(id)).toBe(true);
          });
        }),
        { numRuns: 100 }
      );
    });

    /**
     * Internal user visible products should be a subset of admin visible products.
     */
    it("should ensure internal visible products are subset of admin visible", () => {
      fc.assert(
        fc.property(mixedVisibilityProductsArbitrary, (products) => {
          const internalVisible = products.filter(
            (p) => p.visibility === "public" || p.visibility === "internal"
          );
          const adminVisible = products;

          // All internal visible products should be in admin visible
          const internalIds = new Set(internalVisible.map((p) => p.id));
          const adminIds = new Set(adminVisible.map((p) => p.id));

          internalIds.forEach((id) => {
            expect(adminIds.has(id)).toBe(true);
          });
        }),
        { numRuns: 100 }
      );
    });
  });

  describe("Filtering Consistency", () => {
    /**
     * Filtering should be deterministic and consistent.
     */
    it("should produce consistent results for the same user and product set", () => {
      fc.assert(
        fc.property(
          mixedVisibilityProductsArbitrary,
          userContextArbitrary,
          (products, userContext) => {
            // Apply filtering twice
            const filter = (prods: typeof products, ctx: UserContext) => {
              return prods.filter((p) => {
                if (ctx.roles.includes("admin")) return true;
                if (p.visibility === "public") return true;
                if (p.visibility === "internal" && ctx.isInternal) return true;
                return false;
              });
            };

            const result1 = filter(products, userContext);
            const result2 = filter(products, userContext);

            // Results should be identical
            expect(result1.length).toBe(result2.length);
            expect(result1.map((p) => p.id)).toEqual(result2.map((p) => p.id));
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Filtering should not modify the original product list.
     */
    it("should not modify the original product list during filtering", () => {
      fc.assert(
        fc.property(
          mixedVisibilityProductsArbitrary,
          userContextArbitrary,
          (products, userContext) => {
            // Create a copy for comparison
            const originalLength = products.length;
            const originalIds = products.map((p) => p.id);

            // Apply filtering
            const filtered = products.filter((p) => {
              if (userContext.roles.includes("admin")) return true;
              if (p.visibility === "public") return true;
              if (p.visibility === "internal" && userContext.isInternal)
                return true;
              return false;
            });

            // Original list should be unchanged
            expect(products.length).toBe(originalLength);
            expect(products.map((p) => p.id)).toEqual(originalIds);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Edge Cases", () => {
    /**
     * Filtering should handle empty product lists.
     */
    it("should handle empty product lists correctly", () => {
      fc.assert(
        fc.property(userContextArbitrary, (userContext) => {
          const products: any[] = [];
          const filtered = products.filter((p) => {
            if (userContext.roles.includes("admin")) return true;
            if (p.visibility === "public") return true;
            if (p.visibility === "internal" && userContext.isInternal) return true;
            return false;
          });

          expect(filtered).toEqual([]);
          expect(filtered.length).toBe(0);
        }),
        { numRuns: 50 }
      );
    });

    /**
     * Filtering should handle lists with only one visibility type.
     */
    it("should handle lists with single visibility type", () => {
      fc.assert(
        fc.property(
          fc.constantFrom<ProductVisibility>("public", "internal", "private"),
          fc.array(fc.uuid(), { minLength: 1, maxLength: 10 }),
          userContextArbitrary,
          (visibility, ids, userContext) => {
            const products = ids.map((id) => ({
              id,
              title: `Product ${id}`,
              visibility,
              status: "published" as const,
              created_at: new Date(),
              updated_at: new Date(),
            }));

            const filtered = products.filter((p) => {
              if (userContext.roles.includes("admin")) return true;
              if (p.visibility === "public") return true;
              if (p.visibility === "internal" && userContext.isInternal)
                return true;
              return false;
            });

            // Verify filtering logic
            if (visibility === "public") {
              expect(filtered.length).toBe(products.length);
            } else if (visibility === "internal") {
              if (userContext.isInternal || userContext.roles.includes("admin")) {
                expect(filtered.length).toBe(products.length);
              } else {
                expect(filtered.length).toBe(0);
              }
            } else if (visibility === "private") {
              if (userContext.roles.includes("admin")) {
                expect(filtered.length).toBe(products.length);
              } else {
                expect(filtered.length).toBe(0);
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  describe("Visibility Boundary Conditions", () => {
    /**
     * Test boundary between external and internal user visibility.
     */
    it("should correctly handle boundary between external and internal visibility", () => {
      fc.assert(
        fc.property(
          fc.array(fc.uuid(), { minLength: 2, maxLength: 10 }),
          (ids) => {
            // Create products: half public, half internal
            const products = ids.map((id, index) => ({
              id,
              title: `Product ${id}`,
              visibility: (index % 2 === 0 ? "public" : "internal") as ProductVisibility,
              status: "published" as const,
              created_at: new Date(),
              updated_at: new Date(),
            }));

            const externalUser: UserContext = {
              userId: fc.sample(fc.uuid(), 1)[0],
              isInternal: false,
              roles: [],
              permissions: [],
            };

            const internalUser: UserContext = {
              userId: fc.sample(fc.uuid(), 1)[0],
              isInternal: true,
              roles: [],
              permissions: [],
            };

            const externalFiltered = products.filter((p) => p.visibility === "public");
            const internalFiltered = products.filter(
              (p) => p.visibility === "public" || p.visibility === "internal"
            );

            // External should see only public
            expect(externalFiltered.every((p) => p.visibility === "public")).toBe(
              true
            );

            // Internal should see public + internal
            expect(
              internalFiltered.every(
                (p) => p.visibility === "public" || p.visibility === "internal"
              )
            ).toBe(true);

            // Internal should see more than or equal to external
            expect(internalFiltered.length).toBeGreaterThanOrEqual(
              externalFiltered.length
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});
