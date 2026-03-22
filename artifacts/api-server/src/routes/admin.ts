import { Router, type IRouter, type Request, type Response } from "express";
import { db, usersTable, petsTable, auctionsTable, bidsTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";
import { io } from "../index";

const router: IRouter = Router();

function requireAdmin(req: Request, res: Response): boolean {
  if (!req.isAuthenticated() || !req.user.isAdmin) {
    res.status(403).json({ error: "Admin access required" });
    return false;
  }
  return true;
}

router.get("/admin/users", async (req: Request, res: Response) => {
  if (!requireAdmin(req, res)) return;
  const users = await db.select({
    id: usersTable.id,
    username: usersTable.username,
    name: usersTable.name,
    isAdmin: usersTable.isAdmin,
    createdAt: usersTable.createdAt,
  }).from(usersTable);
  res.json(users);
});

router.patch("/admin/users/:id/toggle-admin", async (req: Request, res: Response) => {
  if (!requireAdmin(req, res)) return;
  const id = Number(req.params.id);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  const [updated] = await db.update(usersTable).set({ isAdmin: !user.isAdmin }).where(eq(usersTable.id, id)).returning();
  res.json({ id: updated.id, username: updated.username, name: updated.name, isAdmin: updated.isAdmin });
});

router.post("/admin/pets", async (req: Request, res: Response) => {
  if (!requireAdmin(req, res)) return;

  const {
    name, species, description,
    imageUrl,
    health = 100, energy = 100, rarity = 50,
    // Lifecycle params
    lifespan = 10,
    desirability = 5,
    maintenanceCost = 10,
    baseValue = 100,
    supplyLimit = 3,
    // Auction params
    startingPrice = 10, durationMinutes = 3, buyNowPrice,
  } = req.body;

  if (!name || !species || !description) {
    res.status(400).json({ error: "name, species and description are required" });
    return;
  }

  // Supply limit check: count existing pets of this species
  const [supplyRow] = await db
    .select({ cnt: count() })
    .from(petsTable)
    .where(eq(petsTable.species, species));

  const currentCount = Number(supplyRow?.cnt ?? 0);
  if (currentCount >= supplyLimit) {
    res.status(409).json({
      error: `Supply limit reached: ${currentCount}/${supplyLimit} pets of species "${species}" already exist`
    });
    return;
  }

  const [pet] = await db.insert(petsTable).values({
    name, species, description,
    imageUrl: imageUrl || null,
    health, energy, rarity,
    age: 0,
    lifespan: Number(lifespan),
    desirability: Number(desirability),
    maintenanceCost: Number(maintenanceCost),
    baseValue: Number(baseValue),
    supplyLimit: Number(supplyLimit),
  }).returning();

  const endsAt = new Date(Date.now() + Number(durationMinutes) * 60 * 1000);
  const buyNow = buyNowPrice ? Number(buyNowPrice) : null;
  const [auction] = await db.insert(auctionsTable).values({
    petId: pet.id, startingPrice, buyNowPrice: buyNow, endsAt, status: "active"
  }).returning();

  io.emit("auction_started", { auctionId: auction.id, petId: pet.id });

  res.status(201).json({ pet, auction });
});

router.delete("/admin/pets/:id", async (req: Request, res: Response) => {
  if (!requireAdmin(req, res)) return;
  const id = Number(req.params.id);
  const [auction] = await db.select().from(auctionsTable).where(eq(auctionsTable.petId, id));
  if (auction) {
    await db.delete(bidsTable).where(eq(bidsTable.auctionId, auction.id));
    await db.delete(auctionsTable).where(eq(auctionsTable.petId, id));
  }
  await db.delete(petsTable).where(eq(petsTable.id, id));
  io.emit("pet_deleted", { petId: id });
  res.json({ success: true });
});

router.post("/admin/auctions/:id/end", async (req: Request, res: Response) => {
  if (!requireAdmin(req, res)) return;
  const id = Number(req.params.id);
  const [auction] = await db.select().from(auctionsTable).where(eq(auctionsTable.id, id));
  if (!auction) { res.status(404).json({ error: "Auction not found" }); return; }
  const [updated] = await db.update(auctionsTable).set({ status: "ended" }).where(eq(auctionsTable.id, id)).returning();
  io.emit("auction_ended", { auctionId: id, petId: updated.petId });
  res.json(updated);
});

export default router;
