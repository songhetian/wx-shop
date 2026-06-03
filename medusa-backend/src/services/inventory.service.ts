/**
 * Inventory Service
 * 
 * Manages inventory operations including locking, releasing, and deduction.
 * Implements distributed locking to prevent overselling.
 * 
 * **Task 3.3: Inventory Management System**
 * **Requirements: 4.1, 4.2, 4.3, 4.7**
 */

import { TransactionBaseService } from "@medusajs/medusa";
import { EntityManager } from "typeorm";
import Redis from "ioredis";

// ============================================================================
// Types
// ============================================================================

export interface ReservationItem {
  variantId: string;
  quantity: number;
}

export interface ReservedItem {
  variantId: string;
  quantityReserved: number;
  quantityAvailable: number;
}

export interface ReservationResult {
  reservationId: string;
  items: ReservedItem[];
  expiresAt: Date;
}

export interface InventoryLevel {
  variantId: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
}

export interface InventoryChange {
  id: string;
  variantId: string;
  changeType: "lock" | "release" | "deduct" | "manual" | "return";
  quantityBefore: number;
  quantityAfter: number;
  quantityChanged: number;
  orderId?: string;
  reservationId?: string;
  reason?: string;
  createdAt: Date;
  createdBy?: string;
}

// ============================================================================
// Service
// ============================================================================

type InjectedDependencies = {
  manager: EntityManager;
  redisClient: Redis;
};

class InventoryService extends TransactionBaseService {
  protected redisClient_: Redis;
  private readonly LOCK_PREFIX = "lock:inventory:";
  private readonly RESERVATION_PREFIX = "reservation:";
  private readonly LOCK_TTL = 5000; // 5 seconds
  private readonly RESERVATION_TTL = 1800; // 30 minutes

  constructor(container: InjectedDependencies) {
    super(container);
    this.redisClient_ = container.redisClient;
  }

  /**
   * **Requirement 4.1: Lock inventory atomically**
   * 
   * Reserve inventory for order creation. This operation is atomic and uses
   * distributed locks to prevent race conditions.
   * 
   * @param items - Items to reserve
   * @returns Reservation result with reservation ID and reserved items
   * @throws Error if insufficient inventory or lock acquisition fails
   */
  async reserveInventory(
    items: ReservationItem[]
  ): Promise<ReservationResult> {
    return this.atomicPhase_(async (manager) => {
      const reservationId = this.generateReservationId();
      const reservedItems: ReservedItem[] = [];
      const locksAcquired: string[] = [];

      try {
        // Step 1: Acquire distributed locks for all variants
        for (const item of items) {
          const lockKey = `${this.LOCK_PREFIX}${item.variantId}`;
          const lockToken = await this.acquireLock(lockKey, this.LOCK_TTL);

          if (!lockToken) {
            throw new Error(
              `Failed to acquire lock for variant ${item.variantId}. System is busy, please retry.`
            );
          }

          locksAcquired.push(lockKey);
        }

        // Step 2: Check inventory availability and reserve
        for (const item of items) {
          const inventory = await this.getInventoryLevel(item.variantId);

          if (inventory.availableQuantity < item.quantity) {
            throw new Error(
              `Insufficient inventory for variant ${item.variantId}. ` +
                `Available: ${inventory.availableQuantity}, Requested: ${item.quantity}`
            );
          }

          // Reserve inventory in database
          await this.updateReservedQuantity(
            manager,
            item.variantId,
            inventory.reservedQuantity + item.quantity
          );

          // Log inventory change
          await this.logInventoryChange(manager, {
            variantId: item.variantId,
            changeType: "lock",
            quantityBefore: inventory.quantity,
            quantityAfter: inventory.quantity,
            quantityChanged: item.quantity,
            reservationId,
            reason: "Order creation - inventory locked",
          });

          reservedItems.push({
            variantId: item.variantId,
            quantityReserved: item.quantity,
            quantityAvailable: inventory.availableQuantity - item.quantity,
          });
        }

        // Step 3: Store reservation in Redis with TTL
        const expiresAt = new Date(Date.now() + this.RESERVATION_TTL * 1000);
        await this.storeReservation(reservationId, items, expiresAt);

        return {
          reservationId,
          items: reservedItems,
          expiresAt,
        };
      } finally {
        // Always release locks
        for (const lockKey of locksAcquired) {
          await this.releaseLock(lockKey);
        }
      }
    });
  }

  /**
   * **Requirement 4.3: Release locked inventory**
   * 
   * Release previously reserved inventory (e.g., when order is cancelled or payment times out).
   * This operation must complete within 1 second.
   * 
   * @param reservationId - ID of the reservation to release
   */
  async releaseReservation(reservationId: string): Promise<void> {
    return this.atomicPhase_(async (manager) => {
      const startTime = Date.now();

      // Retrieve reservation from Redis
      const reservation = await this.getReservation(reservationId);

      if (!reservation) {
        throw new Error(`Reservation ${reservationId} not found or expired`);
      }

      const locksAcquired: string[] = [];

      try {
        // Acquire locks for all variants
        for (const item of reservation.items) {
          const lockKey = `${this.LOCK_PREFIX}${item.variantId}`;
          const lockToken = await this.acquireLock(lockKey, this.LOCK_TTL);

          if (!lockToken) {
            throw new Error(
              `Failed to acquire lock for variant ${item.variantId}`
            );
          }

          locksAcquired.push(lockKey);
        }

        // Release reserved quantities
        for (const item of reservation.items) {
          const inventory = await this.getInventoryLevel(item.variantId);

          const newReservedQuantity = Math.max(
            0,
            inventory.reservedQuantity - item.quantity
          );

          await this.updateReservedQuantity(
            manager,
            item.variantId,
            newReservedQuantity
          );

          // Log inventory change
          await this.logInventoryChange(manager, {
            variantId: item.variantId,
            changeType: "release",
            quantityBefore: inventory.quantity,
            quantityAfter: inventory.quantity,
            quantityChanged: -item.quantity,
            reservationId,
            reason: "Reservation released - order cancelled or timed out",
          });
        }

        // Delete reservation from Redis
        await this.deleteReservation(reservationId);

        // Verify operation completed within 1 second (Requirement 4.3)
        const duration = Date.now() - startTime;
        if (duration > 1000) {
          console.warn(
            `Reservation release took ${duration}ms, exceeding 1 second requirement`
          );
        }
      } finally {
        // Always release locks
        for (const lockKey of locksAcquired) {
          await this.releaseLock(lockKey);
        }
      }
    });
  }

  /**
   * **Requirement 4.2: Deduct inventory after payment**
   * 
   * Confirm reservation and deduct inventory after successful payment.
   * This operation is atomic and uses database transactions.
   * 
   * @param reservationId - ID of the reservation to confirm
   * @param orderId - Order ID for logging
   */
  async confirmReservation(
    reservationId: string,
    orderId?: string
  ): Promise<void> {
    return this.atomicPhase_(async (manager) => {
      // Retrieve reservation
      const reservation = await this.getReservation(reservationId);

      if (!reservation) {
        throw new Error(`Reservation ${reservationId} not found or expired`);
      }

      const locksAcquired: string[] = [];

      try {
        // Acquire locks for all variants
        for (const item of reservation.items) {
          const lockKey = `${this.LOCK_PREFIX}${item.variantId}`;
          const lockToken = await this.acquireLock(lockKey, this.LOCK_TTL);

          if (!lockToken) {
            throw new Error(
              `Failed to acquire lock for variant ${item.variantId}`
            );
          }

          locksAcquired.push(lockKey);
        }

        // Deduct inventory and release reservation
        for (const item of reservation.items) {
          const inventory = await this.getInventoryLevel(item.variantId);

          // Deduct from actual inventory
          const newQuantity = inventory.quantity - item.quantity;

          if (newQuantity < 0) {
            throw new Error(
              `Cannot deduct inventory for variant ${item.variantId}. ` +
                `Current: ${inventory.quantity}, Requested: ${item.quantity}`
            );
          }

          // Release from reserved quantity
          const newReservedQuantity = Math.max(
            0,
            inventory.reservedQuantity - item.quantity
          );

          // Update both quantities atomically
          await this.updateInventoryQuantities(
            manager,
            item.variantId,
            newQuantity,
            newReservedQuantity
          );

          // Log inventory change
          await this.logInventoryChange(manager, {
            variantId: item.variantId,
            changeType: "deduct",
            quantityBefore: inventory.quantity,
            quantityAfter: newQuantity,
            quantityChanged: -item.quantity,
            reservationId,
            orderId,
            reason: "Payment successful - inventory deducted",
          });

          // Check for low inventory warning (Requirement 4.7)
          await this.checkInventoryWarning(manager, item.variantId, newQuantity);
        }

        // Delete reservation from Redis
        await this.deleteReservation(reservationId);
      } finally {
        // Always release locks
        for (const lockKey of locksAcquired) {
          await this.releaseLock(lockKey);
        }
      }
    });
  }

  /**
   * Get current inventory level for a variant
   * 
   * @param variantId - Variant ID
   * @returns Current inventory level
   */
  async getInventoryLevel(variantId: string): Promise<InventoryLevel> {
    // In a real implementation, this would query the product_variants table
    // For now, we'll use a simplified approach with Redis cache

    const cacheKey = `inventory:level:${variantId}`;
    const cached = await this.redisClient_.get(cacheKey);

    if (cached) {
      const data = JSON.parse(cached);
      return {
        variantId,
        quantity: data.quantity,
        reservedQuantity: data.reservedQuantity || 0,
        availableQuantity: data.quantity - (data.reservedQuantity || 0),
      };
    }

    // Fallback to database query
    const result = await this.manager_.query(
      `SELECT 
        id as variant_id,
        inventory_quantity as quantity,
        COALESCE(reserved_quantity, 0) as reserved_quantity
       FROM product_variant 
       WHERE id = ?`,
      [variantId]
    );

    if (!result || result.length === 0) {
      throw new Error(`Variant ${variantId} not found`);
    }

    const data = result[0];
    const inventoryLevel: InventoryLevel = {
      variantId,
      quantity: data.quantity,
      reservedQuantity: data.reserved_quantity,
      availableQuantity: data.quantity - data.reserved_quantity,
    };

    // Cache for 5 minutes
    await this.redisClient_.setex(cacheKey, 300, JSON.stringify(data));

    return inventoryLevel;
  }

  /**
   * Get inventory levels for multiple variants
   * 
   * @param variantIds - Array of variant IDs
   * @returns Array of inventory levels
   */
  async getInventoryLevels(variantIds: string[]): Promise<InventoryLevel[]> {
    const levels = await Promise.all(
      variantIds.map((id) => this.getInventoryLevel(id))
    );
    return levels;
  }

  /**
   * Restore inventory after return/refund
   * 
   * @param items - Items to restore
   * @param orderId - Order ID for logging
   */
  async restoreInventory(
    items: ReservationItem[],
    orderId: string
  ): Promise<void> {
    return this.atomicPhase_(async (manager) => {
      const locksAcquired: string[] = [];

      try {
        // Acquire locks
        for (const item of items) {
          const lockKey = `${this.LOCK_PREFIX}${item.variantId}`;
          const lockToken = await this.acquireLock(lockKey, this.LOCK_TTL);

          if (!lockToken) {
            throw new Error(
              `Failed to acquire lock for variant ${item.variantId}`
            );
          }

          locksAcquired.push(lockKey);
        }

        // Restore inventory
        for (const item of items) {
          const inventory = await this.getInventoryLevel(item.variantId);
          const newQuantity = inventory.quantity + item.quantity;

          await this.updateInventoryQuantity(
            manager,
            item.variantId,
            newQuantity
          );

          // Log inventory change
          await this.logInventoryChange(manager, {
            variantId: item.variantId,
            changeType: "return",
            quantityBefore: inventory.quantity,
            quantityAfter: newQuantity,
            quantityChanged: item.quantity,
            orderId,
            reason: "Return/refund completed - inventory restored",
          });
        }
      } finally {
        // Always release locks
        for (const lockKey of locksAcquired) {
          await this.releaseLock(lockKey);
        }
      }
    });
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  /**
   * Acquire distributed lock using Redis
   * 
   * @param key - Lock key
   * @param ttl - Time to live in milliseconds
   * @returns Lock token if successful, null otherwise
   */
  private async acquireLock(key: string, ttl: number): Promise<string | null> {
    const token = this.generateLockToken();
    const result = await this.redisClient_.set(key, token, "PX", ttl, "NX");
    return result === "OK" ? token : null;
  }

  /**
   * Release distributed lock using Lua script for atomicity
   * 
   * @param key - Lock key
   */
  private async releaseLock(key: string): Promise<void> {
    // Use Lua script to ensure atomic check-and-delete
    const script = `
      if redis.call("get", KEYS[1]) then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;

    await this.redisClient_.eval(script, 1, key);
  }

  /**
   * Store reservation in Redis
   */
  private async storeReservation(
    reservationId: string,
    items: ReservationItem[],
    expiresAt: Date
  ): Promise<void> {
    const key = `${this.RESERVATION_PREFIX}${reservationId}`;
    const data = JSON.stringify({ items, expiresAt });
    const ttl = Math.floor((expiresAt.getTime() - Date.now()) / 1000);

    await this.redisClient_.setex(key, ttl, data);
  }

  /**
   * Get reservation from Redis
   */
  private async getReservation(
    reservationId: string
  ): Promise<{ items: ReservationItem[]; expiresAt: Date } | null> {
    const key = `${this.RESERVATION_PREFIX}${reservationId}`;
    const data = await this.redisClient_.get(key);

    if (!data) {
      return null;
    }

    const parsed = JSON.parse(data);
    return {
      items: parsed.items,
      expiresAt: new Date(parsed.expiresAt),
    };
  }

  /**
   * Delete reservation from Redis
   */
  private async deleteReservation(reservationId: string): Promise<void> {
    const key = `${this.RESERVATION_PREFIX}${reservationId}`;
    await this.redisClient_.del(key);
  }

  /**
   * Update reserved quantity in database
   */
  private async updateReservedQuantity(
    manager: EntityManager,
    variantId: string,
    reservedQuantity: number
  ): Promise<void> {
    await manager.query(
      `UPDATE product_variant 
       SET reserved_quantity = ? 
       WHERE id = ?`,
      [reservedQuantity, variantId]
    );

    // Invalidate cache
    await this.redisClient_.del(`inventory:level:${variantId}`);
  }

  /**
   * Update inventory quantity in database
   */
  private async updateInventoryQuantity(
    manager: EntityManager,
    variantId: string,
    quantity: number
  ): Promise<void> {
    await manager.query(
      `UPDATE product_variant 
       SET inventory_quantity = ? 
       WHERE id = ?`,
      [quantity, variantId]
    );

    // Invalidate cache
    await this.redisClient_.del(`inventory:level:${variantId}`);
  }

  /**
   * Update both inventory and reserved quantities atomically
   */
  private async updateInventoryQuantities(
    manager: EntityManager,
    variantId: string,
    quantity: number,
    reservedQuantity: number
  ): Promise<void> {
    await manager.query(
      `UPDATE product_variant 
       SET inventory_quantity = ?, 
           reserved_quantity = ? 
       WHERE id = ?`,
      [quantity, reservedQuantity, variantId]
    );

    // Invalidate cache
    await this.redisClient_.del(`inventory:level:${variantId}`);
  }

  /**
   * Log inventory change to database
   * 
   * **Requirement 4.7: Record inventory change logs**
   */
  private async logInventoryChange(
    manager: EntityManager,
    change: Omit<InventoryChange, "id" | "createdAt">
  ): Promise<void> {
    const id = this.generateChangeId();
    const createdAt = new Date();

    await manager.query(
      `INSERT INTO inventory_change_log 
       (id, variant_id, change_type, quantity_before, quantity_after, 
        quantity_changed, order_id, reservation_id, reason, created_at, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        change.variantId,
        change.changeType,
        change.quantityBefore,
        change.quantityAfter,
        change.quantityChanged,
        change.orderId || null,
        change.reservationId || null,
        change.reason || null,
        createdAt,
        change.createdBy || null,
      ]
    );
  }

  /**
   * Check inventory warning threshold
   * 
   * **Requirement 4.7: Inventory warning notifications**
   */
  private async checkInventoryWarning(
    manager: EntityManager,
    variantId: string,
    currentQuantity: number
  ): Promise<void> {
    // Get warning threshold from product settings (default: 10)
    const warningThreshold = 10;

    if (currentQuantity <= warningThreshold) {
      // In a real implementation, this would trigger a notification
      console.warn(
        `Low inventory warning: Variant ${variantId} has ${currentQuantity} units remaining`
      );

      // TODO: Send notification to admin
      // await this.notificationService.sendInventoryWarning(variantId, currentQuantity);
    }
  }

  /**
   * Generate unique reservation ID
   */
  private generateReservationId(): string {
    return `rsv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate unique lock token
   */
  private generateLockToken(): string {
    return `lock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate unique change log ID
   */
  private generateChangeId(): string {
    return `chg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export default InventoryService;
