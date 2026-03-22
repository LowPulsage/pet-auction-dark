import { Router, type IRouter } from "express";
import { db, auctionsTable, petsTable, usersTable } from "@workspace/db";
import { eq, and, sql, isNull, isNotNull } from "drizzle-orm";

const router: IRouter = Router();

/**
 * GET /dashboard
 * Full trader summary for the authenticated user.
 */
router.get("/dashboard", async (req, res) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const username = req.user!.username;
    const userId = req.user!.id;

    // 1. Wallet balance
    const [userRow] = await db
      .select({ balance: usersTable.balance })
      .from(usersTable)
      .where(eq(usersTable.id, userId));
    const balance = parseFloat(userRow?.balance ?? "0");

    // 2. Active listings (user is seller, auction still active)
    const activeListings = await db
      .select({
        id: auctionsTable.id,
        petId: auctionsTable.petId,
        petName: petsTable.name,
        petImageUrl: petsTable.imageUrl,
        currentBid: auctionsTable.currentBid,
        currentBidder: auctionsTable.currentBidder,
        startingPrice: auctionsTable.startingPrice,
        buyNowPrice: auctionsTable.buyNowPrice,
        endsAt: auctionsTable.endsAt,
        status: auctionsTable.status,
      })
      .from(auctionsTable)
      .innerJoin(petsTable, eq(auctionsTable.petId, petsTable.id))
      .where(
        and(
          eq(auctionsTable.seller, username),
          eq(auctionsTable.status, "active")
        )
      );

    // 3. Active bids (user is current leading bidder)
    const activeBids = await db
      .select({
        auctionId: auctionsTable.id,
        petId: auctionsTable.petId,
        petName: petsTable.name,
        petImageUrl: petsTable.imageUrl,
        myBid: auctionsTable.currentBid,
        startingPrice: auctionsTable.startingPrice,
        endsAt: auctionsTable.endsAt,
        status: auctionsTable.status,
        buyNowPrice: auctionsTable.buyNowPrice,
      })
      .from(auctionsTable)
      .innerJoin(petsTable, eq(auctionsTable.petId, petsTable.id))
      .where(
        and(
          eq(auctionsTable.currentBidder, username),
          eq(auctionsTable.status, "active")
        )
      );

    // 4. Locked cash = sum of leading bids on active auctions
    const lockedCash = activeBids.reduce(
      (acc, b) => acc + parseFloat(String(b.myBid ?? "0")),
      0
    );
    const availableCash = Math.max(0, balance - lockedCash);

    // 5. Won auctions (ended with this user as winner)
    const wonAuctions = await db
      .select({
        id: auctionsTable.id,
        petId: auctionsTable.petId,
        petName: petsTable.name,
        petImageUrl: petsTable.imageUrl,
        finalBid: auctionsTable.currentBid,
        endsAt: auctionsTable.endsAt,
      })
      .from(auctionsTable)
      .innerJoin(petsTable, eq(auctionsTable.petId, petsTable.id))
      .where(
        and(
          eq(auctionsTable.currentBidder, username),
          eq(auctionsTable.status, "ended")
        )
      )
      .orderBy(auctionsTable.endsAt)
      .limit(10);

    // 6. Sold listings (seller ended with a winner)
    const soldListings = await db
      .select({
        id: auctionsTable.id,
        petId: auctionsTable.petId,
        petName: petsTable.name,
        petImageUrl: petsTable.imageUrl,
        finalBid: auctionsTable.currentBid,
        buyer: auctionsTable.currentBidder,
        endsAt: auctionsTable.endsAt,
      })
      .from(auctionsTable)
      .innerJoin(petsTable, eq(auctionsTable.petId, petsTable.id))
      .where(
        and(
          eq(auctionsTable.seller, username),
          eq(auctionsTable.status, "ended"),
          isNotNull(auctionsTable.currentBidder)
        )
      )
      .orderBy(auctionsTable.endsAt)
      .limit(10);

    // 7. Owned pets — derive from auctions:
    //    winner of ended auction (currentBidder = username, status = ended)
    //    OR seller of ended auction with no winner (seller = username, currentBidder = null, status = ended)
    const [wonPets, retainedPets] = await Promise.all([
      db
        .select({
          petId: petsTable.id,
          name: petsTable.name,
          imageUrl: petsTable.imageUrl,
          health: petsTable.health,
          energy: petsTable.energy,
          rarity: petsTable.rarity,
          species: petsTable.species,
        })
        .from(auctionsTable)
        .innerJoin(petsTable, eq(auctionsTable.petId, petsTable.id))
        .where(
          and(
            eq(auctionsTable.currentBidder, username),
            eq(auctionsTable.status, "ended")
          )
        ),
      db
        .select({
          petId: petsTable.id,
          name: petsTable.name,
          imageUrl: petsTable.imageUrl,
          health: petsTable.health,
          energy: petsTable.energy,
          rarity: petsTable.rarity,
          species: petsTable.species,
        })
        .from(auctionsTable)
        .innerJoin(petsTable, eq(auctionsTable.petId, petsTable.id))
        .where(
          and(
            eq(auctionsTable.seller, username),
            eq(auctionsTable.status, "ended"),
            isNull(auctionsTable.currentBidder)
          )
        ),
    ]);

    // Deduplicate by petId (a pet may have multiple auction rows)
    const seen = new Set<number>();
    const ownedPets: typeof wonPets = [];
    for (const p of [...wonPets, ...retainedPets]) {
      if (!seen.has(p.petId)) {
        seen.add(p.petId);
        ownedPets.push(p);
      }
    }

    // Exclude pets currently listed for sale
    const listedPetIds = new Set(activeListings.map((l) => l.petId));
    const inventoryPets = ownedPets.filter((p) => !listedPetIds.has(p.petId));

    // 8. Total earned
    const totalEarned = soldListings.reduce(
      (acc, s) => acc + parseFloat(String(s.finalBid ?? "0")),
      0
    );

    res.json({
      wallet: {
        balance,
        lockedCash,
        availableCash,
      },
      stats: {
        totalPets: ownedPets.length,
        activeBidsCount: activeBids.length,
        activeListingsCount: activeListings.length,
        wonCount: wonAuctions.length,
        soldCount: soldListings.length,
        totalEarned,
      },
      ownedPets: inventoryPets,
      activeListings,
      activeBids,
      wonAuctions,
      soldListings,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to load dashboard");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
