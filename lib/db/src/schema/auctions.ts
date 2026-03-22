import { pgTable, serial, integer, real, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { petsTable } from "./pets";
import { usersTable } from "./auth";

export const auctionStatusEnum = pgEnum("auction_status", ["active", "ended", "recovering", "preparing"]);

export const auctionsTable = pgTable("auctions", {
  id: serial("id").primaryKey(),
  petId: integer("pet_id").notNull().references(() => petsTable.id),
  startingPrice: real("starting_price").notNull().default(1),
  currentBid: real("current_bid"),
  currentBidder: text("current_bidder"),
  buyNowPrice: real("buy_now_price"),
  status: auctionStatusEnum("status").notNull().default("active"),
  endsAt: timestamp("ends_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  seller: text("seller").references(() => usersTable.username, { onDelete: "set null", onUpdate: "cascade" }),
});

export const insertAuctionSchema = createInsertSchema(auctionsTable).omit({ id: true, createdAt: true });
export type InsertAuction = z.infer<typeof insertAuctionSchema>;
export type Auction = typeof auctionsTable.$inferSelect;
