import { Router, type IRouter } from "express";
import { db, petsTable, auctionsTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { ListPetsResponse, GetPetResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/pets", async (req, res) => {
  try {
    const pets = await db.select().from(petsTable);
    const result = [];

    for (const pet of pets) {
      const [auction] = await db
        .select()
        .from(auctionsTable)
        .where(eq(auctionsTable.petId, pet.id))
        .orderBy(desc(auctionsTable.createdAt))
        .limit(1);

      if (auction) {
        result.push({ pet, auction });
      }
    }

    const validated = ListPetsResponse.parse(result);
    res.json(validated);
  } catch (err) {
    req.log.error({ err }, "Failed to list pets");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/pets/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [pet] = await db.select().from(petsTable).where(eq(petsTable.id, id));

    if (!pet) {
      res.status(404).json({ error: "Pet not found" });
      return;
    }

    const [auction] = await db
      .select()
      .from(auctionsTable)
      .where(eq(auctionsTable.petId, id))
      .orderBy(desc(auctionsTable.createdAt))
      .limit(1);

    if (!auction) {
      res.status(404).json({ error: "No auction found for this pet" });
      return;
    }

    const validated = GetPetResponse.parse({ pet, auction });
    res.json(validated);
  } catch (err) {
    req.log.error({ err }, "Failed to get pet");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
