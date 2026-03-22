import { pgTable, serial, text, real, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const petsTable = pgTable("pets", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  species: text("species").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url"),
  health: real("health").notNull().default(100),
  energy: real("energy").notNull().default(100),
  rarity: real("rarity").notNull().default(50),
  mode: text("mode").notNull().default("duty"),
  // Lifecycle parameters
  age: real("age").notNull().default(0),
  lifespan: real("lifespan").notNull().default(10),
  desirability: real("desirability").notNull().default(5),
  maintenanceCost: real("maintenance_cost").notNull().default(10),
  baseValue: real("base_value").notNull().default(100),
  // Supply tracking
  supplyLimit: integer("supply_limit").notNull().default(3),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPetSchema = createInsertSchema(petsTable).omit({ id: true, createdAt: true });
export type InsertPet = z.infer<typeof insertPetSchema>;
export type Pet = typeof petsTable.$inferSelect;
