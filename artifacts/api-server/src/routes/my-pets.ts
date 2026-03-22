import { Router, type IRouter } from "express";
import { db, auctionsTable, petsTable } from "@workspace/db";
import { eq, and, desc, ne, isNotNull } from "drizzle-orm";
import { io } from "../index";

const router: IRouter = Router();

const LISTING_DURATION_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Determine the effective owner of a pet by looking at its most recent
 * ended auction overall. Rules:
 *  - If currentBidder is non-null → that bidder is the owner.
 *  - If currentBidder is null but seller is non-null → seller retains ownership
 *    (listing expired with no bids or was cancelled).
 *  - Otherwise → no owner.
 */
async function getPetOwner(petId: number): Promise<string | null> {
  const [latestEnded] = await db
    .select({
      currentBidder: auctionsTable.currentBidder,
      seller: auctionsTable.seller,
    })
    .from(auctionsTable)
    .where(and(eq(auctionsTable.petId, petId), eq(auctionsTable.status, "ended")))
    .orderBy(desc(auctionsTable.id))
    .limit(1);

  if (!latestEnded) return null;
  if (latestEnded.currentBidder) return latestEnded.currentBidder;
  if (latestEnded.seller) return latestEnded.seller;
  return null;
}

/**
 * GET /my-pets
 * Returns all pets owned by the authenticated user, with listing status.
 *
 * Ownership is derived from the most recent ended auction per pet:
 *   - winner (currentBidder) takes precedence.
 *   - if no winner and seller is set → seller retains ownership.
 */
router.get("/my-pets", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const username = req.user.username;

    // Fetch all pets and their latest ended auction in one pass.
    // We get all ended auctions, ordered newest-first, and pick the first per pet.
    const allEndedRows = await db
      .select({ auction: auctionsTable, pet: petsTable })
      .from(auctionsTable)
      .innerJoin(petsTable, eq(petsTable.id, auctionsTable.petId))
      .where(eq(auctionsTable.status, "ended"))
      .orderBy(desc(auctionsTable.id));

    // Latest ended auction per pet id
    const latestByPet = new Map<number, typeof allEndedRows[0]>();
    for (const row of allEndedRows) {
      if (!latestByPet.has(row.pet.id)) latestByPet.set(row.pet.id, row);
    }

    // Filter to pets owned by this user
    const ownedEntries = [...latestByPet.values()].filter(row => {
      const { currentBidder, seller } = row.auction;
      if (currentBidder) return currentBidder === username;
      if (seller) return seller === username;
      return false;
    });

    const result: {
      pet: typeof petsTable.$inferSelect;
      wonAuction: typeof auctionsTable.$inferSelect;
      listing: typeof auctionsTable.$inferSelect | null;
    }[] = [];

    for (const { pet, auction: wonAuction } of ownedEntries) {
      // Find active listing placed by this user for this pet
      const [activeListing] = await db
        .select()
        .from(auctionsTable)
        .where(
          and(
            eq(auctionsTable.petId, pet.id),
            eq(auctionsTable.seller, username),
            eq(auctionsTable.status, "active")
          )
        )
        .orderBy(desc(auctionsTable.id))
        .limit(1);

      result.push({
        pet,
        wonAuction,
        listing: activeListing ?? null,
      });
    }

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get my-pets");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * POST /my-pets/:petId/list
 * List an owned pet for sale.
 * Body: { startingPrice: number, buyNowPrice?: number, durationMinutes?: number }
 */
router.post("/my-pets/:petId/list", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const petId = Number(req.params.petId);
    if (isNaN(petId) || petId <= 0) {
      res.status(400).json({ error: "Invalid pet ID" });
      return;
    }

    const { startingPrice, buyNowPrice, durationMinutes } = req.body ?? {};

    if (
      typeof startingPrice !== "number" ||
      startingPrice <= 0 ||
      !isFinite(startingPrice)
    ) {
      res.status(400).json({ error: "startingPrice must be a positive number" });
      return;
    }

    if (buyNowPrice !== undefined && buyNowPrice !== null) {
      if (
        typeof buyNowPrice !== "number" ||
        buyNowPrice <= startingPrice ||
        !isFinite(buyNowPrice)
      ) {
        res.status(400).json({ error: "buyNowPrice must be greater than startingPrice" });
        return;
      }
    }

    const durationMs =
      typeof durationMinutes === "number" && durationMinutes > 0 && durationMinutes <= 60
        ? durationMinutes * 60 * 1000
        : LISTING_DURATION_MS;

    const username = req.user.username;

    const [pet] = await db.select().from(petsTable).where(eq(petsTable.id, petId));
    if (!pet) {
      res.status(404).json({ error: "Pet not found" });
      return;
    }

    const owner = await getPetOwner(petId);
    if (owner !== username) {
      res.status(403).json({ error: "You do not own this pet" });
      return;
    }

    const [existingActive] = await db
      .select({ id: auctionsTable.id })
      .from(auctionsTable)
      .where(
        and(
          eq(auctionsTable.petId, petId),
          eq(auctionsTable.status, "active")
        )
      )
      .limit(1);

    if (existingActive) {
      res.status(409).json({ error: "This pet already has an active listing" });
      return;
    }

    const endsAt = new Date(Date.now() + durationMs);
    const [newAuction] = await db
      .insert(auctionsTable)
      .values({
        petId,
        startingPrice,
        buyNowPrice: buyNowPrice ?? null,
        seller: username,
        status: "active",
        endsAt,
      })
      .returning();

    io.emit("listing_created", {
      auctionId: newAuction.id,
      petId,
      seller: username,
      endsAt: newAuction.endsAt.toISOString(),
    });

    req.log.info({ auctionId: newAuction.id, petId, seller: username }, "User listed pet for sale");
    res.status(201).json({ auction: newAuction });
  } catch (err) {
    req.log.error({ err }, "Failed to list pet");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * DELETE /my-pets/:petId/listing
 * Cancel an active listing by the seller. Only allowed if no bids placed yet.
 * Cancelling sets status to "ended" with currentBidder=null and seller=username,
 * so getPetOwner() will return the seller as the current owner.
 */
router.delete("/my-pets/:petId/listing", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const petId = Number(req.params.petId);
    const username = req.user.username;

    const [activeListing] = await db
      .select()
      .from(auctionsTable)
      .where(
        and(
          eq(auctionsTable.petId, petId),
          eq(auctionsTable.seller, username),
          eq(auctionsTable.status, "active")
        )
      )
      .orderBy(desc(auctionsTable.id))
      .limit(1);

    if (!activeListing) {
      res.status(404).json({ error: "No active listing found for this pet" });
      return;
    }

    if (activeListing.currentBidder !== null) {
      res.status(400).json({ error: "Cannot cancel a listing that already has bids" });
      return;
    }

    // Set ended with seller preserved — getPetOwner will return seller as owner
    await db
      .update(auctionsTable)
      .set({ status: "ended" })
      .where(eq(auctionsTable.id, activeListing.id));

    io.emit("auction_ended", {
      auctionId: activeListing.id,
      petId,
      winner: null,
      cancelled: true,
    });

    req.log.info({ auctionId: activeListing.id, petId, seller: username }, "Seller cancelled listing");
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to cancel listing");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
