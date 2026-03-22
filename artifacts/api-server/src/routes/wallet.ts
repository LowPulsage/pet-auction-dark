import { Router, type IRouter, type Request, type Response } from "express";
import { db, usersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";

const router: IRouter = Router();

// ─── Braintree sandbox test card numbers ────────────────────────────────────
// These are the official Braintree sandbox test cards.
// See: https://developer.paypal.com/braintree/docs/reference/general/testing
const TEST_CARDS: Record<string, string> = {
  "4111111111111111": "Visa",
  "4005519200000004": "Visa (debit)",
  "4009348888881881": "Visa",
  "4012000033330026": "Visa",
  "4012000077777777": "Visa",
  "4012888888881881": "Visa",
  "4217651111111119": "Visa",
  "4500600000000061": "Visa (debit)",
  "378282246310005":  "American Express",
  "371449635398431":  "American Express",
  "6011111111111117": "Discover",
  "6011000990139424": "Discover",
  "3530111333300000": "JCB",
  "3566002020360505": "JCB",
  "5555555555554444": "Mastercard",
  "5105105105105100": "Mastercard",
  "5431111111111111": "Mastercard",
};

function normalizeCard(card: string) {
  return card.replace(/\s+/g, "");
}

// GET /api/wallet — return current balance
router.get("/wallet", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const [user] = await db
    .select({ balance: usersTable.balance })
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json({ balance: parseFloat(user.balance ?? "0") });
});

// POST /api/wallet/topup — add funds using a test card
router.post("/wallet/topup", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { cardNumber, cardExpiry, cardCvv, amount } = req.body ?? {};

  if (!cardNumber || !cardExpiry || !cardCvv) {
    res.status(400).json({ error: "cardNumber, cardExpiry and cardCvv are required" });
    return;
  }

  const parsedAmount = Number(amount);
  if (!parsedAmount || parsedAmount < 1 || parsedAmount > 10000) {
    res.status(400).json({ error: "Amount must be between $1 and $10,000" });
    return;
  }

  const normalized = normalizeCard(String(cardNumber));
  const cardBrand = TEST_CARDS[normalized];

  if (!cardBrand) {
    res.status(402).json({
      error: "Card declined. Please use a Braintree sandbox test card number.",
    });
    return;
  }

  // Validate expiry format (MM/YY or MM/YYYY)
  const expiryMatch = String(cardExpiry).match(/^(\d{2})\/(\d{2,4})$/);
  if (!expiryMatch) {
    res.status(400).json({ error: "Invalid expiry format. Use MM/YY" });
    return;
  }

  // Simulate sandbox network delay
  await new Promise(r => setTimeout(r, 600));

  const [updated] = await db
    .update(usersTable)
    .set({ balance: sql`${usersTable.balance} + ${parsedAmount.toFixed(2)}` })
    .where(eq(usersTable.id, req.user.id))
    .returning({ balance: usersTable.balance });

  const newBalance = parseFloat(updated.balance ?? "0");

  res.json({
    success: true,
    transactionId: `sandbox_${Date.now()}_${normalized.slice(-4)}`,
    cardBrand,
    cardLast4: normalized.slice(-4),
    amountAdded: parsedAmount,
    newBalance,
  });
});

// POST /api/wallet/purchase — deduct funds for a shop item purchase
router.post("/wallet/purchase", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { itemId, itemName, price } = req.body ?? {};

  const parsedPrice = Number(price);
  if (!itemId || !itemName || !parsedPrice || parsedPrice <= 0) {
    res.status(400).json({ error: "itemId, itemName and price are required" });
    return;
  }

  const [user] = await db
    .select({ balance: usersTable.balance })
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const currentBalance = parseFloat(user.balance ?? "0");
  if (currentBalance < parsedPrice) {
    res.status(402).json({ error: "Insufficient funds" });
    return;
  }

  const [updated] = await db
    .update(usersTable)
    .set({ balance: sql`${usersTable.balance} - ${parsedPrice.toFixed(2)}` })
    .where(eq(usersTable.id, req.user.id))
    .returning({ balance: usersTable.balance });

  res.json({
    success: true,
    itemId,
    itemName,
    amountSpent: parsedPrice,
    newBalance: parseFloat(updated.balance ?? "0"),
  });
});

export default router;
