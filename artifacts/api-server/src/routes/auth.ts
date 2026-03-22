import { Router, type IRouter, type Request, type Response } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  SESSION_COOKIE,
} from "../lib/auth";

const router: IRouter = Router();

const COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 30 * 24 * 60 * 60 * 1000,
};

function safeUser(user: typeof usersTable.$inferSelect) {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    isAdmin: user.isAdmin,
    balance: parseFloat(user.balance ?? "0"),
  };
}

router.post("/auth/register", async (req: Request, res: Response) => {
  const { username, password, name } = req.body ?? {};

  if (!username || !password || !name) {
    res.status(400).json({ error: "username, password and name are required" });
    return;
  }
  if (typeof username !== "string" || username.length < 3) {
    res.status(400).json({ error: "Username must be at least 3 characters" });
    return;
  }
  if (typeof password !== "string" || password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }

  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.username, username));

  if (existing) {
    res.status(409).json({ error: "Username already taken" });
    return;
  }

  const passwordHash = await hashPassword(password);
  const sessionToken = generateSessionToken();

  const [user] = await db
    .insert(usersTable)
    .values({ username, passwordHash, name, sessionToken })
    .returning();

  res.cookie(SESSION_COOKIE, sessionToken, COOKIE_OPTS);
  res.status(201).json({ user: safeUser(user) });
});

router.post("/auth/login", async (req: Request, res: Response) => {
  const { username, password } = req.body ?? {};

  if (!username || !password) {
    res.status(400).json({ error: "username and password are required" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.username, username));

  if (!user) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  const sessionToken = generateSessionToken();
  await db
    .update(usersTable)
    .set({ sessionToken })
    .where(eq(usersTable.id, user.id));

  res.cookie(SESSION_COOKIE, sessionToken, COOKIE_OPTS);
  res.json({ user: safeUser({ ...user, sessionToken }) });
});

router.post("/auth/logout", async (req: Request, res: Response) => {
  if (req.isAuthenticated()) {
    await db
      .update(usersTable)
      .set({ sessionToken: null })
      .where(eq(usersTable.id, req.user.id));
  }
  res.clearCookie(SESSION_COOKIE, { path: "/" });
  res.json({ success: true });
});

router.get("/auth/me", (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.json({ user: null });
    return;
  }
  res.json({ user: safeUser(req.user) });
});

export default router;
