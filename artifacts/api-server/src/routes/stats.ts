import { Router, type IRouter } from "express";
import { db, bidsTable, auctionsTable, petsTable } from "@workspace/db";
import { desc, eq, sql, count, sum } from "drizzle-orm";

const router: IRouter = Router();

router.get("/stats", async (req, res) => {
  try {
    const [leaderboard, recentBids] = await Promise.all([
      db
        .select({
          bidder: bidsTable.bidder,
          totalBids: count(bidsTable.id),
          totalAmount: sum(bidsTable.amount),
        })
        .from(bidsTable)
        .groupBy(bidsTable.bidder)
        .orderBy(desc(sum(bidsTable.amount)))
        .limit(8),

      db
        .select({
          id: bidsTable.id,
          bidder: bidsTable.bidder,
          amount: bidsTable.amount,
          createdAt: bidsTable.createdAt,
          petName: petsTable.name,
          petId: petsTable.id,
          petImageUrl: petsTable.imageUrl,
          auctionId: auctionsTable.id,
        })
        .from(bidsTable)
        .innerJoin(auctionsTable, eq(bidsTable.auctionId, auctionsTable.id))
        .innerJoin(petsTable, eq(auctionsTable.petId, petsTable.id))
        .orderBy(desc(bidsTable.createdAt))
        .limit(20),
    ]);

    res.json({ leaderboard, recentBids });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
