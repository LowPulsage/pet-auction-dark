import { Router, type IRouter } from "express";
import { db, notificationsTable, usersTable } from "@workspace/db";
import { eq, and, desc, count } from "drizzle-orm";

const router: IRouter = Router();

/**
 * GET /notifications
 * List all notifications for the authenticated user (newest first).
 */
router.get("/notifications", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const userId = req.user!.id;

    const notifications = await db
      .select()
      .from(notificationsTable)
      .where(eq(notificationsTable.userId, userId))
      .orderBy(desc(notificationsTable.createdAt))
      .limit(50);

    const [{ unread }] = await db
      .select({ unread: count() })
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.userId, userId),
          eq(notificationsTable.read, false)
        )
      );

    res.json({ notifications, unread: Number(unread) });
  } catch (err) {
    req.log.error({ err }, "Failed to load notifications");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * PATCH /notifications/read-all
 * Mark all notifications as read.
 */
router.patch("/notifications/read-all", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const userId = req.user!.id;

    await db
      .update(notificationsTable)
      .set({ read: true })
      .where(
        and(
          eq(notificationsTable.userId, userId),
          eq(notificationsTable.read, false)
        )
      );

    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to mark notifications as read");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * DELETE /notifications/:id
 * Delete a single notification.
 */
router.delete("/notifications/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const userId = req.user!.id;
    const notifId = parseInt(req.params.id, 10);

    if (isNaN(notifId)) {
      res.status(400).json({ error: "Invalid notification id" });
      return;
    }

    await db
      .delete(notificationsTable)
      .where(
        and(
          eq(notificationsTable.id, notifId),
          eq(notificationsTable.userId, userId)
        )
      );

    res.json({ success: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete notification");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
