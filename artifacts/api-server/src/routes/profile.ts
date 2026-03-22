import { Router, type IRouter, type Request, type Response } from "express";
import { db, usersTable, petsTable, auctionsTable, bidsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/profile", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const username = req.user.username;

  // Won auctions: ended auctions where currentBidder == this user
  const wonAuctionRows = await db
    .select({
      auction: auctionsTable,
      pet: petsTable,
    })
    .from(auctionsTable)
    .innerJoin(petsTable, eq(petsTable.id, auctionsTable.petId))
    .where(
      and(
        eq(auctionsTable.status, "ended"),
        eq(auctionsTable.currentBidder, username)
      )
    )
    .orderBy(desc(auctionsTable.createdAt));

  // All bids this user has placed
  const allBids = await db
    .select()
    .from(bidsTable)
    .where(eq(bidsTable.bidder, username))
    .orderBy(desc(bidsTable.createdAt));

  const totalBids = allBids.length;
  const totalWon = wonAuctionRows.length;
  const totalWonValue = wonAuctionRows.reduce(
    (sum, row) => sum + (row.auction.currentBid ?? 0),
    0
  );

  // Active bids: auctions still active where this user has placed a bid
  const activeAuctionIdsWithBids = [...new Set(allBids.map((b) => b.auctionId))];

  const activeBids: {
    pet: typeof petsTable.$inferSelect;
    auction: typeof auctionsTable.$inferSelect;
    myBid: number;
    isWinning: boolean;
  }[] = [];

  for (const auctionId of activeAuctionIdsWithBids) {
    const [auction] = await db
      .select()
      .from(auctionsTable)
      .where(
        and(eq(auctionsTable.id, auctionId), eq(auctionsTable.status, "active"))
      );
    if (!auction) continue;

    const [pet] = await db
      .select()
      .from(petsTable)
      .where(eq(petsTable.id, auction.petId));
    if (!pet) continue;

    // User's highest bid on this auction
    const myHighestBid = Math.max(
      ...allBids.filter((b) => b.auctionId === auctionId).map((b) => b.amount)
    );

    activeBids.push({
      pet,
      auction,
      myBid: myHighestBid,
      isWinning: auction.currentBidder === username,
    });
  }

  const user = await db
    .select({
      id: usersTable.id,
      username: usersTable.username,
      name: usersTable.name,
      bio: usersTable.bio,
      avatarUrl: usersTable.avatarUrl,
      isAdmin: usersTable.isAdmin,
      createdAt: usersTable.createdAt,
    })
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id))
    .then((r) => r[0]);

  res.json({
    user,
    stats: {
      totalBids,
      totalWon,
      totalWonValue,
      activeBidsCount: activeBids.length,
    },
    wonAuctions: wonAuctionRows,
    activeBids,
  });
});

router.patch("/profile", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { name, bio, avatarUrl } = req.body ?? {};

  if (
    (name !== undefined && (typeof name !== "string" || name.trim().length === 0 || name.length > 64)) ||
    (bio !== undefined && (typeof bio !== "string" || bio.length > 280)) ||
    (avatarUrl !== undefined && (typeof avatarUrl !== "string" || avatarUrl.length > 200_000))
  ) {
    res.status(400).json({ error: "Invalid data" });
    return;
  }

  const updates: Partial<{ name: string; bio: string; avatarUrl: string }> = {};
  if (name !== undefined) updates.name = (name as string).trim();
  if (bio !== undefined) updates.bio = bio as string;
  if (avatarUrl !== undefined) updates.avatarUrl = avatarUrl as string;

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "Nothing to update" });
    return;
  }

  await db.update(usersTable).set(updates).where(eq(usersTable.id, req.user.id));

  res.json({ ok: true });
});

export default router;
