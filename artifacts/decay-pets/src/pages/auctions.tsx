import { useState, useMemo, useRef } from "react";
import { Link } from "wouter";
import { useListPets } from "@workspace/api-client-react";
import { PetCard } from "@/components/pet-card";
import { StatBar } from "@/components/stat-bar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Ghost,
  SlidersHorizontal,
  ArrowUpDown,
  Activity,
  Zap,
  Sparkles,
  Gavel,
  Clock,
  TrendingUp,
  Skull,
  AlertTriangle,
  DollarSign,
  Search,
  X,
  Tag,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn, formatCurrency } from "@/lib/utils";
import { useStats } from "@/hooks/use-stats";
import { useCountdown } from "@/hooks/use-countdown";
import { SidebarLiveFeed } from "@/components/sidebar/sidebar-live-feed";
import { SidebarEndangered } from "@/components/sidebar/sidebar-endangered";
import { SidebarLeaderboard } from "@/components/sidebar/sidebar-leaderboard";
import { SidebarSearch } from "@/components/sidebar/sidebar-search";
import type { PetWithAuction } from "@workspace/api-client-react";
import { useLocale } from "@/context/locale-context";

type SortKey = "timeLeft" | "health" | "rarity" | "price";
type FilterKey = "all" | "active" | "decaying" | "ended";

/* ─── Live Stats Strip ─────────────────────────────────────────────── */
function StatChip({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  accent?: "red" | "yellow" | "green";
}) {
  const valueColor =
    accent === "red"
      ? "text-destructive"
      : accent === "yellow"
      ? "text-yellow-400"
      : accent === "green"
      ? "text-primary"
      : "text-foreground";

  return (
    <div className="flex items-center gap-3 px-5 py-3 border-r border-border/40 last:border-r-0">
      <span className="text-muted-foreground">{icon}</span>
      <div>
        <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground leading-none mb-1">
          {label}
        </p>
        <p className={cn("text-base font-mono font-bold leading-none", valueColor)}>
          {value}
        </p>
      </div>
    </div>
  );
}

/* ─── Spotlight / Featured Card ────────────────────────────────────── */
function SpotlightCard({ data }: { data: PetWithAuction }) {
  const { pet, auction } = data;
  const { timeLeft, isEnded } = useCountdown(auction.endsAt);
  const currentPrice = auction.currentBid ?? auction.startingPrice;
  const desirability = pet.desirability ?? 5;
  const avgVitals = Math.round((pet.health + pet.energy + desirability * 10) / 3);
  const { t } = useLocale();

  return (
    <Link href={`/pets/${pet.id}`}>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="relative rounded-2xl border border-destructive/40 bg-card/60 overflow-hidden cursor-pointer group hover:border-destructive/70 transition-all duration-300"
      >
        {/* Pulsing glow border */}
        <div className="absolute inset-0 rounded-2xl pointer-events-none border border-destructive/20 animate-pulse" />

        <div className="grid grid-cols-1 md:grid-cols-[2fr_3fr] gap-0 md:h-72">
          {/* Image side */}
          <div className="relative h-56 md:h-full min-h-0 overflow-hidden">
            {pet.imageUrl ? (
              <img
                src={pet.imageUrl}
                alt={pet.name}
                className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full bg-muted flex items-center justify-center">
                <Skull className="w-16 h-16 text-muted-foreground/30" />
              </div>
            )}
            {/* Gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-card/80 hidden md:block" />
            <div className="absolute inset-0 bg-gradient-to-t from-card/90 to-transparent md:hidden" />
            {/* Critical badge */}
            <div className="absolute top-3 left-3">
              <motion.div
                animate={{ opacity: [1, 0.5, 1] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                className="flex items-center gap-1.5 bg-destructive/90 text-white text-[10px] font-mono uppercase tracking-widest px-2.5 py-1 rounded-full shadow-lg"
              >
                <AlertTriangle className="w-3 h-3" />
                {t.auctions.criticalCondition}
              </motion.div>
            </div>
          </div>

          {/* Info side */}
          <div className="p-6 md:p-8 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-destructive mb-1">
                {t.auctions.spotlightLabel}
              </p>
              <h2 className="text-3xl md:text-4xl font-display font-black text-foreground group-hover:text-destructive transition-colors">
                {pet.name}
              </h2>
              <p className="text-sm font-mono text-muted-foreground uppercase tracking-wider mt-1">
                {pet.species}
              </p>
              <p className="text-sm text-muted-foreground/80 mt-3 line-clamp-2 leading-relaxed">
                {pet.description}
              </p>
            </div>

            {/* Stats */}
            <div className="space-y-2.5">
              <StatBar label={t.common.health} value={pet.health} icon={<Activity className="w-3.5 h-3.5" />} />
              <StatBar label={t.common.energy} value={pet.energy} icon={<Zap className="w-3.5 h-3.5" />} />
              <StatBar label={t.common.desirability} value={(pet.desirability ?? 5) * 10} icon={<Sparkles className="w-3.5 h-3.5" />} />
            </div>

            {/* Price + Time */}
            <div className="flex items-center justify-between pt-2 border-t border-border/40">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-0.5">
                  {auction.currentBid ? t.common.currentBid : t.common.startingPrice}
                </p>
                <p className="text-2xl font-mono font-black text-primary drop-shadow-[0_0_12px_rgba(34,197,94,0.4)]">
                  {formatCurrency(currentPrice)}
                </p>
                {auction.currentBidder && (
                  <p className="text-xs text-muted-foreground font-mono mt-0.5">
                    {t.common.by} <span className="text-foreground">{auction.currentBidder}</span>
                  </p>
                )}
                {auction.seller && (
                  <p className="flex items-center gap-1 text-xs text-amber-300/80 font-mono mt-1">
                    <Tag className="w-3 h-3 text-amber-400" />
                    {auction.seller}
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-0.5 flex items-center gap-1 justify-end">
                  <Clock className="w-3 h-3" /> {t.auctions.timeRemaining}
                </p>
                <p className={cn(
                  "text-lg font-mono font-bold",
                  isEnded ? "text-destructive" : "text-foreground"
                )}>
                  {timeLeft}
                </p>
                <p className="text-xs text-muted-foreground font-mono mt-0.5">
                  {t.auctions.avgVitals}: <span className="text-destructive font-bold">{avgVitals}%</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </Link>
  );
}

/* ─── Recently Ended Row ────────────────────────────────────────────── */
function RecentlyEndedRow({ pets }: { pets: PetWithAuction[] }) {
  const { t } = useLocale();

  const ended = pets
    .filter(p => p.auction.status === "ended" && p.auction.currentBidder)
    .slice(0, 4);

  if (ended.length === 0) return null;

  return (
    <div>
      <h3 className="text-sm font-mono uppercase tracking-widest text-muted-foreground mb-3 flex items-center gap-2">
        <Skull className="w-3.5 h-3.5" />
        {t.auctions.recentlyConcluded}
      </h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {ended.map(item => {
          const price = item.auction.currentBid ?? item.auction.startingPrice;
          return (
            <Link key={item.pet.id} href={`/pets/${item.pet.id}`}>
              <div className="flex items-center gap-2.5 p-3 rounded-xl border border-border/50 bg-card/40 hover:bg-card/70 hover:border-border transition-all cursor-pointer group grayscale-[40%] hover:grayscale-0">
                {item.pet.imageUrl && (
                  <img
                    src={item.pet.imageUrl}
                    alt={item.pet.name}
                    className="w-10 h-10 rounded-lg object-cover shrink-0 border border-border/40"
                  />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-display font-bold text-foreground truncate group-hover:text-primary transition-colors">
                    {item.pet.name}
                  </p>
                  <p className="text-[10px] text-primary font-mono font-bold">{formatCurrency(price)}</p>
                  <p className="text-[10px] text-muted-foreground truncate">→ {item.auction.currentBidder}</p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Main Page ─────────────────────────────────────────────────────── */
export default function Auctions() {
  const { data: pets, isLoading, error } = useListPets();
  const { data: stats } = useStats();
  const [sortBy, setSortBy] = useState<SortKey>("timeLeft");
  const [filter, setFilter] = useState<FilterKey>("active");
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const { t } = useLocale();

  const SORT_OPTIONS: { key: SortKey; label: string }[] = [
    { key: "timeLeft", label: t.auctions.sortTimeLeft },
    { key: "health", label: t.auctions.sortHealth },
    { key: "rarity", label: t.auctions.sortRarity },
    { key: "price", label: t.auctions.sortPrice },
  ];

  const FILTER_OPTIONS: { key: FilterKey; label: string }[] = [
    { key: "all", label: t.auctions.filterAll },
    { key: "active", label: t.auctions.filterActive },
    { key: "decaying", label: t.auctions.filterDecaying },
    { key: "ended", label: t.auctions.filterEnded },
  ];

  const processedPets = useMemo(() => {
    if (!pets) return [];
    let list = [...pets];
    if (filter === "active") list = list.filter(p => p.auction.status === "active" || p.auction.status === "recovering" || p.auction.status === "preparing");
    else if (filter === "ended") list = list.filter(p => p.auction.status === "ended");
    else if (filter === "decaying") list = list.filter(p => p.pet.health < 30 || p.pet.energy < 30 || (p.pet.desirability ?? 5) < 3);
    list.sort((a, b) => {
      if (sortBy === "timeLeft") return new Date(a.auction.endsAt).getTime() - new Date(b.auction.endsAt).getTime();
      if (sortBy === "health") return a.pet.health - b.pet.health;
      if (sortBy === "rarity") return (b.pet.desirability ?? 5) - (a.pet.desirability ?? 5);
      if (sortBy === "price") {
        const pa = a.auction.currentBid ?? a.auction.startingPrice;
        const pb = b.auction.currentBid ?? b.auction.startingPrice;
        return pa - pb;
      }
      return 0;
    });
    return list;
  }, [pets, sortBy, filter]);

  const liveStats = useMemo(() => {
    if (!pets) return null;
    const active = pets.filter(p => p.auction.status === "active");
    const critical = pets.filter(p => p.pet.health < 30 || p.pet.energy < 30 || (p.pet.desirability ?? 5) < 3);
    const highestBid = Math.max(...pets.map(p => p.auction.currentBid ?? p.auction.startingPrice));
    const totalVolume = parseFloat(stats?.leaderboard.reduce((acc, e) => acc + parseFloat(e.totalAmount ?? "0"), 0).toFixed(0) ?? "0");
    return { active: active.length, critical: critical.length, highestBid, totalVolume };
  }, [pets, stats]);

  const spotlight = useMemo(() => {
    if (!pets) return null;
    const activePets = pets.filter(p => p.auction.status === "active");
    if (activePets.length === 0) return null;
    return activePets.sort((a, b) => {
      const avgA = (a.pet.health + a.pet.energy + (a.pet.desirability ?? 5) * 10) / 3;
      const avgB = (b.pet.health + b.pet.energy + (b.pet.desirability ?? 5) * 10) / 3;
      return avgA - avgB;
    })[0];
  }, [pets]);

  const gridPets = useMemo(() => {
    let list = filter !== "active" || !spotlight
      ? processedPets
      : processedPets.filter(p => p.pet.id !== spotlight.pet.id);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p =>
        p.pet.name.toLowerCase().includes(q) ||
        p.pet.species.toLowerCase().includes(q)
      );
    }
    return list;
  }, [processedPets, spotlight, filter, searchQuery]);

  return (
    <div className="pb-24 relative">
      <div
        className="fixed inset-0 z-[-1] opacity-20 pointer-events-none bg-cover bg-center"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/bg-texture.webp)` }}
      />
      <div className="fixed inset-x-0 top-0 h-64 bg-gradient-to-b from-background to-transparent z-[-1] pointer-events-none" />

      {/* ── Live Stats Strip ─────────────────────────────────────────── */}
      <div className="fixed top-16 left-0 right-0 z-40 bg-background/70 backdrop-blur-md border-b border-border/40">
        <div className="overflow-x-auto">
          <div className="flex items-center min-w-max">
            <StatChip
              icon={<Gavel className="w-4 h-4" />}
              label={t.auctions.activeAuctions}
              value={liveStats?.active ?? "—"}
              accent="green"
            />
            <StatChip
              icon={<AlertTriangle className="w-4 h-4" />}
              label={t.auctions.criticalCondition}
              value={liveStats?.critical ?? "—"}
              accent="red"
            />
            <StatChip
              icon={<TrendingUp className="w-4 h-4" />}
              label={t.auctions.highestBid}
              value={liveStats ? formatCurrency(liveStats.highestBid) : "—"}
              accent="yellow"
            />
            <StatChip
              icon={<DollarSign className="w-4 h-4" />}
              label={t.auctions.totalVolume}
              value={liveStats ? formatCurrency(liveStats.totalVolume) : "—"}
            />
            <StatChip
              icon={<Skull className="w-4 h-4" />}
              label={t.auctions.totalPets}
              value={pets?.length ?? "—"}
            />
          </div>
        </div>
      </div>

      <div className="w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-10 pt-32">

        {/* ── Page Header ──────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mb-6"
        >
          <h1 className="text-4xl md:text-5xl font-black font-display text-transparent bg-clip-text bg-gradient-to-b from-foreground to-muted-foreground">
            {t.auctions.auctionBlock}
          </h1>
          <p className="text-muted-foreground font-mono text-sm mt-2">
            {pets
              ? `${pets.length} ${t.auctions.totalPets.toLowerCase()} — ${liveStats?.active ?? 0} ${t.auctions.filterActive.toLowerCase()}, ${liveStats?.critical ?? 0} ${t.auctions.criticalCondition.toLowerCase()}`
              : t.auctions.loadingMortuary}
          </p>
        </motion.div>

        {/* ── Spotlight ────────────────────────────────────────────── */}
        <AnimatePresence>
          {spotlight && filter === "active" && (
            <div className="mb-8">
              <SpotlightCard data={spotlight} />
            </div>
          )}
        </AnimatePresence>

        {/* ── Controls ─────────────────────────────────────────────── */}
        <div className="flex flex-col gap-3 mb-6">
          {/* Search bar */}
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={t.auctions.searchPlaceholder}
              className="w-full pl-9 pr-9 py-2 text-sm font-mono bg-background/60 border border-border/60 rounded-xl focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all placeholder:text-muted-foreground/50"
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(""); searchInputRef.current?.focus(); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            {searchQuery && (
              <span className="absolute right-10 top-1/2 -translate-y-1/2 font-mono text-[10px] text-muted-foreground">
                {gridPets.length} {t.auctions.searchResults}
              </span>
            )}
          </div>

          {/* Filter + Sort row */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0" />
              {FILTER_OPTIONS.map(opt => (
                <button
                  key={opt.key}
                  onClick={() => setFilter(opt.key)}
                  className={cn(
                    "px-3 py-1 rounded text-xs font-mono uppercase tracking-widest border transition-all duration-200",
                    filter === opt.key
                      ? "border-primary text-primary bg-primary/10"
                      : "border-border/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 flex-wrap sm:ml-auto">
              <ArrowUpDown className="w-4 h-4 text-muted-foreground shrink-0" />
              {SORT_OPTIONS.map(opt => (
                <button
                  key={opt.key}
                  onClick={() => setSortBy(opt.key)}
                  className={cn(
                    "px-3 py-1 rounded text-xs font-mono uppercase tracking-widest border transition-all duration-200",
                    sortBy === opt.key
                      ? "border-primary text-primary bg-primary/10"
                      : "border-border/50 text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Main Layout: Grid + Sidebar ───────────────────────────── */}
        <div className="flex gap-6 items-start">
          {/* Pet Grid */}
          <div className="flex-1 min-w-0 space-y-8">
            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5">
                {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                  <div key={i} className="h-[440px] rounded-xl border border-border bg-card/50 overflow-hidden">
                    <Skeleton className="h-44 w-full bg-muted/50" />
                    <div className="p-5 space-y-3">
                      <Skeleton className="h-6 w-2/3 bg-muted/50" />
                      <Skeleton className="h-4 w-1/3 bg-muted/50" />
                      <div className="space-y-2.5 mt-3">
                        <Skeleton className="h-4 w-full bg-muted/50 rounded-full" />
                        <Skeleton className="h-4 w-full bg-muted/50 rounded-full" />
                        <Skeleton className="h-4 w-full bg-muted/50 rounded-full" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="text-center py-20 bg-destructive/10 rounded-2xl border border-destructive/30">
                <p className="text-destructive font-bold text-lg font-mono">{t.auctions.failedCommune}</p>
                <p className="text-muted-foreground text-sm mt-2">{String(error)}</p>
              </div>
            ) : gridPets.length === 0 && !spotlight ? (
              <div className="text-center py-32 flex flex-col items-center justify-center opacity-50">
                <Ghost className="w-16 h-16 text-muted-foreground mb-4 animate-pulse" />
                <h3 className="text-xl font-display">{t.auctions.morgueEmpty}</h3>
                <p className="text-muted-foreground mt-2 font-mono text-sm">{t.auctions.noAuctions}</p>
                <Button variant="ghost" className="mt-4 text-primary font-mono uppercase tracking-widest text-xs" onClick={() => setFilter("all")}>
                  {t.auctions.clearFilters}
                </Button>
              </div>
            ) : (
              <>
                {gridPets.length > 0 && (
                  <motion.div
                    className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5"
                    initial="hidden"
                    animate="visible"
                    variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.05 } } }}
                  >
                    {gridPets.map(item => (
                      <motion.div
                        key={item.pet.id}
                        variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
                      >
                        <PetCard data={item} />
                      </motion.div>
                    ))}
                  </motion.div>
                )}

                {/* Recently Ended */}
                {pets && <RecentlyEndedRow pets={pets} />}
              </>
            )}
          </div>

          {/* Sidebar */}
          <aside className="hidden xl:flex flex-col gap-4 w-80 shrink-0 sticky top-28">
            <SidebarSearch pets={pets ?? []} query={searchQuery} onQueryChange={setSearchQuery} />
            <SidebarLiveFeed initialBids={stats?.recentBids ?? []} />
            <SidebarEndangered pets={pets ?? []} />
            <SidebarLeaderboard entries={stats?.leaderboard ?? []} />
          </aside>
        </div>
      </div>
    </div>
  );
}
