import { db, petsTable, auctionsTable } from "@workspace/db";
import { sql, eq, and, or } from "drizzle-orm";
import { logger } from "./lib/logger";
import { io } from "./index";

const DECAY_RATE = 2;           // health/energy points lost per minute during normal decay
const RECOVERY_RATE = 10;       // health/energy points gained per minute during recovery
const REST_RATE = 5;            // health/energy points gained per minute while resting
const RELIST_RECOVERY = 50;     // health/energy gained per minute during preparing phase
const AGE_PER_TICK = 0.1;       // game-years per tick (10-year pet lives 100 minutes)
const DESIRABILITY_SWING = 0.05; // ±5% per tick

/** Compute intrinsic value for a pet */
export function computeIntrinsicValue(pet: {
  baseValue: number;
  health: number;
  desirability: number;
  age: number;
  lifespan: number;
}): number {
  const ageRatio = Math.min(1, pet.age / pet.lifespan);
  return pet.baseValue * (pet.health / 100) * (pet.desirability / 10) * (1 - ageRatio);
}

function randomStat(min = 60, max = 100): number {
  return Math.round(Math.random() * (max - min) + min);
}

/** Fluctuate a value by ±swing% and clamp between lo and hi */
function fluctuate(value: number, swing: number, lo: number, hi: number): number {
  const delta = value * swing * (Math.random() * 2 - 1);
  return Math.max(lo, Math.min(hi, value + delta));
}

async function getPetAuction(petId: number) {
  const [auction] = await db
    .select()
    .from(auctionsTable)
    .where(
      and(
        eq(auctionsTable.petId, petId),
        or(
          eq(auctionsTable.status, "active"),
          eq(auctionsTable.status, "recovering"),
          eq(auctionsTable.status, "preparing")
        )
      )
    );
  return auction ?? null;
}

export function startDecayTimer() {
  logger.info("Starting pet stat decay timer");

  setInterval(async () => {
    try {
      const pets = await db.select().from(petsTable);

      for (const pet of pets) {
        const auction = await getPetAuction(pet.id);

        // Always age the pet, unless it's in rest mode
        const newAge = pet.mode !== "rest" ? Math.min(pet.lifespan, pet.age + AGE_PER_TICK) : pet.age;

        // ── DEATH check ─────────────────────────────────────────────────
        if (newAge >= pet.lifespan && pet.mode !== "rest") {
          logger.info({ petId: pet.id, age: newAge, lifespan: pet.lifespan }, "Pet reached end of lifespan");

          // End any live auction — no winner
          if (auction) {
            await db
              .update(auctionsTable)
              .set({ status: "ended" })
              .where(eq(auctionsTable.id, auction.id));
            io.emit("auction_ended", { auctionId: auction.id, petId: pet.id, reason: "lifespan" });
          }

          // Update age to max (mark as at lifespan)
          await db
            .update(petsTable)
            .set({ age: pet.lifespan, health: 0, energy: 0 })
            .where(eq(petsTable.id, pet.id));

          io.emit("pet_died", { petId: pet.id, name: pet.name });
          continue;
        }

        // ── REST MODE phase ─────────────────────────────────────────────
        if (pet.mode === "rest") {
          if (pet.health >= 100 && pet.energy >= 100) continue;

          const newHealth = Math.min(100, pet.health + REST_RATE);
          const newEnergy = Math.min(100, pet.energy + REST_RATE);
          const newDesirability = fluctuate(pet.desirability, DESIRABILITY_SWING, 0, 10);

          await db
            .update(petsTable)
            .set({ health: newHealth, energy: newEnergy, desirability: newDesirability, age: newAge })
            .where(sql`${petsTable.id} = ${pet.id}`);

          io.emit("stats_update", {
            petId: pet.id,
            health: newHealth,
            energy: newEnergy,
            rarity: pet.rarity,
            desirability: newDesirability,
            age: newAge,
            intrinsicValue: computeIntrinsicValue({ ...pet, health: newHealth, desirability: newDesirability, age: newAge }),
          });

          continue;
        }

        // ── PREPARING (relist) RECOVERY phase ───────────────────────────
        if (auction?.status === "preparing") {
          if (pet.health >= 100 && pet.energy >= 100) continue;

          const newHealth = Math.min(100, pet.health + RELIST_RECOVERY);
          const newEnergy = Math.min(100, pet.energy + RELIST_RECOVERY);
          const newDesirability = fluctuate(pet.desirability, DESIRABILITY_SWING, 0, 10);

          await db
            .update(petsTable)
            .set({ health: newHealth, energy: newEnergy, desirability: newDesirability, age: newAge })
            .where(sql`${petsTable.id} = ${pet.id}`);

          io.emit("stats_update", {
            petId: pet.id,
            health: newHealth,
            energy: newEnergy,
            rarity: pet.rarity,
            desirability: newDesirability,
            age: newAge,
            intrinsicValue: computeIntrinsicValue({ ...pet, health: newHealth, desirability: newDesirability, age: newAge }),
          });

          logger.info({ petId: pet.id, newHealth, newEnergy }, "Pet recovering during relist preparation");
          continue;
        }

        // ── RECOVERY phase ──────────────────────────────────────────────
        if (auction?.status === "recovering") {
          const newHealth = Math.min(100, pet.health + RECOVERY_RATE);
          const newEnergy = Math.min(100, pet.energy + RECOVERY_RATE);
          const newDesirability = fluctuate(pet.desirability, DESIRABILITY_SWING, 0, 10);

          await db
            .update(petsTable)
            .set({ health: newHealth, energy: newEnergy, desirability: newDesirability, age: newAge })
            .where(sql`${petsTable.id} = ${pet.id}`);

          io.emit("stats_update", {
            petId: pet.id,
            health: newHealth,
            energy: newEnergy,
            rarity: pet.rarity,
            desirability: newDesirability,
            age: newAge,
            intrinsicValue: computeIntrinsicValue({ ...pet, health: newHealth, desirability: newDesirability, age: newAge }),
          });

          if (newHealth > 0 && newEnergy > 0) {
            await db
              .update(auctionsTable)
              .set({ status: "active" })
              .where(eq(auctionsTable.id, auction.id));
            io.emit("auction_recovered", { auctionId: auction.id, petId: pet.id });
            logger.info({ petId: pet.id, auctionId: auction.id }, "Auction recovered — bidding resumed");
          }

          continue;
        }

        // ── NORMAL DECAY phase ───────────────────────────────────────────
        const newHealth = Math.max(0, pet.health - DECAY_RATE);
        const newEnergy = Math.max(0, pet.energy - DECAY_RATE);
        const newDesirability = fluctuate(pet.desirability, DESIRABILITY_SWING, 0, 10);

        // Full collapse with live auction → revive
        if (newHealth === 0 && newEnergy === 0 && auction) {
          const revivedHealth = randomStat(60, 100);
          const revivedEnergy = randomStat(60, 100);

          await db
            .update(petsTable)
            .set({ health: revivedHealth, energy: revivedEnergy, desirability: newDesirability, age: newAge })
            .where(sql`${petsTable.id} = ${pet.id}`);

          if (auction.status === "active") {
            await db
              .update(auctionsTable)
              .set({ status: "active" })
              .where(eq(auctionsTable.id, auction.id));
            io.emit("auction_recovered", { auctionId: auction.id, petId: pet.id });
          }

          io.emit("pet_revived", { petId: pet.id, health: revivedHealth, energy: revivedEnergy, rarity: pet.rarity });
          io.emit("stats_update", {
            petId: pet.id,
            health: revivedHealth,
            energy: revivedEnergy,
            rarity: pet.rarity,
            desirability: newDesirability,
            age: newAge,
            intrinsicValue: computeIntrinsicValue({ ...pet, health: revivedHealth, desirability: newDesirability, age: newAge }),
          });

          logger.info({ petId: pet.id, revivedHealth, revivedEnergy }, "Pet revived");
          continue;
        }

        // Health OR energy hit zero with active auction → begin recovery
        if ((newHealth === 0 || newEnergy === 0) && auction?.status === "active") {
          await db
            .update(petsTable)
            .set({ health: newHealth, energy: newEnergy, desirability: newDesirability, age: newAge })
            .where(sql`${petsTable.id} = ${pet.id}`);

          await db
            .update(auctionsTable)
            .set({ status: "recovering" })
            .where(eq(auctionsTable.id, auction.id));

          io.emit("stats_update", {
            petId: pet.id,
            health: newHealth,
            energy: newEnergy,
            rarity: pet.rarity,
            desirability: newDesirability,
            age: newAge,
            intrinsicValue: computeIntrinsicValue({ ...pet, health: newHealth, desirability: newDesirability, age: newAge }),
          });
          io.emit("auction_recovering", { auctionId: auction.id, petId: pet.id });

          logger.info({ petId: pet.id, auctionId: auction.id }, "Pet entered recovery");
          continue;
        }

        // Normal update
        await db
          .update(petsTable)
          .set({ health: newHealth, energy: newEnergy, desirability: newDesirability, age: newAge })
          .where(sql`${petsTable.id} = ${pet.id}`);

        io.emit("stats_update", {
          petId: pet.id,
          health: newHealth,
          energy: newEnergy,
          rarity: pet.rarity,
          desirability: newDesirability,
          age: newAge,
          intrinsicValue: computeIntrinsicValue({ ...pet, health: newHealth, desirability: newDesirability, age: newAge }),
        });
      }

      logger.info("Pet stats tick complete");
    } catch (err) {
      logger.error({ err }, "Failed to decay pet stats");
    }
  }, 60_000);
}
