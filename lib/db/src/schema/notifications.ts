import { pgTable, serial, integer, text, boolean, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { usersTable } from "./auth";
import { petsTable } from "./pets";
import { auctionsTable } from "./auctions";

export const notificationTypeEnum = pgEnum("notification_type", [
  "outbid",
  "won",
  "sold",
  "listing_expired",
  "listing_cancelled",
]);

export const notificationsTable = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  type: notificationTypeEnum("type").notNull(),
  message: text("message").notNull(),
  petId: integer("pet_id").references(() => petsTable.id, { onDelete: "set null" }),
  auctionId: integer("auction_id").references(() => auctionsTable.id, { onDelete: "set null" }),
  amount: text("amount"),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Notification = typeof notificationsTable.$inferSelect;
