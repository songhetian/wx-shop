/**
 * Notification Cron Job Routes
 * 
 * Endpoints for triggering scheduled notification tasks
 * These should be called by a cron scheduler (e.g., system cron, Kubernetes CronJob)
 * 
 * **Validates: Requirement 13.4**
 */

import { Router } from "express";
import { NotificationSchedulerService } from "../../../../services/notification-scheduler.service";

const router = Router();

/**
 * POST /admin/notifications/cron/coupon-expiry-reminders
 * Trigger coupon expiry reminder job
 * 
 * This endpoint should be called daily by a cron scheduler
 */
router.post("/coupon-expiry-reminders", async (req, res) => {
  try {
    const notificationSchedulerService: NotificationSchedulerService = req.scope.resolve(
      "notificationSchedulerService"
    );

    console.log("Starting coupon expiry reminder job...");
    await notificationSchedulerService.sendCouponExpiryReminders();

    res.json({
      success: true,
      message: "Coupon expiry reminders sent successfully",
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    console.error("Failed to send coupon expiry reminders:", error);
    res.status(500).json({
      success: false,
      error: "Failed to send coupon expiry reminders",
      message: (error as Error).message,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * POST /admin/notifications/cron/clear-old-notifications
 * Clear old notifications (older than 30 days)
 * 
 * This endpoint should be called weekly by a cron scheduler
 */
router.post("/clear-old-notifications", async (req, res) => {
  try {
    const notificationSchedulerService: NotificationSchedulerService = req.scope.resolve(
      "notificationSchedulerService"
    );

    console.log("Starting clear old notifications job...");
    await notificationSchedulerService.clearOldNotifications();

    res.json({
      success: true,
      message: "Old notifications cleared successfully",
      timestamp: new Date().toISOString(),
    });
  } catch (error: unknown) {
    console.error("Failed to clear old notifications:", error);
    res.status(500).json({
      success: false,
      error: "Failed to clear old notifications",
      message: (error as Error).message,
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
