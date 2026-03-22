import { useEffect, useState, useMemo, useRef } from "react";
import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { motion, AnimatePresence } from "framer-motion";
import { StatBar } from "@/components/stat-bar";
import { formatCurrency, cn } from "@/lib/utils";
import { useLocale } from "@/context/locale-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  PawPrint, Skull, Star, ArrowRight, Trophy, Loader2,
  ArrowUpDown, ArrowUp, ArrowDown, BedDouble, Swords,
  HeartPulse, Filter, ChevronRight,
  Activity, Zap, Flame, Wind, Droplets, Bone, Eye,
  Tag, X, ShoppingBag, Clock,
} from "lucide-react";

type CardClass = "swamp" | "bone" | "shadow" | "beast" | "serpent" | "fire" | "other";

function getCardClass(species: string): CardClass {
  const s = species.toLowerCase();
  if (s.includes("toad") || s.includes("frog") || s.includes("slug") || s.includes("moss") || s.includes("eel") || s.includes("gator") || s.includes("slime") || s.includes("mud")) return "swamp";
  if (s.includes("bone") || s.includes("skel") || s.includes("lich") || s.includes("ghost") || s.includes("revenant") || s.includes("wight")) return "bone";
  if (s.includes("shadow") || s.includes("shade") || s.includes("wraith") || s.includes("specter") || s.includes("phantom") || s.includes("void")) return "shadow";
  if (s.includes("wolf") || s.includes("bear") || s.includes("cat") || s.includes("lion") || s.includes("tiger") || s.includes("fox") || s.includes("badger") || s.includes("rat")) return "beast";
  if (s.includes("snake") || s.includes("serpent") || s.includes("viper") || s.includes("naga") || s.includes("wyrm") || s.includes("basilisk")) return "serpent";
  if (s.includes("fire") || s.includes("ember") || s.includes("ash") || s.includes("flame") || s.includes("scorch")) return "fire";
  return "other";
}

const CLASS_META: Record<CardClass, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  swamp:   { label: "Swamp",   color: "text-green-400",  bg: "bg-green-500/10 border-green-500/30",  icon: <Droplets className="w-3 h-3" /> },
  bone:    { label: "Bone",    color: "text-amber-300",  bg: "bg-amber-500/10 border-amber-400/30",  icon: <Bone     className="w-3 h-3" /> },
  shadow:  { label: "Shadow",  color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/30", icon: <Eye      className="w-3 h-3" /> },
  beast:   { label: "Beast",   color: "text-orange-400", bg: "bg-orange-500/10 border-orange-400/30", icon: <Wind     className="w-3 h-3" /> },
  serpent: { label: "Serpent", color: "text-teal-400",   bg: "bg-teal-500/10 border-teal-400/30",    icon: <Activity className="w-3 h-3" /> },
  fire:    { label: "Fire",    color: "text-red-400",    bg: "bg-red-500/10 border-red-500/30",       icon: <Flame    className="w-3 h-3" /> },
  other:   { label: "Other",   color: "text-gray-400",   bg: "bg-gray-500/10 border-gray-400/30",    icon: <Skull    className="w-3 h-3" /> },
};

type Pet = {
  id: number;
  name: string;
  species: string;
  health: number;
  energy: number;
  rarity: number;
  mode: string;
  imageUrl: string | null;
  age?: number;
  lifespan?: number;
  desirability?: number;
  maintenanceCost?: number;
  baseValue?: number;
  supplyLimit?: number;
};

type AuctionRow = {
  id: number;
  petId: number;
  currentBid: number | null;
  currentBidder: string | null;
  startingPrice: number;
  buyNowPrice: number | null;
  seller: string | null;
  status: string;
  endsAt: string;
};

type MyPetRow = {
  pet: Pet;
  wonAuction: AuctionRow;
  listing: AuctionRow | null;
};

type SortField = "name" | "health" | "energy" | "rarity" | "price" | "status";
type SortDir = "asc" | "desc";

const SORT_OPTIONS: { field: SortField; label: string }[] = [
  { field: "status",  label: "Status"  },
  { field: "name",   label: "Name"    },
  { field: "health", label: "HP"      },
  { field: "energy", label: "Energy"  },
  { field: "rarity", label: "Rarity"  },
  { field: "price",  label: "Price"   },
];

/* ── List for Sale Modal ─────────────────────────────────────────────── */
function ListForSaleModal({
  pet,
  onClose,
  onSuccess,
}: {
  pet: Pet;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [startingPrice, setStartingPrice] = useState("");
  const [buyNowPrice, setBuyNowPrice]     = useState("");
  const [duration, setDuration]           = useState("10");
  const [error, setError]                 = useState("");
  const [loading, setLoading]             = useState(false);
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const sp = parseFloat(startingPrice);
    const bnp = buyNowPrice ? parseFloat(buyNowPrice) : null;
    const dur = parseInt(duration, 10);

    if (isNaN(sp) || sp <= 0) { setError("Starting price must be a positive number."); return; }
    if (bnp !== null && (isNaN(bnp) || bnp <= sp)) { setError("Buy Now price must be greater than the starting price."); return; }
    if (isNaN(dur) || dur < 1 || dur > 60) { setError("Duration must be between 1 and 60 minutes."); return; }

    setLoading(true);
    try {
      const res = await fetch(`/api/my-pets/${pet.id}/list`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ startingPrice: sp, buyNowPrice: bnp, durationMinutes: dur }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to list pet");
      toast({ variant: "success", title: "Listed!", description: `${pet.name} is now on the market.` });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.92, y: 16 }}
        className="w-full max-w-md bg-card border border-border rounded-2xl p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <Tag className="w-5 h-5 text-primary" /> List for Sale
            </h2>
            <p className="font-mono text-xs text-muted-foreground mt-1">Listing: <span className="text-foreground font-bold">{pet.name}</span></p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors mt-0.5">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Starting Price *</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-mono text-sm">$</span>
              <Input
                type="number"
                min="1"
                step="1"
                placeholder="e.g. 50"
                value={startingPrice}
                onChange={e => setStartingPrice(e.target.value)}
                className="pl-7 font-mono"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Buy Now Price <span className="text-muted-foreground/50 normal-case">(optional)</span></label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-mono text-sm">$</span>
              <Input
                type="number"
                min="1"
                step="1"
                placeholder="e.g. 200"
                value={buyNowPrice}
                onChange={e => setBuyNowPrice(e.target.value)}
                className="pl-7 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground flex items-center gap-1">
              <Clock className="w-3 h-3" /> Duration (minutes)
            </label>
            <Input
              type="number"
              min="1"
              max="60"
              step="1"
              placeholder="10"
              value={duration}
              onChange={e => setDuration(e.target.value)}
              className="font-mono"
            />
            <p className="text-[10px] font-mono text-muted-foreground/60">1–60 minutes. If unsold, the listing expires and returns to your inventory.</p>
          </div>

          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="text-destructive text-xs font-mono"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>

          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1 font-mono text-xs" disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1 font-mono text-xs" disabled={loading}>
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Tag className="w-3.5 h-3.5 mr-1" /> List Now</>}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

/* ── Main Page ─────────────────────────────────────────────────────── */
export default function MyPets() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { t } = useLocale();
  const { toast } = useToast();
  const [rows, setRows]               = useState<MyPetRow[]>([]);
  const [loading, setLoading]         = useState(true);
  const [sortField, setSortField]     = useState<SortField>("status");
  const [sortDir, setSortDir]         = useState<SortDir>("asc");
  const [filterRecovering, setFilterRecovering] = useState(false);
  const [modeLoading, setModeLoading] = useState<number | null>(null);
  const [listingPet, setListingPet]   = useState<Pet | null>(null);
  const [cancelLoading, setCancelLoading] = useState<number | null>(null);
  const mounted = useRef(false);

  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, []);

  const fetchPets = () => {
    if (!isAuthenticated) return;
    setLoading(true);
    fetch("/api/my-pets", { credentials: "include" })
      .then(r => r.json())
      .then((data: MyPetRow[]) => setRows(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchPets(); }, [isAuthenticated]); // eslint-disable-line

  const handleModeToggle = async (petId: number, currentMode: string) => {
    const newMode = currentMode === "rest" ? "duty" : "rest";
    setModeLoading(petId);
    try {
      const res = await fetch(`/api/pets/${petId}/mode`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ mode: newMode }),
      });
      if (!res.ok) throw new Error();
      setRows(prev =>
        prev.map(r => r.pet.id === petId ? { ...r, pet: { ...r.pet, mode: newMode } } : r)
      );
      toast({
        variant: newMode === "rest" ? "default" : "success",
        title: newMode === "rest" ? "Sent to Recovery" : "Back on Duty",
        description: newMode === "rest" ? "Pet is now resting and recovering stats." : "Pet is active again.",
      });
    } catch {
      toast({ variant: "destructive", title: "Error", description: "Could not change mode." });
    } finally {
      setModeLoading(null);
    }
  };

  const handleCancelListing = async (petId: number, petName: string) => {
    setCancelLoading(petId);
    try {
      const res = await fetch(`/api/my-pets/${petId}/listing`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to cancel listing");
      toast({ variant: "success", title: "Listing Cancelled", description: `${petName} is back in your inventory.` });
      fetchPets();
    } catch (err: unknown) {
      toast({ variant: "destructive", title: "Error", description: err instanceof Error ? err.message : "An unexpected error occurred." });
    } finally {
      setCancelLoading(null);
    }
  };

  const sorted = useMemo(() => {
    let list = filterRecovering ? rows.filter(r => r.pet.mode === "rest") : [...rows];
    list.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case "name":    cmp = a.pet.name.localeCompare(b.pet.name); break;
        case "health":  cmp = a.pet.health - b.pet.health; break;
        case "energy":  cmp = a.pet.energy - b.pet.energy; break;
        case "rarity":  cmp = (a.pet.desirability ?? 5) - (b.pet.desirability ?? 5); break;
        case "price":   cmp = (a.wonAuction.currentBid ?? 0) - (b.wonAuction.currentBid ?? 0); break;
        case "status": {
          const aVal = a.listing ? 2 : a.pet.mode === "rest" ? 0 : 1;
          const bVal = b.listing ? 2 : b.pet.mode === "rest" ? 0 : 1;
          cmp = aVal - bVal;
          break;
        }
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [rows, sortField, sortDir, filterRecovering]);

  const recoveringCount = rows.filter(r => r.pet.mode === "rest").length;
  const listedCount = rows.filter(r => r.listing !== null).length;

  const handleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDir("asc"); }
  };

  useEffect(() => { mounted.current = true; }, []);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <Skull className="w-12 h-12 text-muted-foreground mx-auto" />
          <p className="font-mono text-muted-foreground">{t.common.loading}</p>
          <Link href="/login" className="text-primary underline font-mono text-sm">{t.nav.logIn}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-16 px-4">
      <AnimatePresence>
        {listingPet && (
          <ListForSaleModal
            pet={listingPet}
            onClose={() => setListingPet(null)}
            onSuccess={fetchPets}
          />
        )}
      </AnimatePresence>

      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
          <PawPrint className="w-7 h-7 text-primary" />
          <div>
            <h1 className="font-display text-3xl font-bold tracking-wider uppercase">{t.nav.myPets}</h1>
            <p className="font-mono text-xs text-muted-foreground mt-0.5">
              {rows.length} {rows.length === 1 ? "creature" : "creatures"} bound to your soul
              {recoveringCount > 0 && <span className="ml-2 text-blue-400">· {recoveringCount} recovering</span>}
              {listedCount > 0 && <span className="ml-2 text-amber-400">· {listedCount} listed for sale</span>}
            </p>
          </div>
        </motion.div>

        {/* Controls bar */}
        {rows.length > 0 && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.05 } }}
            className="flex flex-wrap items-center gap-2">

            <div className="flex items-center gap-1 bg-card border border-border/60 rounded-lg p-1 flex-wrap">
              {SORT_OPTIONS.map(opt => {
                const active = sortField === opt.field;
                return (
                  <button
                    key={opt.field}
                    onClick={() => handleSort(opt.field)}
                    className={cn(
                      "flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono transition-all",
                      active
                        ? "bg-primary text-primary-foreground font-bold"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                    )}
                  >
                    {opt.label}
                    {active
                      ? sortDir === "asc" ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                      : <ArrowUpDown className="w-3 h-3 opacity-40" />
                    }
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setFilterRecovering(p => !p)}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-mono transition-all",
                filterRecovering
                  ? "border-blue-500/60 bg-blue-500/15 text-blue-400"
                  : "border-border/60 bg-card text-muted-foreground hover:border-blue-500/40 hover:text-blue-400"
              )}
            >
              <Filter className="w-3 h-3" />
              Recovering
              {recoveringCount > 0 && (
                <span className="bg-blue-500/30 text-blue-300 rounded-full px-1.5 py-0.5 text-[10px]">{recoveringCount}</span>
              )}
            </button>
          </motion.div>
        )}

        {/* Empty state */}
        {rows.length === 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center justify-center py-24 gap-5 text-center">
            <div className="w-24 h-24 rounded-full bg-muted/30 border border-border/50 flex items-center justify-center">
              <Skull className="w-10 h-10 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <p className="font-display text-xl font-bold text-muted-foreground uppercase tracking-wider">No creatures yet</p>
              <p className="font-mono text-sm text-muted-foreground/70">Win an auction to bind a creature to your soul</p>
            </div>
            <Link href="/auctions"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary/10 border border-primary/30 text-primary font-mono text-xs uppercase tracking-widest hover:bg-primary/20 transition-all">
              {t.nav.auctions}<ArrowRight className="w-3 h-3" />
            </Link>
          </motion.div>
        )}

        {/* Filter empty */}
        {rows.length > 0 && sorted.length === 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            className="flex flex-col items-center py-12 gap-3 text-center">
            <BedDouble className="w-10 h-10 text-muted-foreground/40" />
            <p className="font-mono text-sm text-muted-foreground">No pets are currently recovering</p>
            <button onClick={() => setFilterRecovering(false)} className="text-primary text-xs underline font-mono">Show all</button>
          </motion.div>
        )}

        {/* Pet grid */}
        {sorted.length > 0 && (
          <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <AnimatePresence initial={false}>
              {sorted.map((row) => {
                const { pet, wonAuction, listing } = row;
                const price = wonAuction.currentBid ?? 0;
                const isRecovering = pet.mode === "rest";
                const isListed = listing !== null;
                const isToggling = modeLoading === pet.id;
                const isCancelling = cancelLoading === pet.id;
                const cardClass = getCardClass(pet.species);
                const classMeta = CLASS_META[cardClass];
                const rarityStars = Math.min(5, Math.max(1, Math.round((pet.desirability ?? 5) / 2)));
                const rarityPct = Math.round((pet.desirability ?? 5) * 10);

                return (
                  <motion.div
                    key={pet.id}
                    layout
                    layoutId={`pet-card-${pet.id}`}
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.88, transition: { duration: 0.15 } }}
                    transition={{
                      layout: { type: "spring", stiffness: 340, damping: 32 },
                      opacity: { duration: 0.22 },
                      scale:   { duration: 0.22 },
                    }}
                    className={cn(
                      "group relative bg-card border rounded-xl overflow-hidden hover:shadow-xl transition-shadow duration-300",
                      isListed
                        ? "border-amber-500/50 hover:border-amber-400/70 hover:shadow-amber-500/10"
                        : isRecovering
                          ? "border-blue-500/40 hover:border-blue-400/60 hover:shadow-blue-500/10"
                          : "border-border/60 hover:border-primary/40 hover:shadow-primary/10"
                    )}
                  >
                    {/* Top edge glow */}
                    <div className={cn(
                      "absolute top-0 left-0 right-0 h-0.5 opacity-60",
                      isListed     && "bg-amber-400",
                      !isListed && cardClass === "shadow"  && "bg-purple-500",
                      !isListed && cardClass === "fire"    && "bg-red-500",
                      !isListed && cardClass === "swamp"   && "bg-green-500",
                      !isListed && cardClass === "bone"    && "bg-amber-400",
                      !isListed && cardClass === "beast"   && "bg-orange-400",
                      !isListed && cardClass === "serpent" && "bg-teal-400",
                      !isListed && cardClass === "other"   && "bg-gray-500",
                    )} />

                    {/* Listed market overlay */}
                    {isListed && (
                      <div className="absolute inset-0 bg-gradient-to-b from-amber-500/5 to-transparent pointer-events-none z-0" />
                    )}

                    {/* Recovering overlay */}
                    {isRecovering && !isListed && (
                      <div className="absolute inset-0 bg-gradient-to-b from-blue-500/5 to-transparent pointer-events-none z-0" />
                    )}

                    {/* Image */}
                    <div className="relative aspect-[4/3] bg-muted/30 overflow-hidden">
                      {pet.imageUrl ? (
                        <img
                          src={pet.imageUrl}
                          alt={pet.name}
                          className={cn(
                            "w-full h-full object-cover transition-transform duration-500 group-hover:scale-105",
                            isRecovering && !isListed && "brightness-75",
                            isListed && "brightness-90"
                          )}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <PawPrint className="w-12 h-12 text-muted-foreground/40" />
                        </div>
                      )}

                      {/* Recovering overlay badge */}
                      {isRecovering && !isListed && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <motion.div
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="flex flex-col items-center gap-1"
                          >
                            <BedDouble className="w-8 h-8 text-blue-300 drop-shadow-lg" />
                            <span className="font-mono text-xs font-bold text-blue-300 bg-black/60 px-2 py-0.5 rounded-full tracking-widest uppercase">
                              Recovering
                            </span>
                          </motion.div>
                        </div>
                      )}

                      {/* Listed badge (full image overlay) */}
                      {isListed && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <motion.div
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="flex flex-col items-center gap-1"
                          >
                            <ShoppingBag className="w-8 h-8 text-amber-300 drop-shadow-lg" />
                            <span className="font-mono text-xs font-bold text-amber-300 bg-black/60 px-2 py-0.5 rounded-full tracking-widest uppercase">
                              On Market
                            </span>
                          </motion.div>
                        </div>
                      )}

                      {/* Class badge */}
                      <div className="absolute top-2 left-2">
                        <span className={cn(
                          "flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono text-[10px] uppercase tracking-widest backdrop-blur-sm",
                          classMeta.bg, classMeta.color
                        )}>
                          {classMeta.icon}
                          {classMeta.label}
                        </span>
                      </div>

                      {/* Rarity stars */}
                      <div className="absolute top-2 right-2 flex items-center gap-0.5">
                        {Array.from({ length: rarityStars }).map((_, j) => (
                          <Star key={j} className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                        ))}
                      </div>

                      {/* Status badge */}
                      <div className="absolute bottom-2 right-2">
                        {isListed ? (
                          <span className="flex items-center gap-1 px-2 py-0.5 bg-amber-500/20 border border-amber-500/40 rounded-full font-mono text-[10px] text-amber-400">
                            <Tag className="w-2.5 h-2.5" /> LISTED
                          </span>
                        ) : isRecovering ? (
                          <span className="flex items-center gap-1 px-2 py-0.5 bg-blue-500/20 border border-blue-500/40 rounded-full font-mono text-[10px] text-blue-400">
                            <BedDouble className="w-2.5 h-2.5" /> REST
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-500/20 border border-emerald-500/40 rounded-full font-mono text-[10px] text-emerald-400">
                            <Trophy className="w-2.5 h-2.5" /> OWNED
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Card body */}
                    <div className="relative z-10 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-lg font-bold tracking-wide truncate">{pet.name}</h3>
                        <span className="font-mono text-xs text-primary font-bold shrink-0">{formatCurrency(price)}</span>
                      </div>

                      {/* Species */}
                      <p className="font-mono text-[11px] text-muted-foreground truncate">{pet.species}</p>

                      {/* Listed auction info */}
                      {isListed && listing && (
                        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2 space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span className="text-amber-400/70">Start</span>
                            <span className="text-amber-300 font-bold">{formatCurrency(listing.startingPrice)}</span>
                          </div>
                          {listing.buyNowPrice && (
                            <div className="flex items-center justify-between text-[11px] font-mono">
                              <span className="text-amber-400/70">Buy Now</span>
                              <span className="text-amber-300 font-bold">{formatCurrency(listing.buyNowPrice)}</span>
                            </div>
                          )}
                          {listing.currentBid && (
                            <div className="flex items-center justify-between text-[11px] font-mono">
                              <span className="text-amber-400/70">Current Bid</span>
                              <span className="text-amber-300 font-bold">{formatCurrency(listing.currentBid)}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Stats */}
                      {!isListed && (
                        <div className="space-y-2">
                          <StatBar
                            label={t.common.health}
                            value={pet.health}
                            icon={<Activity className="w-3 h-3 text-red-400" />}
                          />
                          <StatBar
                            label={t.common.energy}
                            value={pet.energy}
                            icon={<Zap className="w-3 h-3 text-yellow-400" />}
                          />
                          <div className="flex flex-col w-full gap-1">
                            <div className="flex justify-between items-end text-xs uppercase tracking-wider">
                              <span className="flex items-center gap-1 text-muted-foreground font-semibold">
                                <Star className="w-3 h-3 text-yellow-400" />
                                Rarity
                              </span>
                              <span className="font-mono text-yellow-400">{rarityPct}%</span>
                            </div>
                            <div className="w-full bg-background border border-border/50 rounded-full overflow-hidden relative shadow-inner h-2">
                              <div
                                className="h-full rounded-full transition-[width] duration-500 ease-out bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.4)]"
                                style={{ width: `${rarityPct}%` }}
                              />
                              <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Action buttons */}
                      <div className="flex gap-2">
                        {isListed ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isCancelling || (listing?.currentBidder !== null)}
                              onClick={() => handleCancelListing(pet.id, pet.name)}
                              className="flex-1 h-8 text-xs font-mono gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:border-destructive/60 transition-all"
                            >
                              {isCancelling
                                ? <Loader2 className="w-3 h-3 animate-spin" />
                                : listing?.currentBidder
                                  ? <><Tag className="w-3 h-3" /> Bidding...</>
                                  : <><X className="w-3 h-3" /> Cancel</>
                              }
                            </Button>
                            <Link
                              href={`/pets/${pet.id}`}
                              className="flex items-center justify-center gap-1 flex-1 h-8 rounded-md border text-xs font-mono uppercase tracking-widest transition-all border-amber-500/30 bg-amber-500/5 text-amber-400 hover:bg-amber-500/15 hover:border-amber-400"
                            >
                              <ArrowRight className="w-3 h-3" /> View
                            </Link>
                          </>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isToggling}
                              onClick={() => handleModeToggle(pet.id, pet.mode)}
                              className={cn(
                                "flex-1 h-8 text-xs font-mono gap-1.5 transition-all",
                                isRecovering
                                  ? "border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-400"
                                  : "border-blue-500/40 text-blue-400 hover:bg-blue-500/10 hover:border-blue-400"
                              )}
                            >
                              {isToggling
                                ? <Loader2 className="w-3 h-3 animate-spin" />
                                : isRecovering
                                  ? <><Swords className="w-3 h-3" /> Duty</>
                                  : <><BedDouble className="w-3 h-3" /> Rest</>
                              }
                            </Button>

                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setListingPet(pet)}
                              className="flex-1 h-8 text-xs font-mono gap-1.5 border-amber-500/40 text-amber-400 hover:bg-amber-500/10 hover:border-amber-400 transition-all"
                            >
                              <Tag className="w-3 h-3" /> Sell
                            </Button>

                            <Link
                              href={`/pets/${pet.id}`}
                              className={cn(
                                "flex items-center justify-center gap-1 h-8 px-2.5 rounded-md border text-xs font-mono uppercase tracking-widest transition-all",
                                isRecovering
                                  ? "border-blue-500/30 bg-blue-500/5 text-blue-300 hover:bg-blue-500/15 hover:border-blue-400"
                                  : "border-primary/30 bg-primary/5 text-primary hover:bg-primary/15 hover:border-primary/50"
                              )}
                            >
                              {isRecovering ? <HeartPulse className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                            </Link>
                          </>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </div>
    </div>
  );
}
