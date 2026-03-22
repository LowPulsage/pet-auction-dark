import { useState, useEffect, useCallback, useRef } from "react";
import { BOSSES, loadBossDefeats, saveBossDefeat } from "@/lib/boss-data";
import type { BossData } from "@/lib/boss-data";
import { motion, AnimatePresence } from "framer-motion";
import {
  Swords, Shield, Skull, Zap, Activity, Star, ChevronRight,
  RotateCcw, Trophy, X, Check, Clock, Flame, Wind, Droplets,
  Bone, Eye, AlertCircle, Sparkles, Package, BedDouble,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useLocale } from "@/context/locale-context";
import { cn } from "@/lib/utils";
import { Link, useSearch } from "wouter";

/* ─── Sound Engine ───────────────────────────────────────────── */
let _audioCtx: AudioContext | null = null;
function getAC() {
  if (!_audioCtx) _audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
  return _audioCtx;
}
function _note(freq: number, type: OscillatorType, dur: number, vol = 0.18, t0 = 0) {
  const ac = getAC();
  const osc = ac.createOscillator(); const gain = ac.createGain();
  osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, ac.currentTime + t0);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + t0 + dur);
  osc.connect(gain); gain.connect(ac.destination);
  osc.start(ac.currentTime + t0); osc.stop(ac.currentTime + t0 + dur);
}
function playArenaSound(type: "select" | "deselect" | "play" | "pass" | "roundWin" | "roundLose" | "victory" | "defeat") {
  try {
    switch (type) {
      case "select":
        _note(440, "sine", 0.1, 0.2); _note(660, "sine", 0.12, 0.15, 0.07); break;
      case "deselect":
        _note(440, "sine", 0.08, 0.15); _note(330, "sine", 0.1, 0.12, 0.06); break;
      case "play":
        _note(220, "sawtooth", 0.05, 0.12); _note(440, "square", 0.18, 0.18, 0.05); _note(660, "sine", 0.25, 0.14, 0.12); break;
      case "pass":
        _note(300, "sine", 0.18, 0.1); _note(240, "sine", 0.22, 0.08, 0.12); break;
      case "roundWin":
        [523, 659, 784].forEach((f, i) => _note(f, "sine", 0.35, 0.22, i * 0.1)); break;
      case "roundLose":
        [300, 220, 165].forEach((f, i) => _note(f, "sawtooth", 0.3, 0.14, i * 0.12)); break;
      case "victory":
        [523, 659, 784, 1046].forEach((f, i) => _note(f, "sine", 0.55, 0.28, i * 0.13));
        _note(1046, "sine", 0.9, 0.2, 0.65); break;
      case "defeat":
        [300, 220, 165, 110].forEach((f, i) => _note(f, "sawtooth", 0.45, 0.14, i * 0.16)); break;
    }
  } catch { /* silent fail */ }
}

/* ─── Shop Inventory helpers ─────────────────────────────────── */
interface InventoryItem { id: string; name: string; bonusValue: number; }
function loadInventory(): InventoryItem[] {
  try { return JSON.parse(localStorage.getItem("arena-inventory") || "[]"); } catch { return []; }
}
function removeInventoryItem(id: string) {
  try {
    const inv: InventoryItem[] = JSON.parse(localStorage.getItem("arena-inventory") || "[]");
    const idx = inv.findIndex(i => i.id === id);
    if (idx !== -1) { inv.splice(idx, 1); localStorage.setItem("arena-inventory", JSON.stringify(inv)); }
  } catch { /* silent */ }
}

/* ─── Types ─────────────────────────────────────────────────── */
type CardClass = "swamp" | "bone" | "shadow" | "beast" | "serpent" | "fire" | "other";

interface BattleCard {
  id: string;
  name: string;
  species: string;
  imageUrl: string | null;
  basePower: number;
  bonus: number;
  itemBonus?: number;
  health: number;
  energy: number;
  rarity: number;
  cardClass: CardClass;
  auctionStatus?: string;
  petMode?: string;
  isAI?: boolean;
}

interface RoundResult {
  winner: "player" | "ai" | "draw";
  playerPower: number;
  aiPower: number;
}

type Phase = "battle" | "result";
type Turn = "player" | "ai";

interface GameState {
  phase: Phase;
  playerHand: BattleCard[];
  aiHand: BattleCard[];
  playerBoard: BattleCard[];
  aiBoard: BattleCard[];
  playerPassed: boolean;
  aiPassed: boolean;
  turn: Turn;
  round: number;
  roundResults: RoundResult[];
  playerWins: number;
  aiWins: number;
  statusMsg: string;
  lastAiCard: string | null;
}

interface ArenaStats {
  arenaWins: number;
  arenaLosses: number;
}

/* ─── Species class mapping ──────────────────────────────────── */
function getCardClass(species: string): CardClass {
  const s = species.toLowerCase();
  if (s.includes("toad") || s.includes("swamp") || s.includes("bog") || s.includes("slug") || s.includes("sludge")) return "swamp";
  if (s.includes("bone") || s.includes("skeleton") || s.includes("undead") || s.includes("death") || s.includes("lich") || s.includes("grave")) return "bone";
  if (s.includes("shadow") || s.includes("dark") || s.includes("void") || s.includes("phantom") || s.includes("night")) return "shadow";
  if (s.includes("wolf") || s.includes("boar") || s.includes("bear") || s.includes("beast") || s.includes("lion") || s.includes("fang")) return "beast";
  if (s.includes("serpent") || s.includes("snake") || s.includes("wyrm") || s.includes("eel") || s.includes("viper")) return "serpent";
  if (s.includes("fire") || s.includes("flame") || s.includes("ember") || s.includes("inferno") || s.includes("cinder")) return "fire";
  return "other";
}

const CLASS_META: Record<CardClass, { label: string; color: string; glow: string; icon: React.ReactNode }> = {
  swamp:  { label: "Swamp",   color: "text-green-400",  glow: "shadow-green-500/50",  icon: <Droplets className="w-3 h-3" /> },
  bone:   { label: "Bone",    color: "text-amber-300",  glow: "shadow-amber-400/50",  icon: <Bone     className="w-3 h-3" /> },
  shadow: { label: "Shadow",  color: "text-purple-400", glow: "shadow-purple-500/50", icon: <Eye      className="w-3 h-3" /> },
  beast:  { label: "Beast",   color: "text-orange-400", glow: "shadow-orange-400/50", icon: <Wind     className="w-3 h-3" /> },
  serpent:{ label: "Serpent", color: "text-teal-400",   glow: "shadow-teal-400/50",   icon: <Activity className="w-3 h-3" /> },
  fire:   { label: "Fire",    color: "text-red-400",    glow: "shadow-red-500/50",    icon: <Flame    className="w-3 h-3" /> },
  other:  { label: "Other",   color: "text-gray-400",   glow: "shadow-gray-400/30",   icon: <Star     className="w-3 h-3" /> },
};

/* ─── Power calculation ──────────────────────────────────────── */
function calcBasePower(health: number, energy: number, rarity: number): number {
  return Math.max(1, Math.round((health + energy + rarity) / 30));
}

/* ─── Combo calculation ──────────────────────────────────────── */
interface ComboInfo { cardClass: CardClass; count: number; bonus: number; }

function calcCombos(board: BattleCard[]): { cards: BattleCard[]; combos: ComboInfo[] } {
  const classCounts: Partial<Record<CardClass, number>> = {};
  board.forEach(c => {
    if (c.cardClass !== "other") classCounts[c.cardClass] = (classCounts[c.cardClass] ?? 0) + 1;
  });
  const combos: ComboInfo[] = [];
  const bonusMap: Partial<Record<CardClass, number>> = {};
  Object.entries(classCounts).forEach(([cls, count]) => {
    const cardClass = cls as CardClass;
    if (count >= 3) { bonusMap[cardClass] = 5; combos.push({ cardClass, count, bonus: 5 }); }
    else if (count === 2) { bonusMap[cardClass] = 2; combos.push({ cardClass, count, bonus: 2 }); }
  });
  return { cards: board.map(c => ({ ...c, bonus: bonusMap[c.cardClass] ?? 0 })), combos };
}

function withCombos(board: BattleCard[]) { return calcCombos(board).cards; }
function totalPower(board: BattleCard[]) { return board.reduce((s, c) => s + c.basePower + c.bonus + (c.itemBonus ?? 0), 0); }

/* ─── AI deck ────────────────────────────────────────────────── */
const AI_TEMPLATES: Omit<BattleCard, "id" | "bonus" | "isAI">[] = [
  { name: "Grimfang",   species: "Shadow Wolf",    basePower: 6, cardClass: "shadow",  imageUrl: null, health: 70, energy: 65, rarity: 40 },
  { name: "Rotbone",    species: "Plague Toad",    basePower: 4, cardClass: "swamp",   imageUrl: null, health: 50, energy: 45, rarity: 20 },
  { name: "Voidclaw",   species: "Bone Drake",     basePower: 8, cardClass: "bone",    imageUrl: null, health: 90, energy: 80, rarity: 70 },
  { name: "Sludgemaw",  species: "Swamp Horror",   basePower: 5, cardClass: "swamp",   imageUrl: null, health: 60, energy: 55, rarity: 30 },
  { name: "Deathmaw",   species: "Bone Titan",     basePower: 7, cardClass: "bone",    imageUrl: null, health: 85, energy: 75, rarity: 60 },
  { name: "Hexspider",  species: "Shadow Crawler", basePower: 3, cardClass: "shadow",  imageUrl: null, health: 35, energy: 30, rarity: 15 },
  { name: "Emberfist",  species: "Fire Golem",     basePower: 5, cardClass: "fire",    imageUrl: null, health: 65, energy: 60, rarity: 35 },
  { name: "Thornback",  species: "Beast Boar",     basePower: 4, cardClass: "beast",   imageUrl: null, health: 55, energy: 50, rarity: 25 },
  { name: "Mirewraith", species: "Swamp Wraith",   basePower: 6, cardClass: "swamp",   imageUrl: null, health: 72, energy: 68, rarity: 45 },
  { name: "Skullhowl",  species: "Bone Hound",     basePower: 5, cardClass: "bone",    imageUrl: null, health: 62, energy: 58, rarity: 33 },
];

function buildAiDeck(): BattleCard[] {
  return [...AI_TEMPLATES].sort(() => Math.random() - 0.5).slice(0, 6).map((t, i) => ({ ...t, id: `ai-${i}`, bonus: 0, isAI: true }));
}

function buildBossDeck(boss: BossData): BattleCard[] {
  return boss.deck.map((t, i) => ({ ...t, id: `boss-${i}`, bonus: 0, imageUrl: null, isAI: true }));
}

const DIFFICULTY_STARS = (n: 1 | 2 | 3 | 4) => "★".repeat(n) + "☆".repeat(4 - n);

/* ─── API types ──────────────────────────────────────────────── */
interface PetEntry {
  pet: { id: number; name: string; species: string; health: number; energy: number; rarity: number; imageUrl: string | null; mode: string };
  auction: { status: string; currentBidder: string | null };
}

function petToCard(e: PetEntry): BattleCard {
  const { pet, auction } = e;
  return {
    id: `pet-${pet.id}`, name: pet.name, species: pet.species, imageUrl: pet.imageUrl,
    basePower: calcBasePower(pet.health, pet.energy, pet.rarity), bonus: 0,
    health: pet.health, energy: pet.energy, rarity: pet.rarity, cardClass: getCardClass(pet.species),
    auctionStatus: auction.status,
    petMode: pet.mode,
  };
}

/* ─── Card hex palette ───────────────────────────────────────── */
const CLASS_HEX: Record<CardClass, string> = {
  swamp: "#4ade80", bone: "#fbbf24", shadow: "#c084fc",
  beast: "#fb923c", serpent: "#2dd4bf", fire: "#f87171", other: "#6b7280",
};

/* ─── Card component ─────────────────────────────────────────── */
function BattleCardUI({
  card, onClick, disabled, size = "md", glow, highlight, className: extraClass,
}: {
  card: BattleCard; onClick?: () => void; disabled?: boolean; size?: "sm" | "md" | "lg"; glow?: boolean; highlight?: boolean; className?: string;
}) {
  const totalPow = card.basePower + card.bonus + (card.itemBonus ?? 0);
  const totalBonus = card.bonus + (card.itemBonus ?? 0);
  const meta = CLASS_META[card.cardClass];
  const hex = CLASS_HEX[card.cardClass];
  const isClickable = !!onClick && !disabled;

  const sizeMap = { sm: "w-24 h-36", md: "w-32 h-48", lg: "w-36 h-56" };

  return (
    <motion.div
      layout
      initial={{ scale: 0.75, opacity: 0, y: 20 }}
      animate={{ scale: 1, opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 22 } }}
      exit={{ scale: 0.6, opacity: 0, y: -10, transition: { duration: 0.2 } }}
      whileHover={isClickable ? { scale: 1.08, y: -6, transition: { type: "spring", stiffness: 400, damping: 20 } } : undefined}
      whileTap={isClickable ? { scale: 0.94 } : undefined}
      onClick={isClickable ? onClick : undefined}
      className={cn(
        "relative rounded-xl overflow-hidden select-none flex flex-col flex-shrink-0",
        extraClass || sizeMap[size],
        isClickable ? "cursor-pointer" : "cursor-default",
        disabled ? "opacity-40 grayscale" : "",
      )}
      style={{
        border: `2px solid ${highlight ? hex : card.isAI ? "#7f1d1d60" : hex + "45"}`,
        boxShadow: highlight
          ? `0 0 18px 3px ${hex}60, inset 0 0 12px ${hex}15`
          : (glow || totalBonus > 0)
            ? `0 0 12px 2px ${hex}35`
            : "none",
      }}
    >
      {/* Colored class strip at top */}
      <div className="h-[3px] w-full flex-shrink-0" style={{ background: hex }} />

      {/* Image area */}
      <div className="flex-1 relative overflow-hidden" style={{ background: `linear-gradient(135deg, ${hex}10, #000)` }}>
        {card.imageUrl ? (
          <img src={card.imageUrl} alt={card.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1">
            <Skull className="w-8 h-8 opacity-20" style={{ color: hex }} />
            <span className="text-[8px] font-mono opacity-30 uppercase tracking-wider" style={{ color: hex }}>{meta.label}</span>
          </div>
        )}

        {/* Bottom gradient on image */}
        <div className="absolute inset-x-0 bottom-0 h-10 pointer-events-none"
          style={{ background: "linear-gradient(to top, rgba(0,0,0,0.9) 0%, transparent 100%)" }} />

        {/* Power badge */}
        <div
          className="absolute top-1.5 right-1.5 min-w-[26px] h-[26px] rounded-full flex items-center justify-center text-[11px] font-black font-mono shadow-lg z-10"
          style={{ background: "#0a0a0a", border: `1.5px solid ${hex}`, color: hex }}
        >
          {totalPow}
        </div>

        {/* Bonus badge */}
        {totalBonus > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            className="absolute top-1.5 left-1.5 h-[20px] px-1.5 rounded-full flex items-center text-[9px] font-bold shadow z-10"
            style={{ background: "#92400e", color: "#fde68a", border: "1px solid #f59e0b80" }}
          >
            +{totalBonus}
          </motion.div>
        )}

        {/* Class icon floating bottom-left over gradient */}
        <div className="absolute bottom-1 left-1.5 flex items-center gap-0.5 z-10" style={{ color: hex }}>
          {meta.icon}
        </div>
      </div>

      {/* Bottom info */}
      <div className="px-1.5 py-1.5 flex flex-col gap-0.5 bg-black/90">
        <p className="text-[10px] font-bold truncate leading-tight text-white/95">{card.name}</p>
        <p className="text-[8px] font-mono truncate leading-tight opacity-60" style={{ color: hex }}>{card.species}</p>
        <div className="flex flex-col gap-0.5 mt-0.5">
          <div className="flex items-center gap-1">
            <Activity className="w-2 h-2 text-red-400 flex-shrink-0" />
            <div className="flex-1 h-[3px] bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-red-500 rounded-full transition-all" style={{ width: `${Math.min(100, card.health)}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Zap className="w-2 h-2 text-yellow-400 flex-shrink-0" />
            <div className="flex-1 h-[3px] bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-yellow-400 rounded-full transition-all" style={{ width: `${Math.min(100, card.energy)}%` }} />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function FaceDownCard({ size = "md" }: { size?: "sm" | "md" }) {
  const sizeMap = { sm: "w-24 h-36", md: "w-32 h-48" };
  return (
    <div
      className={cn("rounded-xl overflow-hidden flex flex-col flex-shrink-0", sizeMap[size])}
      style={{ border: "2px solid #7f1d1d40", background: "linear-gradient(145deg, #1a0505 0%, #0a0000 100%)" }}
    >
      <div className="h-[3px] bg-red-900/70" />
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-2">
        <div className="grid grid-cols-3 gap-1 opacity-15">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="w-2 h-2 rotate-45 bg-red-700 rounded-sm" />
          ))}
        </div>
        <Skull className="w-5 h-5 text-red-900 opacity-30" />
        <div className="grid grid-cols-3 gap-1 opacity-15">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="w-2 h-2 rotate-45 bg-red-700 rounded-sm" />
          ))}
        </div>
      </div>
    </div>
  );
}

function RoundDot({ result }: { result: RoundResult | undefined }) {
  if (!result) return <div className="w-4 h-4 rounded-full border-2 border-border/60 bg-background" />;
  const color = result.winner === "player" ? "bg-primary border-primary" : result.winner === "ai" ? "bg-red-600 border-red-600" : "bg-muted border-muted-foreground";
  return (
    <motion.div
      initial={{ scale: 0 }}
      animate={{ scale: 1, transition: { type: "spring", stiffness: 400 } }}
      className={cn("w-4 h-4 rounded-full border-2", color)}
    />
  );
}

function ComboPanel({ combos, t }: { combos: ComboInfo[]; t: any }) {
  if (combos.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1">
      {combos.map(c => {
        const meta = CLASS_META[c.cardClass];
        const key = `combo${c.cardClass.charAt(0).toUpperCase() + c.cardClass.slice(1)}` as keyof typeof t.arena;
        const label = (t.arena[key] as string) ?? t.arena.comboGeneric;
        return (
          <motion.span
            key={c.cardClass}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className={cn("flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full border bg-background/60", meta.color, "border-current/40")}
          >
            <Sparkles className="w-2.5 h-2.5" />
            {label} +{c.bonus} ({c.count}×)
          </motion.span>
        );
      })}
    </div>
  );
}

/* ─── Round result overlay ───────────────────────────────────── */
function RoundOverlay({ result, onDone }: { result: RoundResult | null; onDone: () => void }) {
  useEffect(() => {
    if (!result) return;
    const t = setTimeout(onDone, 1800);
    return () => clearTimeout(t);
  }, [result, onDone]);

  return (
    <AnimatePresence>
      {result && (
        <motion.div
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1, transition: { type: "spring", stiffness: 350, damping: 18 } }}
          exit={{ opacity: 0, scale: 1.2, transition: { duration: 0.3 } }}
          className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none"
        >
          <div className={cn(
            "px-8 py-4 rounded-2xl border-2 backdrop-blur-md text-center shadow-2xl",
            result.winner === "player" ? "border-primary bg-primary/20 shadow-primary/40" :
            result.winner === "ai" ? "border-red-500 bg-red-950/40 shadow-red-700/40" :
            "border-muted-foreground bg-background/60",
          )}>
            <div className={cn("font-display text-3xl font-black tracking-widest",
              result.winner === "player" ? "text-primary" : result.winner === "ai" ? "text-red-400" : "text-muted-foreground")}>
              {result.winner === "player" ? "⚔ ROUND WON" : result.winner === "ai" ? "💀 ROUND LOST" : "≡ DRAW"}
            </div>
            <div className="text-sm font-mono text-muted-foreground mt-1">
              {result.playerPower} vs {result.aiPower}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ─── Game Setup ─────────────────────────────────────────────── */
function GameSetup({ allCards, onStart, t, disabled: outerDisabled }: { allCards: BattleCard[]; onStart: (deck: BattleCard[]) => void; t: any; disabled?: boolean }) {
  const [selected, setSelected]       = useState<BattleCard[]>([]);
  const [pendingItem, setPendingItem] = useState<InventoryItem | null>(null);
  const [inventory, setInventory]     = useState<InventoryItem[]>(() => loadInventory());

  const refreshInventory = () => setInventory(loadInventory());

  const toggle = (card: BattleCard) => {
    if (card.petMode === "rest") return;
    if (pendingItem) return; // ignore card toggles while item picker is open
    setSelected(prev => {
      const exists = prev.find(c => c.id === card.id);
      if (exists) { playArenaSound("deselect"); return prev.filter(c => c.id !== card.id); }
      if (prev.length >= 5) return prev;
      playArenaSound("select");
      return [...prev, card];
    });
  };

  /* Apply an item to a specific selected card — called from the picker panel */
  const applyItemToCard = (item: InventoryItem, cardId: string) => {
    setSelected(prev => prev.map(c => c.id === cardId ? { ...c, itemBonus: (c.itemBonus ?? 0) + item.bonusValue } : c));
    removeInventoryItem(item.id);
    refreshInventory();
    setPendingItem(null);
  };

  /* Open / close the item picker */
  const openPicker = (item: InventoryItem) => {
    if (selected.length === 0) return;
    setPendingItem(prev => prev?.id === item.id && prev !== null ? null : item);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold">{t.arena.pickTitle}</h2>
        <p className="text-muted-foreground text-sm mt-1">{t.arena.pickHint}</p>
        <p className="text-primary font-mono text-xs mt-2">
          {t.arena.selectCards.replace("{n}", String(selected.length))}
        </p>
      </div>

      {allCards.length === 0 ? (
        <div className="flex items-center gap-3 text-muted-foreground py-8">
          <AlertCircle className="w-5 h-5" />
          <span>{t.arena.noCards}</span>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {allCards.map((card, i) => {
            const isSel = !!selected.find(c => c.id === card.id);
            const selCard = selected.find(c => c.id === card.id);
            const isRecovering = card.petMode === "rest";
            const isDisabled = isRecovering || (!isSel && selected.length >= 5) || !!pendingItem;
            return (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }}
                className="relative"
              >
                <BattleCardUI
                  card={selCard ?? card}
                  onClick={() => toggle(card)}
                  highlight={isSel}
                  disabled={isDisabled}
                  className="w-full min-h-[9rem]"
                />
                {isSel && (
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}
                    className="absolute top-2 left-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center shadow-lg pointer-events-none">
                    <Check className="w-3 h-3 text-primary-foreground" />
                  </motion.div>
                )}
                {isRecovering && (
                  <div className="absolute bottom-1 left-0 right-0 flex justify-center pointer-events-none">
                    <span className="flex items-center gap-1 bg-blue-950/90 border border-blue-500/40 text-blue-300 text-[9px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-full">
                      <BedDouble className="w-2.5 h-2.5" /> Recovering
                    </span>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Item Inventory */}
      {inventory.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground uppercase tracking-widest">
            <Package className="w-3.5 h-3.5" />
            <span>Your Items</span>
            {selected.length === 0 && (
              <span className="text-amber-500/70 normal-case tracking-normal">(select a card first)</span>
            )}
          </div>

          {/* Item buttons */}
          <div className="flex flex-wrap gap-2">
            {inventory.map((item, idx) => (
              <motion.button
                key={`${item.id}-${idx}`}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1, transition: { delay: idx * 0.05 } }}
                whileHover={selected.length > 0 ? { scale: 1.05 } : undefined}
                whileTap={selected.length > 0 ? { scale: 0.95 } : undefined}
                onClick={() => openPicker(item)}
                disabled={selected.length === 0}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-all",
                  pendingItem?.id === item.id
                    ? "border-amber-400 bg-amber-400/20 text-amber-300 shadow-lg shadow-amber-400/20"
                    : "border-purple-500/40 bg-purple-950/40 text-purple-300 hover:border-purple-400 hover:bg-purple-900/40",
                  selected.length === 0 ? "opacity-40 cursor-not-allowed" : "cursor-pointer"
                )}
              >
                <Sparkles className="w-3 h-3" />
                {item.name}
                <span className="text-[10px] opacity-70">+{item.bonusValue}</span>
              </motion.button>
            ))}
          </div>

          {/* Card picker panel — appears when an item is selected */}
          <AnimatePresence>
            {pendingItem && selected.length > 0 && (
              <motion.div
                key="item-picker"
                initial={{ opacity: 0, y: -8, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.97, transition: { duration: 0.15 } }}
                className="rounded-xl border border-amber-400/30 bg-amber-950/20 p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <p className="font-mono text-xs text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="w-3 h-3" />
                    Apply <strong>{pendingItem.name}</strong> (+{pendingItem.bonusValue}) to:
                  </p>
                  <button
                    onClick={() => setPendingItem(null)}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {selected.map(card => (
                    <button
                      key={card.id}
                      onClick={() => applyItemToCard(pendingItem, card.id)}
                      className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 text-amber-200 text-xs font-mono hover:bg-amber-400/20 hover:border-amber-400/70 transition-all active:scale-95"
                    >
                      {card.imageUrl
                        ? <img src={card.imageUrl} className="w-5 h-5 rounded-full object-cover border border-amber-400/30" alt={card.name} />
                        : <Skull className="w-4 h-4 opacity-50" />
                      }
                      {card.name}
                      <span className="opacity-60 text-[10px]">pw:{card.basePower + (card.itemBonus ?? 0)}</span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}

      <Button disabled={selected.length < 1 || outerDisabled} onClick={() => onStart(selected)} className="gap-2 w-full" size="lg">
        <Swords className="w-5 h-5" />
        {t.arena.battleBtn}
        <ChevronRight className="w-4 h-4" />
      </Button>
    </motion.div>
  );
}

/* ─── Game Result ─────────────────────────────────────────────── */
function GameResult({ playerWins, aiWins, stats, onPlayAgain, t }: {
  playerWins: number; aiWins: number; stats: ArenaStats | null; onPlayAgain: () => void; t: any;
}) {
  const winner = playerWins > aiWins ? "player" : playerWins < aiWins ? "ai" : "draw";
  const labelKey = winner === "player" ? "victory" : winner === "ai" ? "defeat" : "draw";
  const color = winner === "player" ? "text-primary" : winner === "ai" ? "text-red-400" : "text-muted-foreground";
  const Icon = winner === "player" ? Trophy : winner === "ai" ? Skull : Shield;

  useEffect(() => {
    const timer = setTimeout(() => playArenaSound(winner === "player" ? "victory" : "defeat"), 400);
    return () => clearTimeout(timer);
  }, []); // eslint-disable-line

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center gap-8 py-16">
      <motion.div
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0, transition: { type: "spring", stiffness: 250, damping: 15, delay: 0.1 } }}
      >
        <div className={cn("w-24 h-24 rounded-full flex items-center justify-center border-2",
          winner === "player" ? "border-primary bg-primary/10 shadow-xl shadow-primary/30" :
          winner === "ai" ? "border-red-500 bg-red-950/30 shadow-xl shadow-red-700/30" :
          "border-muted bg-muted/20")}>
          <Icon className={cn("w-12 h-12", color)} />
        </div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.3 } }} className="text-center space-y-2">
        <h2 className={cn("font-display text-5xl font-black tracking-widest", color)}>{t.arena[labelKey]}</h2>
        <p className="text-muted-foreground font-mono text-sm">{playerWins} – {aiWins}</p>
      </motion.div>

      {stats && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.5 } }}
          className="flex gap-6 px-6 py-3 rounded-xl border border-border/40 bg-card/50 text-center font-mono text-sm">
          <div>
            <div className="text-2xl font-bold text-primary">{stats.arenaWins}</div>
            <div className="text-muted-foreground text-xs">Wins</div>
          </div>
          <div className="w-px bg-border/40" />
          <div>
            <div className="text-2xl font-bold text-red-400">{stats.arenaLosses}</div>
            <div className="text-muted-foreground text-xs">Losses</div>
          </div>
        </motion.div>
      )}

      <Button onClick={onPlayAgain} size="lg" className="gap-2">
        <RotateCcw className="w-4 h-4" />
        {t.arena.playAgain}
      </Button>
    </motion.div>
  );
}

/* ─── Main Game Battle ───────────────────────────────────────── */
function GameBattle({ initialPlayerHand, initialAiHand, t, onResult }: {
  initialPlayerHand: BattleCard[];
  initialAiHand: BattleCard[];
  t: any;
  onResult: (playerWins: number, aiWins: number) => void;
}) {
  const [state, setState] = useState<GameState>({
    phase: "battle",
    playerHand: initialPlayerHand,
    aiHand: initialAiHand,
    playerBoard: [], aiBoard: [],
    playerPassed: false, aiPassed: false,
    turn: "player", round: 1,
    roundResults: [], playerWins: 0, aiWins: 0,
    statusMsg: "", lastAiCard: null,
  });
  const [roundPopup, setRoundPopup] = useState<RoundResult | null>(null);
  const popupShown = useRef(false);

  /* ── helpers ── */
  const endRound = useCallback((gs: GameState): GameState => {
    const pp = totalPower(withCombos(gs.playerBoard));
    const ap = totalPower(withCombos(gs.aiBoard));
    const winner = pp > ap ? "player" : pp < ap ? "ai" : "draw";
    const result: RoundResult = { winner, playerPower: pp, aiPower: ap };
    const newPW = gs.playerWins + (winner === "player" ? 1 : 0);
    const newAW = gs.aiWins + (winner === "ai" ? 1 : 0);
    const newResults = [...gs.roundResults, result];

    /* play round sound */
    setTimeout(() => playArenaSound(winner === "player" ? "roundWin" : "roundLose"), 100);

    /* show round popup */
    popupShown.current = false;
    setTimeout(() => setRoundPopup(result), 50);

    if (newPW >= 2 || newAW >= 2 || newResults.length >= 3) {
      return { ...gs, phase: "result", roundResults: newResults, playerWins: newPW, aiWins: newAW, statusMsg: "", lastAiCard: null };
    }
    return {
      ...gs,
      playerBoard: [], aiBoard: [],
      playerPassed: false, aiPassed: false,
      turn: "player", round: gs.round + 1,
      roundResults: newResults, playerWins: newPW, aiWins: newAW,
      statusMsg: "", lastAiCard: null,
    };
  }, []);

  const doAiMove = useCallback((gs: GameState): GameState => {
    /* AI has already passed or has no cards → force pass */
    if (gs.aiPassed || gs.aiHand.length === 0) {
      const next = { ...gs, aiPassed: true, turn: "player" as Turn, statusMsg: t.arena.aiPassed, lastAiCard: null };
      if (next.playerPassed) return endRound(next);
      return next;
    }

    const playerPow = totalPower(withCombos(gs.playerBoard));
    const aiPow = totalPower(withCombos(gs.aiBoard));

    /* AI strategy: pass if leading comfortably */
    if (aiPow > playerPow + 4 && gs.aiHand.length > 1) {
      const next = { ...gs, aiPassed: true, turn: "player" as Turn, statusMsg: t.arena.aiPassed, lastAiCard: null };
      if (next.playerPassed) return endRound(next);
      return next;
    }

    /* Play the strongest card */
    const sorted = [...gs.aiHand].sort((a, b) => (b.basePower + b.bonus) - (a.basePower + a.bonus));
    const cardToPlay = sorted[0];

    const newAiBoard = withCombos([...gs.aiBoard, { ...cardToPlay, bonus: 0 }]);
    const newAiHand  = gs.aiHand.filter(c => c.id !== cardToPlay.id);

    const next: GameState = {
      ...gs,
      aiBoard: newAiBoard,
      aiHand: newAiHand,
      /* ── BUG FIX: if player passed, keep AI's turn ── */
      turn: gs.playerPassed ? "ai" : "player",
      statusMsg: "",
      lastAiCard: cardToPlay.id,
    };

    /* end round when AI plays last card while player has passed */
    if (next.playerPassed && next.aiHand.length === 0) return endRound(next);
    return next;
  }, [endRound, t]);

  /* ── Player actions ── */
  const playerPlayCard = (card: BattleCard) => {
    if (state.turn !== "player" || state.playerPassed) return;
    playArenaSound("play");

    setState(prev => {
      if (prev.turn !== "player" || prev.playerPassed) return prev;
      const newBoard = withCombos([...prev.playerBoard, { ...card, bonus: 0 }]);
      const newHand  = prev.playerHand.filter(c => c.id !== card.id);
      const afterPlay: GameState = { ...prev, playerBoard: newBoard, playerHand: newHand, turn: "ai", statusMsg: t.arena.waitingAI, lastAiCard: null };

      /* if AI already passed, keep it player's turn */
      if (afterPlay.aiPassed) {
        if (newHand.length === 0) return endRound(afterPlay);
        return { ...afterPlay, turn: "player", statusMsg: "" };
      }
      return afterPlay;
    });
  };

  const playerPass = () => {
    if (state.turn !== "player" || state.playerPassed) return;
    playArenaSound("pass");
    setState(prev => {
      if (prev.turn !== "player" || prev.playerPassed) return prev;
      const next = { ...prev, playerPassed: true, turn: "ai" as Turn, statusMsg: t.arena.youPassed, lastAiCard: null };
      if (next.aiPassed) return endRound(next);
      return next;
    });
  };

  /* ── Auto-pass when player has no cards left ── */
  useEffect(() => {
    if (state.phase !== "battle") return;
    if (state.turn !== "player") return;
    if (state.playerPassed) return;
    if (state.playerHand.length > 0) return;
    const timer = setTimeout(() => {
      setState(prev => {
        if (prev.phase !== "battle" || prev.turn !== "player" || prev.playerPassed || prev.playerHand.length > 0) return prev;
        const next = { ...prev, playerPassed: true, turn: "ai" as Turn, statusMsg: t.arena.youPassed, lastAiCard: null };
        if (next.aiPassed) return endRound(next);
        return next;
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [state.phase, state.turn, state.playerPassed, state.playerHand.length, endRound, t]);

  /* ── AI useEffect ── KEY FIX: depends on aiBoard.length so it re-fires after every AI play ── */
  useEffect(() => {
    if (state.phase !== "battle" || state.turn !== "ai") return;
    const timer = setTimeout(() => {
      setState(prev => {
        if (prev.phase !== "battle" || prev.turn !== "ai") return prev;
        return doAiMove(prev);
      });
    }, 950);
    return () => clearTimeout(timer);
  }, [state.phase, state.turn, state.aiBoard.length, doAiMove]); // eslint-disable-line

  /* ── Game over ── */
  useEffect(() => {
    if (state.phase !== "result") return;
    const timer = setTimeout(() => onResult(state.playerWins, state.aiWins), 2200);
    return () => clearTimeout(timer);
  }, [state.phase, state.playerWins, state.aiWins, onResult]);

  const playerCombos = calcCombos(state.playerBoard).combos;
  const aiCombos     = calcCombos(state.aiBoard).combos;
  const playerPow    = totalPower(withCombos(state.playerBoard));
  const aiPow        = totalPower(withCombos(state.aiBoard));
  const isPlayerTurn = state.turn === "player" && !state.playerPassed;

  return (
    <div className="flex flex-col gap-4 min-h-[600px] relative">
      <RoundOverlay result={roundPopup} onDone={() => setRoundPopup(null)} />

      {/* Round indicators */}
      <div className="flex items-center justify-center gap-6">
        {[1, 2, 3].map(r => (
          <div key={r} className="flex flex-col items-center gap-1">
            <RoundDot result={state.roundResults[r - 1]} />
            <span className="text-[10px] text-muted-foreground font-mono">{t.arena.roundLabel} {r}</span>
          </div>
        ))}
        <div className="ml-4 font-display text-sm text-muted-foreground">{state.playerWins} — {state.aiWins}</div>
      </div>

      {/* Status message */}
      <AnimatePresence mode="wait">
        {state.statusMsg && (
          <motion.div key={state.statusMsg}
            initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="text-center text-sm font-mono text-muted-foreground flex items-center justify-center gap-2">
            {state.turn === "ai" && <Clock className="w-3 h-3 animate-spin" />}
            {state.statusMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Opponent area */}
      <div className="rounded-xl border border-red-900/30 bg-red-950/10 p-4 space-y-3">
        {/* AI hand face-down */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <AnimatePresence>
            {state.aiHand.map((_, i) => (
              <motion.div key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.5 }}>
                <FaceDownCard size="sm" />
              </motion.div>
            ))}
          </AnimatePresence>
          {state.aiPassed && (
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              className="text-xs text-red-400 font-mono ml-2 flex items-center gap-1">
              <X className="w-3 h-3" /> PASS
            </motion.span>
          )}
        </div>

        {/* AI board */}
        <div className="flex items-start gap-2 min-h-[50px]">
          <div className="flex items-center gap-2 flex-1 flex-wrap">
            <AnimatePresence>
              {withCombos(state.aiBoard).map(card => (
                <BattleCardUI key={card.id} card={card} size="sm" highlight={card.id === state.lastAiCard} />
              ))}
            </AnimatePresence>
          </div>
          <div className="text-right shrink-0">
            <motion.div key={aiPow} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="text-xl font-bold font-mono text-red-400">{aiPow}</motion.div>
            <div className="text-[10px] text-muted-foreground">{t.arena.power}</div>
            <div className="mt-1"><ComboPanel combos={aiCombos} t={t} /></div>
          </div>
        </div>
        <div className="text-xs text-muted-foreground font-mono">{t.arena.opponentBoard}</div>
      </div>

      {/* VS strip */}
      <div className="flex items-center gap-3">
        <div className="flex-1 h-px bg-border/40" />
        <div className="flex items-center gap-2 px-4 py-1.5 rounded-full border border-border/40 bg-background text-xs font-mono text-muted-foreground">
          <Swords className="w-3 h-3" />
          {state.round === 1 ? "ROUND 1" : state.round === 2 ? "ROUND 2" : "FINAL"}
        </div>
        <div className="flex-1 h-px bg-border/40" />
      </div>

      {/* Player board */}
      <div className={cn("rounded-xl border p-4 space-y-3 transition-colors",
        isPlayerTurn ? "border-primary/40 bg-primary/5" : "border-border/30 bg-card/30")}>
        <div className="text-xs text-muted-foreground font-mono flex items-center gap-2">
          <span>{t.arena.yourBoard}</span>
          {isPlayerTurn && <span className="text-primary animate-pulse">● Your turn</span>}
        </div>
        <div className="flex items-start gap-2 min-h-[50px]">
          <div className="flex items-center gap-2 flex-1 flex-wrap">
            <AnimatePresence>
              {withCombos(state.playerBoard).map(card => (
                <BattleCardUI key={card.id} card={card} size="sm" />
              ))}
            </AnimatePresence>
          </div>
          <div className="text-right shrink-0">
            <motion.div key={playerPow} initial={{ scale: 1.3 }} animate={{ scale: 1 }} className="text-xl font-bold font-mono text-primary">{playerPow}</motion.div>
            <div className="text-[10px] text-muted-foreground">{t.arena.power}</div>
            <div className="mt-1"><ComboPanel combos={playerCombos} t={t} /></div>
          </div>
        </div>
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={playerPass}
            disabled={!isPlayerTurn}
            className={cn("gap-1 text-xs", isPlayerTurn ? "border-primary/40 hover:border-primary" : "")}>
            <Shield className="w-3 h-3" />
            {state.playerPassed ? "✓ PASSED" : t.arena.passBtn}
          </Button>
        </div>
      </div>

      {/* Player hand */}
      <div className="space-y-2">
        <div className="text-xs text-muted-foreground font-mono">
          {t.arena.hand} ({state.playerHand.length})
        </div>
        <div className="flex flex-wrap gap-2 overflow-x-auto pb-2">
          <AnimatePresence>
            {state.playerHand.map(card => (
              <BattleCardUI key={card.id} card={card} size="md"
                onClick={() => playerPlayCard(card)}
                disabled={!isPlayerTurn}
                glow={isPlayerTurn}
              />
            ))}
          </AnimatePresence>
          {state.playerHand.length === 0 && !state.playerPassed && (
            <p className="text-xs text-muted-foreground italic">{t.arena.noCards}</p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ─── Boss Selector ─────────────────────────────────────────── */
function BossSelector({ selectedBoss, onSelect, defeats, t }: {
  selectedBoss: BossData | null;
  onSelect: (boss: BossData) => void;
  defeats: string[];
  t: any;
}) {
  const BOSS_ICONS: Record<string, string> = { "dire-wolf": "🐺", "shadow-cat": "🐱", "abyss-fish": "🐟", "storm-bird": "🦅" };

  return (
    <div className="mb-6 space-y-3">
      <p className="text-xs font-mono text-muted-foreground uppercase tracking-widest">{t.arena.bossChoose}</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {BOSSES.map(boss => {
          const defeated = defeats.includes(boss.id);
          const selected = selectedBoss?.id === boss.id;
          return (
            <motion.button
              key={boss.id}
              onClick={() => onSelect(boss)}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className={cn(
                "relative rounded-xl border p-3 text-left transition-all duration-200 overflow-hidden",
                selected
                  ? `${boss.borderColor} bg-gradient-to-br ${boss.bgGradient} shadow-lg ${boss.glowColor}`
                  : "border-border/40 bg-card/50 hover:border-border/70",
              )}
            >
              {defeated && (
                <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                  <Check className="w-3 h-3 text-black" />
                </div>
              )}
              <div className="text-2xl mb-1">{BOSS_ICONS[boss.id] ?? "👾"}</div>
              <div className={cn("text-xs font-bold leading-tight", selected ? boss.color : "text-foreground")}>{boss.name}</div>
              <div className="text-[10px] text-muted-foreground mt-0.5">{boss.title}</div>
              <div className={cn("text-[10px] font-mono mt-1", boss.color)}>{DIFFICULTY_STARS(boss.difficulty)}</div>
            </motion.button>
          );
        })}
      </div>
      {selectedBoss && (
        <motion.div
          key={selectedBoss.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn("rounded-xl border p-4 bg-gradient-to-br", selectedBoss.borderColor, selectedBoss.bgGradient)}
        >
          <p className="text-xs text-muted-foreground leading-relaxed">{selectedBoss.description}</p>
          <p className="text-xs font-mono text-amber-400 mt-2">{t.arena.bossReward} {selectedBoss.reward}</p>
        </motion.div>
      )}
    </div>
  );
}

/* ─── Arena Page ─────────────────────────────────────────────── */
export default function ArenaPage() {
  const { isAuthenticated, user, refetch: refetchUser } = useAuth();
  const { t } = useLocale();
  const search = useSearch();

  const [allCards, setAllCards]     = useState<BattleCard[]>([]);
  const [loading, setLoading]       = useState(true);
  const [phase, setPhase]           = useState<"setup" | "battle" | "result">("setup");
  const [playerDeck, setPlayerDeck] = useState<BattleCard[]>([]);
  const [aiDeck, setAiDeck]         = useState<BattleCard[]>([]);
  const [finalPlayerWins, setFinalPlayerWins] = useState(0);
  const [finalAiWins, setFinalAiWins]         = useState(0);
  const [stats, setStats]           = useState<ArenaStats | null>(null);
  const [battleMode, setBattleMode] = useState<"pvai" | "boss">("pvai");
  const [selectedBoss, setSelectedBoss] = useState<BossData | null>(null);
  const [bossDefeats, setBossDefeats]   = useState<string[]>(() => loadBossDefeats());

  useEffect(() => {
    const params = new URLSearchParams(search);
    const bossParam = params.get("boss");
    if (bossParam) {
      const boss = BOSSES.find(b => b.id === bossParam);
      if (boss) { setBattleMode("boss"); setSelectedBoss(boss); }
    }
  }, [search]);

  useEffect(() => {
    if (!isAuthenticated || !user) { setLoading(false); return; }
    Promise.all([
      fetch("/api/pets", { credentials: "include" }).then(r => r.json()),
      fetch("/api/arena/stats", { credentials: "include" }).then(r => r.json()).catch(() => null),
    ]).then(([pets, s]) => {
      const owned = (pets as PetEntry[]).filter(
        e => e.auction.status === "ended" && e.auction.currentBidder === user.username
      );
      setAllCards(owned.map(petToCard));
      if (s) setStats(s);
    }).finally(() => setLoading(false));
  }, [isAuthenticated, user]);

  const handleStart = (deck: BattleCard[]) => {
    setPlayerDeck(deck);
    setAiDeck(battleMode === "boss" && selectedBoss ? buildBossDeck(selectedBoss) : buildAiDeck());
    setPhase("battle");
  };

  const handleResult = useCallback(async (pw: number, aw: number) => {
    setFinalPlayerWins(pw);
    setFinalAiWins(aw);
    setPhase("result");
    if (pw > aw && battleMode === "boss" && selectedBoss) {
      saveBossDefeat(selectedBoss.id);
      setBossDefeats(loadBossDefeats());
      fetch("/api/arena/boss-defeat", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bossId: selectedBoss.id }),
      }).then(r => r.ok ? refetchUser() : null).catch(() => null);
    }
    const result = pw > aw ? "win" : pw < aw ? "loss" : "draw";
    try {
      const res = await fetch("/api/arena/result", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result }),
      });
      if (res.ok) {
        const data = await res.json();
        setStats({ arenaWins: data.arenaWins, arenaLosses: data.arenaLosses });
      }
    } catch { /* silent */ }
  }, [battleMode, selectedBoss, refetchUser]); // eslint-disable-line

  const handlePlayAgain = () => setPhase("setup");

  return (
    <div className="min-h-screen bg-background pt-16">
      {/* Header */}
      <div className="border-b border-border/40 bg-background/80 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 py-8">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center">
                <Swords className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h1 className="font-display text-3xl font-black tracking-widest">{t.arena.title}</h1>
                <p className="text-muted-foreground text-sm mt-0.5">{t.arena.subtitle}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {stats && (
                <div className="hidden sm:flex gap-4 font-mono text-sm">
                  <div className="text-center"><div className="text-xl font-bold text-primary">{stats.arenaWins}</div><div className="text-muted-foreground text-xs">Wins</div></div>
                  <div className="w-px bg-border/40" />
                  <div className="text-center"><div className="text-xl font-bold text-red-400">{stats.arenaLosses}</div><div className="text-muted-foreground text-xs">Losses</div></div>
                </div>
              )}
              <Link href="/arena/bosses">
                <Button variant="outline" size="sm" className="gap-2 border-amber-500/40 text-amber-400 hover:border-amber-500/70">
                  <Skull className="w-4 h-4" />
                  {t.arena.bossRoad}
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {!isAuthenticated ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center">
            <Skull className="w-12 h-12 text-muted-foreground opacity-40" />
            <p className="text-muted-foreground">{t.arena.loginRequired}</p>
            <Link href="/login"><Button className="gap-2"><ChevronRight className="w-4 h-4" />{t.nav.logIn}</Button></Link>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground font-mono text-sm">
            <Clock className="w-4 h-4 animate-spin mr-2" />{t.common.loading}
          </div>
        ) : phase === "setup" ? (
          <>
            {/* Mode selector */}
            <div className="flex gap-2 mb-6">
              <button
                onClick={() => setBattleMode("pvai")}
                className={cn(
                  "flex-1 py-2.5 px-4 rounded-lg border font-mono text-sm font-bold transition-all",
                  battleMode === "pvai"
                    ? "border-primary/60 bg-primary/10 text-primary shadow-md shadow-primary/20"
                    : "border-border/40 text-muted-foreground hover:border-border/70",
                )}
              >
                <Swords className="w-4 h-4 inline mr-2" />
                {t.arena.modeVsAi}
              </button>
              <button
                onClick={() => setBattleMode("boss")}
                className={cn(
                  "flex-1 py-2.5 px-4 rounded-lg border font-mono text-sm font-bold transition-all",
                  battleMode === "boss"
                    ? "border-amber-500/60 bg-amber-500/10 text-amber-400 shadow-md shadow-amber-500/20"
                    : "border-border/40 text-muted-foreground hover:border-border/70",
                )}
              >
                <Skull className="w-4 h-4 inline mr-2" />
                {t.arena.modeBoss}
              </button>
            </div>

            {battleMode === "boss" && (
              <BossSelector selectedBoss={selectedBoss} onSelect={setSelectedBoss} defeats={bossDefeats} t={t} />
            )}

            <GameSetup
              allCards={allCards}
              onStart={handleStart}
              t={t}
              disabled={battleMode === "boss" && !selectedBoss}
            />
          </>
        ) : phase === "battle" ? (
          <motion.div key="battle" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {battleMode === "boss" && selectedBoss && (
              <div className={cn("mb-4 px-4 py-2 rounded-lg border text-sm font-mono flex items-center gap-3", selectedBoss.borderColor, `bg-gradient-to-r ${selectedBoss.bgGradient}`)}>
                <Skull className={cn("w-4 h-4", selectedBoss.color)} />
                <span className={cn("font-bold", selectedBoss.color)}>{selectedBoss.name}</span>
                <span className="text-muted-foreground">{DIFFICULTY_STARS(selectedBoss.difficulty)}</span>
              </div>
            )}
            <GameBattle initialPlayerHand={playerDeck} initialAiHand={aiDeck} t={t} onResult={handleResult} />
          </motion.div>
        ) : (
          <>
            {battleMode === "boss" && selectedBoss && finalPlayerWins > finalAiWins && bossDefeats.includes(selectedBoss.id) && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className={cn("mb-6 px-5 py-3 rounded-xl border text-center font-mono", selectedBoss.borderColor, `bg-gradient-to-r ${selectedBoss.bgGradient}`)}
              >
                <Trophy className={cn("w-5 h-5 inline mr-2", selectedBoss.color)} />
                <span className={cn("font-bold", selectedBoss.color)}>
                  {t.arena.bossUnlocked.replace("{name}", selectedBoss.achievementName)}
                </span>
              </motion.div>
            )}
            <GameResult playerWins={finalPlayerWins} aiWins={finalAiWins} stats={stats} onPlayAgain={handlePlayAgain} t={t} />
          </>
        )}
      </div>
    </div>
  );
}
