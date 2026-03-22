import { Router, type IRouter, type Request, type Response } from "express";
import { db, usersTable, petsTable, auctionsTable } from "@workspace/db";
import { eq, and, sql, desc } from "drizzle-orm";
import { io } from "../index";

const router: IRouter = Router();

const MEDICINE_COST = 15;
const FOOD_COST = 10;
const HEAL_AMOUNT = 25;
const FEED_AMOUNT = 25;

async function getOwnershipContext(req: Request, res: Response, petId: number) {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }

  const [pet] = await db.select().from(petsTable).where(eq(petsTable.id, petId));
  if (!pet) {
    res.status(404).json({ error: "Pet not found" });
    return null;
  }

  const [auction] = await db
    .select()
    .from(auctionsTable)
    .where(eq(auctionsTable.petId, petId))
    .orderBy(desc(auctionsTable.createdAt))
    .limit(1);

  if (!auction || auction.status !== "ended") {
    res.status(400).json({ error: "Pet must be from a concluded auction" });
    return null;
  }

  // Owner = winner OR seller who got the pet back (expired/cancelled with no winner)
  const isOwner =
    auction.currentBidder === req.user.username ||
    (auction.currentBidder == null && auction.seller === req.user.username);

  if (!isOwner) {
    res.status(403).json({ error: "Only the pet owner can care for this pet" });
    return null;
  }

  const [user] = await db
    .select({ balance: usersTable.balance })
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return null;
  }

  return { pet, auction, balance: parseFloat(user.balance ?? "0") };
}

router.post("/pets/:id/heal", async (req: Request, res: Response) => {
  try {
    const petId = Number(req.params.id);
    const ctx = await getOwnershipContext(req, res, petId);
    if (!ctx) return;

    const { pet } = ctx;

    const result = await db.transaction(async (tx) => {
      const [user] = await tx
        .select({ balance: usersTable.balance })
        .from(usersTable)
        .where(eq(usersTable.id, req.user.id))
        .for("update");

      const balance = parseFloat(user?.balance ?? "0");
      if (balance < MEDICINE_COST) return null;

      const [updatedUser] = await tx
        .update(usersTable)
        .set({ balance: sql`${usersTable.balance} - ${MEDICINE_COST.toFixed(2)}` })
        .where(eq(usersTable.id, req.user.id))
        .returning({ balance: usersTable.balance });

      const newHealth = Math.min(100, pet.health + HEAL_AMOUNT);
      await tx.update(petsTable).set({ health: newHealth }).where(eq(petsTable.id, petId));

      const [updatedPet] = await tx.select().from(petsTable).where(eq(petsTable.id, petId));
      return { updatedPet, newBalance: parseFloat(updatedUser.balance ?? "0") };
    });

    if (!result) {
      res.status(402).json({ error: "Insufficient funds. Medicine costs $" + MEDICINE_COST });
      return;
    }

    io.emit("stats_update", {
      petId,
      health: result.updatedPet.health,
      energy: result.updatedPet.energy,
      rarity: result.updatedPet.rarity,
    });

    res.json({ success: true, newHealth: result.updatedPet.health, newBalance: result.newBalance });
  } catch (err) {
    req.log.error({ err }, "Failed to heal pet");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/pets/:id/feed", async (req: Request, res: Response) => {
  try {
    const petId = Number(req.params.id);
    const ctx = await getOwnershipContext(req, res, petId);
    if (!ctx) return;

    const { pet } = ctx;

    const result = await db.transaction(async (tx) => {
      const [user] = await tx
        .select({ balance: usersTable.balance })
        .from(usersTable)
        .where(eq(usersTable.id, req.user.id))
        .for("update");

      const balance = parseFloat(user?.balance ?? "0");
      if (balance < FOOD_COST) return null;

      const [updatedUser] = await tx
        .update(usersTable)
        .set({ balance: sql`${usersTable.balance} - ${FOOD_COST.toFixed(2)}` })
        .where(eq(usersTable.id, req.user.id))
        .returning({ balance: usersTable.balance });

      const newEnergy = Math.min(100, pet.energy + FEED_AMOUNT);
      await tx.update(petsTable).set({ energy: newEnergy }).where(eq(petsTable.id, petId));

      const [updatedPet] = await tx.select().from(petsTable).where(eq(petsTable.id, petId));
      return { updatedPet, newBalance: parseFloat(updatedUser.balance ?? "0") };
    });

    if (!result) {
      res.status(402).json({ error: "Insufficient funds. Food costs $" + FOOD_COST });
      return;
    }

    io.emit("stats_update", {
      petId,
      health: result.updatedPet.health,
      energy: result.updatedPet.energy,
      rarity: result.updatedPet.rarity,
    });

    res.json({ success: true, newEnergy: result.updatedPet.energy, newBalance: result.newBalance });
  } catch (err) {
    req.log.error({ err }, "Failed to feed pet");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/pets/:id/mode", async (req: Request, res: Response) => {
  try {
    const petId = Number(req.params.id);
    const { mode } = req.body ?? {};

    if (mode !== "duty" && mode !== "rest") {
      res.status(400).json({ error: "Mode must be 'duty' or 'rest'" });
      return;
    }

    const ctx = await getOwnershipContext(req, res, petId);
    if (!ctx) return;

    await db.update(petsTable).set({ mode }).where(eq(petsTable.id, petId));

    io.emit("pet_mode_changed", { petId, mode });

    res.json({ ok: true, mode });
  } catch (err) {
    req.log.error({ err }, "Failed to change pet mode");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
