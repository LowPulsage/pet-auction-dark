/**
 * Notification helper — create in-app notifications and emit to socket rooms.
 */
import { db, notificationsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "./logger";
import type { Server } from "socket.io";

export type NotifyType =
  | "outbid"
  | "won"
  | "sold"
  | "listing_expired"
  | "listing_cancelled";

/** Shared io reference — set once at startup from index.ts */
let _io: Server | null = null;
export function setNotifyIO(io: Server) {
  _io = io;
}

export async function createNotification(opts: {
  username: string;
  type: NotifyType;
  message: string;
  petId?: number | null;
  auctionId?: number | null;
  amount?: number | null;
}) {
  try {
    const [user] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.username, opts.username));

    if (!user) return null;

    const [notif] = await db
      .insert(notificationsTable)
      .values({
        userId: user.id,
        type: opts.type,
        message: opts.message,
        petId: opts.petId ?? null,
        auctionId: opts.auctionId ?? null,
        amount: opts.amount != null ? String(opts.amount) : null,
      })
      .returning();

    if (_io) {
      _io.to(`user:${user.id}`).emit("notification", notif);
    }

    return notif;
  } catch (err) {
    logger.error({ err, username: opts.username, type: opts.type }, "Failed to create notification");
    return null;
  }
}
