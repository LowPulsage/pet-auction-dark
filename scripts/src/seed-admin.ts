import { db, usersTable } from "@workspace/db";
import { randomBytes, scrypt } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${hash.toString("hex")}`;
}

async function seedAdmin() {
  const username = "admin";
  const password = "admin123";
  const name = "Administrator";

  const existing = await db.select().from(usersTable);
  const adminExists = existing.find((u) => u.username === username);

  if (adminExists) {
    console.log(`Admin user already exists (username: ${username})`);
    process.exit(0);
  }

  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(usersTable)
    .values({ username, passwordHash, name, isAdmin: true })
    .returning();

  console.log(`Admin user created!`);
  console.log(`  Username: ${user.username}`);
  console.log(`  Password: ${password}`);
  console.log(`  Name:     ${user.name}`);
  console.log(`  Admin:    ${user.isAdmin}`);
  process.exit(0);
}

seedAdmin().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
