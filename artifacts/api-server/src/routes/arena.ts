import { Router, type Request, type Response } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router = Router();

const BOSS_REWARDS: Record<string, number> = {
  "dire-wolf":  100,
  "shadow-cat": 200,
  "abyss-fish": 300,
  "storm-bird": 500,
};

router.post("/arena/result", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { result } = req.body as { result: "win" | "loss" | "draw" };
  if (!["win", "loss", "draw"].includes(result)) {
    res.status(400).json({ error: "Invalid result" });
    return;
  }

  if (result === "draw") {
    const [user] = await db
      .select({ arenaWins: usersTable.arenaWins, arenaLosses: usersTable.arenaLosses })
      .from(usersTable)
      .where(eq(usersTable.id, req.user.id));
    res.json({ ok: true, arenaWins: user?.arenaWins ?? 0, arenaLosses: user?.arenaLosses ?? 0 });
    return;
  }

  const update =
    result === "win"
      ? { arenaWins: sql`${usersTable.arenaWins} + 1` }
      : { arenaLosses: sql`${usersTable.arenaLosses} + 1` };

  const [updated] = await db
    .update(usersTable)
    .set(update)
    .where(eq(usersTable.id, req.user.id))
    .returning({ arenaWins: usersTable.arenaWins, arenaLosses: usersTable.arenaLosses });

  res.json({ ok: true, arenaWins: updated.arenaWins, arenaLosses: updated.arenaLosses });
});

router.get("/arena/stats", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const [user] = await db
    .select({ arenaWins: usersTable.arenaWins, arenaLosses: usersTable.arenaLosses })
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  res.json({ arenaWins: user?.arenaWins ?? 0, arenaLosses: user?.arenaLosses ?? 0 });
});

router.post("/arena/boss-defeat", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { bossId } = req.body as { bossId: string };
  const reward = BOSS_REWARDS[bossId];
  if (!reward) {
    res.status(400).json({ error: "Unknown boss" });
    return;
  }

  const [user] = await db
    .select({ balance: usersTable.balance, bossDefeats: usersTable.bossDefeats })
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  let defeats: string[] = [];
  try { defeats = JSON.parse(user?.bossDefeats ?? "[]"); } catch { defeats = []; }

  if (defeats.includes(bossId)) {
    res.json({ ok: true, alreadyDefeated: true, newBalance: parseFloat(user?.balance ?? "0"), reward: 0 });
    return;
  }

  defeats.push(bossId);

  const [updated] = await db
    .update(usersTable)
    .set({
      bossDefeats: JSON.stringify(defeats),
      balance: sql`${usersTable.balance} + ${reward.toFixed(2)}`,
    })
    .where(eq(usersTable.id, req.user.id))
    .returning({ balance: usersTable.balance });

  res.json({ ok: true, alreadyDefeated: false, newBalance: parseFloat(updated.balance), reward });
});

router.get("/arena/boss-defeats", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ bossDefeats: [] });
    return;
  }
  const [user] = await db
    .select({ bossDefeats: usersTable.bossDefeats })
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  let defeats: string[] = [];
  try { defeats = JSON.parse(user?.bossDefeats ?? "[]"); } catch { defeats = []; }

  res.json({ bossDefeats: defeats });
});

export default router;
