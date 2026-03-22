import { Router, type IRouter } from "express";
import { db, auctionsTable, bidsTable, usersTable, petsTable } from "@workspace/db";
import { eq, sql, and, desc } from "drizzle-orm";
import { PlaceBidBody, PlaceBidResponse, ListBidsResponse } from "@workspace/api-zod";
import { io } from "../index";
import { createNotification } from "../lib/notify";

const router: IRouter = Router();

router.post("/auctions/:id/bid", async (req, res) => {
  try {
    // Require authentication — bidder must be the logged-in user
    if (!req.isAuthenticated()) {
      res.status(401).json({ error: "You must be logged in to place a bid" });
      return;
    }

    const auctionId = Number(req.params.id);
    const bodyParsed = PlaceBidBody.safeParse(req.body);

    if (!bodyParsed.success) {
      res.status(400).json({ error: "Invalid request body" });
      return;
    }

    // Always use the authenticated user's username — prevents impersonation
    const { amount } = bodyParsed.data;
    const bidder = req.user.username;

    const [auction] = await db
      .select()
      .from(auctionsTable)
      .where(eq(auctionsTable.id, auctionId));

    if (!auction) {
      res.status(404).json({ error: "Auction not found" });
      return;
    }

    if (auction.status === "ended") {
      res.status(400).json({ error: "Auction has ended" });
      return;
    }

    if (auction.status === "recovering") {
      res.status(400).json({ error: "Bidding suspended while the creature recovers" });
      return;
    }

    if (auction.status === "preparing") {
      res.status(400).json({ error: "Auction is preparing for relist — please wait" });
      return;
    }

    if (new Date() > auction.endsAt) {
      res.status(400).json({ error: "Auction has expired" });
      return;
    }

    // Prevent seller from bidding on their own listing
    if (auction.seller && auction.seller === bidder) {
      res.status(400).json({ error: "You cannot bid on your own listing" });
      return;
    }

    const minBid = auction.currentBid ?? auction.startingPrice;
    if (amount <= minBid) {
      res.status(400).json({ error: `Bid must be greater than ${minBid}` });
      return;
    }

    // Remember who was leading before this bid (for outbid notification)
    const previousBidder = auction.currentBidder;
    const previousBid = auction.currentBid;

    const [newBid] = await db
      .insert(bidsTable)
      .values({ auctionId, bidder, amount })
      .returning();

    await db
      .update(auctionsTable)
      .set({ currentBid: amount, currentBidder: bidder })
      .where(eq(auctionsTable.id, auctionId));

    const validated = PlaceBidResponse.parse(newBid);

    io.emit("new_bid", {
      auctionId,
      petId: auction.petId,
      bid: validated,
    });

    // Notify the previous leader they were outbid
    if (previousBidder && previousBidder !== bidder) {
      const [pet] = await db.select({ name: petsTable.name }).from(petsTable).where(eq(petsTable.id, auction.petId));
      createNotification({
        username: previousBidder,
        type: "outbid",
        message: `You were outbid on ${pet?.name ?? "a pet"}. Your bid of $${(previousBid ?? 0).toFixed(2)} is no longer the highest.`,
        petId: auction.petId,
        auctionId,
        amount: amount,
      }).catch(() => {});
    }

    res.json(validated);
  } catch (err) {
    req.log.error({ err }, "Failed to place bid");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/auctions/:id/buy-now", async (req, res) => {
  try {
    if (!req.isAuthenticated()) {
      res.status(401).json({ error: "You must be logged in to use Buy Now" });
      return;
    }

    const auctionId = Number(req.params.id);
    const [auction] = await db.select().from(auctionsTable).where(eq(auctionsTable.id, auctionId));

    if (!auction) {
      res.status(404).json({ error: "Auction not found" });
      return;
    }

    if (auction.status !== "active") {
      res.status(400).json({ error: "Auction is not active" });
      return;
    }

    if (!auction.buyNowPrice) {
      res.status(400).json({ error: "This auction has no Buy Now price" });
      return;
    }

    if (auction.seller && auction.seller === req.user.username) {
      res.status(400).json({ error: "You cannot buy your own listing" });
      return;
    }

    if (new Date() > auction.endsAt) {
      res.status(400).json({ error: "Auction has expired" });
      return;
    }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.user.id));
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const balance = parseFloat(user.balance ?? "0");
    if (balance < auction.buyNowPrice) {
      res.status(400).json({ error: "Insufficient balance for Buy Now" });
      return;
    }

    // Atomically deduct buyer, credit seller, and mark auction ended
    const [updated] = await db.transaction(async (tx) => {
      await tx.update(usersTable)
        .set({ balance: sql`${usersTable.balance} - ${auction.buyNowPrice.toFixed(2)}` })
        .where(eq(usersTable.id, req.user.id));

      if (auction.seller) {
        await tx.update(usersTable)
          .set({ balance: sql`${usersTable.balance} + ${auction.buyNowPrice.toFixed(2)}` })
          .where(eq(usersTable.username, auction.seller));
      }

      return tx.update(auctionsTable)
        .set({ currentBid: auction.buyNowPrice, currentBidder: req.user.username, status: "ended" })
        .where(eq(auctionsTable.id, auctionId))
        .returning();
    });

    io.emit("auction_ended", { auctionId, petId: auction.petId, winner: req.user.username, buyNow: true });

    // Notify winner
    const [petInfo] = await db.select({ name: petsTable.name }).from(petsTable).where(eq(petsTable.id, auction.petId));
    const petName = petInfo?.name ?? "a pet";
    createNotification({
      username: req.user.username,
      type: "won",
      message: `You bought ${petName} for $${auction.buyNowPrice.toFixed(2)} (Buy Now).`,
      petId: auction.petId,
      auctionId,
      amount: auction.buyNowPrice,
    }).catch(() => {});

    // Notify seller if applicable
    if (auction.seller && auction.seller !== req.user.username) {
      createNotification({
        username: auction.seller,
        type: "sold",
        message: `Your listing for ${petName} was sold via Buy Now for $${auction.buyNowPrice.toFixed(2)}.`,
        petId: auction.petId,
        auctionId,
        amount: auction.buyNowPrice,
      }).catch(() => {});
    }

    res.json({ success: true, auction: updated });
  } catch (err) {
    req.log.error({ err }, "Failed to process buy now");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /auctions/:id/bid — cancel the current user's highest bid
router.delete("/auctions/:id/bid", async (req, res) => {
  try {
    if (!req.isAuthenticated()) {
      res.status(401).json({ error: "You must be logged in to cancel a bid" });
      return;
    }

    const auctionId = Number(req.params.id);
    const [auction] = await db.select().from(auctionsTable).where(eq(auctionsTable.id, auctionId));

    if (!auction) {
      res.status(404).json({ error: "Auction not found" });
      return;
    }

    if (auction.status === "ended") {
      res.status(400).json({ error: "Cannot cancel a bid on an ended auction" });
      return;
    }

    if (auction.currentBidder !== req.user.username) {
      res.status(403).json({ error: "You are not the current highest bidder" });
      return;
    }

    // Remove all bids by this user for this auction
    await db
      .delete(bidsTable)
      .where(and(eq(bidsTable.auctionId, auctionId), eq(bidsTable.bidder, req.user.username)));

    // Find the next highest bid from any other user
    const [nextBid] = await db
      .select()
      .from(bidsTable)
      .where(eq(bidsTable.auctionId, auctionId))
      .orderBy(desc(bidsTable.amount))
      .limit(1);

    const newBid = nextBid ? nextBid.amount : null;
    const newBidder = nextBid ? nextBid.bidder : null;

    await db
      .update(auctionsTable)
      .set({ currentBid: newBid, currentBidder: newBidder })
      .where(eq(auctionsTable.id, auctionId));

    io.emit("bid_cancelled", {
      auctionId,
      petId: auction.petId,
      currentBid: newBid,
      currentBidder: newBidder,
    });

    res.json({ success: true, currentBid: newBid, currentBidder: newBidder });
  } catch (err) {
    req.log.error({ err }, "Failed to cancel bid");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/auctions/:id/bids", async (req, res) => {
  try {
    const auctionId = Number(req.params.id);

    const bids = await db
      .select()
      .from(bidsTable)
      .where(eq(bidsTable.auctionId, auctionId))
      .orderBy(bidsTable.createdAt);

    const validated = ListBidsResponse.parse(bids);
    res.json(validated);
  } catch (err) {
    req.log.error({ err }, "Failed to list bids");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
