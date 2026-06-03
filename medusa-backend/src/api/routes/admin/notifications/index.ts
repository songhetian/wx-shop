/**
 * Admin Notifications Routes
 * 
 * Provides endpoints for admin to view and manage system notifications
 * 
 * **Validates: Requirements 13.5, 13.6**
 */

import { Router } from "express";
import { NotificationSchedulerService } from "../../../../services/notification-scheduler.service";
import cronRoutes from "./cron";

export default (app: Router) => {
  const router = Router();
  app.use("/notifications", router);

  // Cron job routes
  router.use("/cron", cronRoutes);

  /**
   * GET /admin/notifications
   * Get all admin notifications with pagination
   */
  router.get("/", async (req, res) => {
    try {
      const notificationSchedulerService: NotificationSchedulerService = req.scope.resolve(
        "notificationSchedulerService"
      );

      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;
      const unreadOnly = req.query.unread_only === "true";

      const result = await notificationSchedulerService.getAdminNotifications({
        limit,
        offset,
        unreadOnly,
      });

      res.json({
        notifications: result.notifications,
        count: result.notifications.length,
        total: result.total,
        offset,
        limit,
      });
    } catch (error: unknown) {
      console.error("Failed to get admin notifications:", error);
      res.status(500).json({
        error: "Failed to get notifications",
        message: (error as Error).message,
      });
    }
  });

  /**
   * GET /admin/notifications/unread-count
   * Get count of unread notifications
   */
  router.get("/unread-count", async (req, res) => {
    try {
      const notificationSchedulerService: NotificationSchedulerService = req.scope.resolve(
        "notificationSchedulerService"
      );

      const count = await notificationSchedulerService.getUnreadCount();

      res.json({
        count,
      });
    } catch (error: unknown) {
      console.error("Failed to get unread count:", error);
      res.status(500).json({
        error: "Failed to get unread count",
        message: (error as Error).message,
      });
    }
  });

  /**
   * POST /admin/notifications/:id/read
   * Mark a notification as read
   */
  router.post("/:id/read", async (req, res) => {
    try {
      const notificationSchedulerService: NotificationSchedulerService = req.scope.resolve(
        "notificationSchedulerService"
      );

      const { id } = req.params;

      await notificationSchedulerService.markNotificationAsRead(id);

      res.json({
        success: true,
        message: "Notification marked as read",
      });
    } catch (error: unknown) {
      console.error("Failed to mark notification as read:", error);
      res.status(500).json({
        error: "Failed to mark notification as read",
        message: (error as Error).message,
      });
    }
  });

  /**
   * POST /admin/notifications/read-all
   * Mark all notifications as read
   */
  router.post("/read-all", async (req, res) => {
    try {
      const notificationSchedulerService: NotificationSchedulerService = req.scope.resolve(
        "notificationSchedulerService"
      );

      await notificationSchedulerService.markAllNotificationsAsRead();

      res.json({
        success: true,
        message: "All notifications marked as read",
      });
    } catch (error: unknown) {
      console.error("Failed to mark all notifications as read:", error);
      res.status(500).json({
        error: "Failed to mark all notifications as read",
        message: (error as Error).message,
      });
    }
  });

  return router;
};
