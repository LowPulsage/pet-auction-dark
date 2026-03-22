export type BossClass = "swamp" | "bone" | "shadow" | "beast" | "serpent" | "fire" | "other";

export interface BossCard {
  name: string;
  species: string;
  basePower: number;
  cardClass: BossClass;
  health: number;
  energy: number;
  rarity: number;
}

export interface BossData {
  id: string;
  name: string;
  title: string;
  cardClass: BossClass;
  difficulty: 1 | 2 | 3 | 4;
  description: string;
  lore: string;
  color: string;
  borderColor: string;
  bgGradient: string;
  glowColor: string;
  achievementId: string;
  achievementName: string;
  achievementDesc: string;
  reward: string;
  deck: BossCard[];
}

export const BOSSES: BossData[] = [
  {
    id: "dire-wolf",
    name: "Dire Wolf",
    title: "The Bone Crusher",
    cardClass: "bone",
    difficulty: 1,
    description: "An ancient wolf whose bones are held together by dark magic. Its bite can shatter steel.",
    lore: "Once a guardian of the underworld gates, now cursed to roam the arena seeking worthy prey. Its howl freezes the bravest warriors solid.",
    color: "text-amber-300",
    borderColor: "border-amber-500/50",
    bgGradient: "from-amber-950/60 to-amber-900/20",
    glowColor: "shadow-amber-500/20",
    achievementId: "boss-dire-wolf",
    achievementName: "Dog Slayer",
    achievementDesc: "Defeated the Dire Wolf boss",
    reward: "+100 coins",
    deck: [
      { name: "Alpha Fang",    species: "Bone Wolf",    basePower: 5, cardClass: "bone",   health: 70, energy: 60, rarity: 35 },
      { name: "Pack Brute",    species: "Bone Wolf",    basePower: 4, cardClass: "bone",   health: 60, energy: 50, rarity: 25 },
      { name: "Shadow Runner", species: "Shadow Hound", basePower: 6, cardClass: "shadow", health: 80, energy: 70, rarity: 45 },
      { name: "Gravedigger",   species: "Bone Hound",   basePower: 4, cardClass: "bone",   health: 55, energy: 45, rarity: 20 },
      { name: "Hellhound",     species: "Fire Hound",   basePower: 5, cardClass: "fire",   health: 65, energy: 60, rarity: 30 },
      { name: "Dire Alpha",    species: "Bone Drake",   basePower: 8, cardClass: "bone",   health: 95, energy: 85, rarity: 70 },
    ],
  },
  {
    id: "shadow-cat",
    name: "Shadow Cat",
    title: "The Void Stalker",
    cardClass: "shadow",
    difficulty: 2,
    description: "A feline creature that phases between dimensions. You hear its purr before it materialises.",
    lore: "Born in the void between life and death, it toys with prey long before delivering the final strike. Its shadow casts on surfaces that no light touches.",
    color: "text-purple-400",
    borderColor: "border-purple-500/50",
    bgGradient: "from-purple-950/60 to-purple-900/20",
    glowColor: "shadow-purple-500/20",
    achievementId: "boss-shadow-cat",
    achievementName: "Cat Whisperer",
    achievementDesc: "Defeated the Shadow Cat boss",
    reward: "+200 coins",
    deck: [
      { name: "Void Claw",     species: "Shadow Cat",   basePower: 6,  cardClass: "shadow", health: 65, energy: 75, rarity: 40 },
      { name: "Phase Stalker", species: "Shadow Cat",   basePower: 7,  cardClass: "shadow", health: 70, energy: 80, rarity: 50 },
      { name: "Null Pounce",   species: "Void Panther", basePower: 8,  cardClass: "shadow", health: 75, energy: 85, rarity: 55 },
      { name: "Dark Whisker",  species: "Shadow Cat",   basePower: 5,  cardClass: "shadow", health: 55, energy: 65, rarity: 35 },
      { name: "Spirit Fang",   species: "Phantom Cat",  basePower: 7,  cardClass: "shadow", health: 80, energy: 90, rarity: 60 },
      { name: "Void Queen",    species: "Shadow Beast", basePower: 10, cardClass: "shadow", health: 100, energy: 95, rarity: 80 },
    ],
  },
  {
    id: "abyss-fish",
    name: "Abyss Fish",
    title: "The Deep Devourer",
    cardClass: "swamp",
    difficulty: 3,
    description: "A leviathan from the darkest depths. Its regenerative scales absorb magic like a sponge.",
    lore: "Dredged from a sunken dimension, it carries the crushing weight of drowned civilizations within its scales. Those who face it rarely surface.",
    color: "text-green-400",
    borderColor: "border-green-500/50",
    bgGradient: "from-green-950/60 to-green-900/20",
    glowColor: "shadow-green-500/20",
    achievementId: "boss-abyss-fish",
    achievementName: "Depth Walker",
    achievementDesc: "Defeated the Abyss Fish boss",
    reward: "+300 coins",
    deck: [
      { name: "Sludge Pike",     species: "Swamp Fish",   basePower: 7,  cardClass: "swamp",   health: 80,  energy: 70,  rarity: 50 },
      { name: "Mire Eel",        species: "Mud Eel",      basePower: 6,  cardClass: "swamp",   health: 75,  energy: 65,  rarity: 45 },
      { name: "Toxic Fang",      species: "Swamp Viper",  basePower: 8,  cardClass: "serpent", health: 85,  energy: 75,  rarity: 55 },
      { name: "Plague Leech",    species: "Swamp Slug",   basePower: 5,  cardClass: "swamp",   health: 70,  energy: 60,  rarity: 40 },
      { name: "Deep Kraken",     species: "Swamp Horror", basePower: 9,  cardClass: "swamp",   health: 95,  energy: 85,  rarity: 70 },
      { name: "Abyss Leviathan", species: "Mud Drake",    basePower: 12, cardClass: "swamp",   health: 110, energy: 100, rarity: 90 },
    ],
  },
  {
    id: "storm-bird",
    name: "Storm Bird",
    title: "The Sky Reaper",
    cardClass: "fire",
    difficulty: 4,
    description: "A phoenix consumed entirely by storm-fire. It leaves only scorched silence in its wake.",
    lore: "The last burning fragment of a dead star, still blazing bright enough to blind the bravest warriors. To face it is to face oblivion itself.",
    color: "text-red-400",
    borderColor: "border-red-500/50",
    bgGradient: "from-red-950/60 to-red-900/20",
    glowColor: "shadow-red-500/20",
    achievementId: "boss-storm-bird",
    achievementName: "Sky Conqueror",
    achievementDesc: "Defeated the Storm Bird boss",
    reward: "+500 coins",
    deck: [
      { name: "Ember Wing",     species: "Fire Bird",    basePower: 8,  cardClass: "fire", health: 80,  energy: 90,  rarity: 60 },
      { name: "Scorched Talon", species: "Fire Hawk",    basePower: 9,  cardClass: "fire", health: 85,  energy: 95,  rarity: 65 },
      { name: "Ash Feather",    species: "Ash Bird",     basePower: 7,  cardClass: "fire", health: 75,  energy: 80,  rarity: 55 },
      { name: "Thunder Beak",   species: "Storm Raven",  basePower: 10, cardClass: "fire", health: 95,  energy: 100, rarity: 75 },
      { name: "Flame Crown",    species: "Fire Phoenix", basePower: 11, cardClass: "fire", health: 100, energy: 100, rarity: 80 },
      { name: "Storm Reaper",   species: "Sky Titan",    basePower: 14, cardClass: "fire", health: 120, energy: 115, rarity: 99 },
    ],
  },
];

export function loadBossDefeats(): string[] {
  try { return JSON.parse(localStorage.getItem("boss-defeats") || "[]"); } catch { return []; }
}

export function saveBossDefeat(bossId: string) {
  try {
    const defeats = loadBossDefeats();
    if (!defeats.includes(bossId)) {
      defeats.push(bossId);
      localStorage.setItem("boss-defeats", JSON.stringify(defeats));
    }
  } catch { /* silent */ }
}
