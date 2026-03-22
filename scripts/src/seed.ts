import { db, petsTable, auctionsTable } from "@workspace/db";

const PETS = [
  {
    name: "Gloomfang",
    species: "Shadow Wolf",
    description: "A spectral wolf whose howl can shatter glass. Its fur shifts between midnight black and deep violet.",
    health: 95,
    energy: 88,
    rarity: 92,
  },
  {
    name: "Rotwick",
    species: "Plague Toad",
    description: "This warty amphibian oozes a luminescent slime that glows faintly in the dark. Handle with care.",
    health: 72,
    energy: 60,
    rarity: 78,
  },
  {
    name: "Crestfall",
    species: "Bone Dragon",
    description: "Ancient beyond reckoning, Crestfall's skeleton rattles with every breath. Still breathes fire.",
    health: 45,
    energy: 35,
    rarity: 99,
  },
  {
    name: "Murkveil",
    species: "Swamp Serpent",
    description: "Scales shimmer with a sickly iridescence. Its venom causes vivid hallucinations.",
    health: 80,
    energy: 75,
    rarity: 65,
  },
  {
    name: "Dredgeclaw",
    species: "Rust Crab",
    description: "Forged in the depths of a corrupted ocean, its claws can rend steel. Surprisingly cuddly.",
    health: 55,
    energy: 90,
    rarity: 58,
  },
  {
    name: "Splintertooth",
    species: "Decay Cat",
    description: "Once a common house cat, now a vessel of entropy. Its purring sounds like breaking branches.",
    health: 30,
    energy: 25,
    rarity: 85,
  },
];

async function seed() {
  console.log("Seeding database...");

  const existingPets = await db.select().from(petsTable);
  if (existingPets.length > 0) {
    console.log(`Database already has ${existingPets.length} pets. Skipping seed.`);
    process.exit(0);
  }

  for (const petData of PETS) {
    const [pet] = await db.insert(petsTable).values(petData).returning();
    console.log(`Created pet: ${pet.name} (ID: ${pet.id})`);

    const endsAt = new Date(Date.now() + 3 * 60 * 1000); // 3 minutes from now
    const [auction] = await db
      .insert(auctionsTable)
      .values({
        petId: pet.id,
        startingPrice: Math.floor(Math.random() * 50) + 10,
        endsAt,
        status: "active",
      })
      .returning();
    console.log(`Created auction for ${pet.name} (ID: ${auction.id}), ends at ${endsAt.toISOString()}`);
  }

  console.log("Seeding complete!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
