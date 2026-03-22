import { db, auctionsTable, petsTable, usersTable } from "@workspace/db";
import { eq, and, lt, desc, sql } from "drizzle-orm";
import { logger } from "./lib/logger";
import { io } from "./index";
import { createNotification } from "./lib/notify";

const PREP_DURATION_MS   = 3 * 60 * 1000; // 3 min preparation before relist
const RELIST_DURATION_MS = 3 * 60 * 1000; // 3 min for the new auction

/**
 * Find pets whose latest auction is "ended" with no winner and start a
 * new "preparing" window for them. Runs on startup and in the periodic timer.
 */
async function relistOrphanedAuctions(now: Date) {
  const allPets = await db.select({ id: petsTable.id }).from(petsTable);

  for (const pet of allPets) {
    const [latestAuction] = await db
      .select()
      .from(auctionsTable)
      .where(eq(auctionsTable.petId, pet.id))
      .orderBy(desc(auctionsTable.id))
      .limit(1);

    if (!latestAuction) continue;
    if (latestAuction.status !== "ended") continue;
    if (latestAuction.currentBidder !== null) continue; // has a winner — leave it
    if (latestAuction.seller !== null) continue;        // user listing — do not auto-relist

    // Orphaned: ended with no buyer — start preparing phase
    const prepEndsAt = new Date(now.getTime() + PREP_DURATION_MS);
    await db
      .update(auctionsTable)
      .set({ status: "preparing", endsAt: prepEndsAt })
      .where(eq(auctionsTable.id, latestAuction.id));

    io.emit("auction_preparing", {
      auctionId: latestAuction.id,
      petId: latestAuction.petId,
      newAuctionAt: prepEndsAt.toISOString(),
    });

    logger.info(
      { auctionId: latestAuction.id, petId: pet.id },
      "Orphaned ended auction detected — scheduling relist"
    );
  }
}

export function startAuctionExpiryTimer() {
  logger.info("Starting auction expiry timer");

  // Run immediately on startup to relist any auctions that got stuck
  setTimeout(() => relistOrphanedAuctions(new Date()).catch(err =>
    logger.error({ err }, "Failed to relist orphaned auctions on startup")
  ), 2000);

  setInterval(async () => {
    try {
      const now = new Date();

      // ── 1. Expire active auctions that have run out of time ──────────
      const expiredActive = await db
        .select()
        .from(auctionsTable)
        .where(and(eq(auctionsTable.status, "active"), lt(auctionsTable.endsAt, now)));

      for (const auction of expiredActive) {
        if (auction.currentBidder) {
          const winAmount = auction.currentBid ?? auction.startingPrice;

          // Atomically deduct winner, credit seller, and mark auction ended
          await db.transaction(async (tx) => {
            await tx
              .update(usersTable)
              .set({ balance: sql`${usersTable.balance} - ${winAmount.toFixed(2)}` })
              .where(eq(usersTable.username, auction.currentBidder!));

            if (auction.seller) {
              await tx
                .update(usersTable)
                .set({ balance: sql`${usersTable.balance} + ${winAmount.toFixed(2)}` })
                .where(eq(usersTable.username, auction.seller));
            }

            await tx
              .update(auctionsTable)
              .set({ status: "ended" })
              .where(eq(auctionsTable.id, auction.id));
          });

          // Fetch pet name for notifications
          const [petInfo] = await db.select({ name: petsTable.name }).from(petsTable).where(eq(petsTable.id, auction.petId));
          const petName = petInfo?.name ?? "a pet";

          if (auction.seller) {
            logger.info({ auctionId: auction.id, seller: auction.seller, amount: winAmount }, "Seller credited for pet sale");
            // Notify seller their pet was sold
            createNotification({
              username: auction.seller,
              type: "sold",
              message: `Your listing for ${petName} was sold for $${winAmount.toFixed(2)}.`,
              petId: auction.petId,
              auctionId: auction.id,
              amount: winAmount,
            }).catch(() => {});
          }

          // Notify winner they won
          createNotification({
            username: auction.currentBidder!,
            type: "won",
            message: `You won the auction for ${petName} for $${winAmount.toFixed(2)}!`,
            petId: auction.petId,
            auctionId: auction.id,
            amount: winAmount,
          }).catch(() => {});

          io.emit("auction_ended", { auctionId: auction.id, petId: auction.petId, winner: auction.currentBidder });
          logger.info({ auctionId: auction.id, winner: auction.currentBidder, amount: winAmount }, "Auction ended — winner found, funds deducted");
        } else {
          // No buyer — user listings do NOT auto-relist, they just end
          if (auction.seller) {
            await db
              .update(auctionsTable)
              .set({ status: "ended" })
              .where(eq(auctionsTable.id, auction.id));

            const [petInfo2] = await db.select({ name: petsTable.name }).from(petsTable).where(eq(petsTable.id, auction.petId));
            const petName2 = petInfo2?.name ?? "a pet";

            // Notify seller their listing expired
            createNotification({
              username: auction.seller,
              type: "listing_expired",
              message: `Your listing for ${petName2} expired with no bids. The pet has been returned to your inventory.`,
              petId: auction.petId,
              auctionId: auction.id,
            }).catch(() => {});

            io.emit("auction_ended", { auctionId: auction.id, petId: auction.petId, winner: null });
            logger.info({ auctionId: auction.id, seller: auction.seller }, "User listing expired with no bids — ended without relist");
            continue;
          }

          // System auction — enter 3-min preparation period before relisting
          const prepEndsAt = new Date(now.getTime() + PREP_DURATION_MS);
          await db
            .update(auctionsTable)
            .set({ status: "preparing", endsAt: prepEndsAt })
            .where(eq(auctionsTable.id, auction.id));

          io.emit("auction_preparing", {
            auctionId: auction.id,
            petId: auction.petId,
            newAuctionAt: prepEndsAt.toISOString(),
          });
          logger.info({ auctionId: auction.id }, "Auction ended with no buyer — preparing relist");
        }
      }

      // ── 2. Relist "preparing" auctions whose prep window has closed ──
      const readyToRelist = await db
        .select()
        .from(auctionsTable)
        .where(and(eq(auctionsTable.status, "preparing"), lt(auctionsTable.endsAt, now)));

      for (const auction of readyToRelist) {
        // Close out the old listing
        await db
          .update(auctionsTable)
          .set({ status: "ended" })
          .where(eq(auctionsTable.id, auction.id));

        // Open a fresh auction for the same pet
        const newEndsAt = new Date(now.getTime() + RELIST_DURATION_MS);
        const buyNowPrice = auction.buyNowPrice ?? Math.round(auction.startingPrice * 6);
        const [newAuction] = await db
          .insert(auctionsTable)
          .values({
            petId: auction.petId,
            startingPrice: auction.startingPrice,
            buyNowPrice,
            endsAt: newEndsAt,
            status: "active",
          })
          .returning();

        io.emit("auction_relisted", {
          oldAuctionId: auction.id,
          petId: auction.petId,
          newAuction: {
            id: newAuction.id,
            petId: newAuction.petId,
            startingPrice: newAuction.startingPrice,
            currentBid: null,
            currentBidder: null,
            status: "active",
            endsAt: newAuction.endsAt.toISOString(),
          },
        });

        logger.info({ oldId: auction.id, newId: newAuction.id, petId: auction.petId }, "Auction relisted");
      }

      // ── 3. Catch any orphaned ended-no-winner auctions ───────────────
      // (handles cases where steps above were missed, e.g. server was down)
      await relistOrphanedAuctions(now);

    } catch (err) {
      logger.error({ err }, "Failed to expire auctions");
    }
  }, 30_000);
}
