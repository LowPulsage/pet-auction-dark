import { randomBytes, scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const scryptAsync = promisify(scrypt);

export const SESSION_COOKIE = "session";

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const hashBuf = Buffer.from(hash, "hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return timingSafeEqual(hashBuf, derived);
}

export function generateSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export async function getUserBySessionToken(token: string) {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.sessionToken, token));
  return user ?? null;
}
