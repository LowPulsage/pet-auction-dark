import { useEffect, useState } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import {
  Trophy, Gavel, Star, Flame, Skull, Crown, ShieldAlert,
  TrendingUp, Zap, Activity, Lock, CheckCircle2, DollarSign, Swords,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useLocale } from "@/context/locale-context";
import { Button } from "@/components/ui/button";
import { formatCurrency, cn } from "@/lib/utils";
import { BOSSES, loadBossDefeats } from "@/lib/boss-data";

/* ─── Types ── */
type ProfileStats = {
  totalBids: number;
  totalWon: number;
  totalWonValue: number;
};

/* ─── Achievement definition ── */
type Achievement = {
  id: string;
  name: string;
  desc: string;
  icon: React.ReactNode;
  color: string;
  borderColor: string;
  bgColor: string;
  value: number;
  target: number;
  unlocked: boolean;
  isCurrentRank?: boolean;
};

/* ─── Animation ── */
const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({
    opacity: 1, y: 0,
    transition: { duration: 0.45, delay: i * 0.06 },
  }),
};

/* ─── Progress bar ── */
function ProgressBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <div className="w-full h-1.5 rounded-full bg-border/40 overflow-hidden">
      <motion.div
        className={cn("h-full rounded-full", color)}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 1, ease: "easeOut", delay: 0.3 }}
      />
    </div>
  );
}

/* ─── Achievement card ── */
function AchievementCard({ a, idx }: { a: Achievement; idx: number }) {
  const { t } = useLocale();
  const pct = a.target === 0 ? 100 : Math.min(100, Math.round((a.value / a.target) * 100));

  return (
    <motion.div
      variants={fadeUp}
      custom={idx}
      initial="hidden"
      animate="visible"
      className={cn(
        "relative rounded-xl border p-4 flex flex-col gap-3 transition-all duration-300 overflow-hidden",
        a.unlocked
          ? cn("border-primary/40 bg-card/80 shadow-[0_0_20px_rgba(34,197,94,0.07)]", a.borderColor)
          : "border-border/30 bg-card/30 opacity-60 grayscale-[40%]",
        a.isCurrentRank && "ring-2 ring-primary/50 shadow-[0_0_30px_rgba(34,197,94,0.15)]"
      )}
    >
      {/* Glow backdrop for unlocked */}
      {a.unlocked && (
        <div className={cn("absolute inset-0 opacity-5 pointer-events-none", a.bgColor)} />
      )}

      {/* Current rank badge */}
      {a.isCurrentRank && (
        <div className="absolute top-2 right-2 text-[9px] font-mono uppercase tracking-widest text-primary bg-primary/10 border border-primary/30 px-2 py-0.5 rounded">
          {t.achievements.current}
        </div>
      )}

      {/* Icon + title */}
      <div className="flex items-start gap-3">
        <div className={cn(
          "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border",
          a.unlocked ? cn(a.bgColor, a.borderColor) : "bg-muted/30 border-border/30"
        )}>
          <span className={a.unlocked ? a.color : "text-muted-foreground/40"}>
            {a.unlocked ? a.icon : <Lock className="w-4 h-4" />}
          </span>
        </div>
        <div className="flex-1 min-w-0 pr-6">
          <p className={cn("text-sm font-display font-bold leading-tight", a.unlocked ? "text-foreground" : "text-muted-foreground")}>
            {a.name}
          </p>
          <p className="text-[11px] text-muted-foreground font-mono mt-0.5 leading-snug">
            {a.desc}
          </p>
        </div>
      </div>

      {/* Progress */}
      {!a.unlocked && a.target > 0 && (
        <div className="space-y-1">
          <ProgressBar
            value={a.value}
            max={a.target}
            color={a.unlocked ? "bg-primary" : "bg-muted-foreground/40"}
          />
          <p className="text-[10px] font-mono text-muted-foreground/60">
            {a.value} / {a.target}
          </p>
        </div>
      )}

      {/* Unlocked badge */}
      {a.unlocked && (
        <div className="flex items-center gap-1 text-primary text-[10px] font-mono uppercase tracking-widest">
          <CheckCircle2 className="w-3 h-3" />
          {t.achievements.unlocked}
        </div>
      )}
    </motion.div>
  );
}

/* ─── Category section ── */
function Category({
  title,
  desc,
  icon,
  items,
  idx,
}: {
  title: string;
  desc: string;
  icon: React.ReactNode;
  items: Achievement[];
  idx: number;
}) {
  return (
    <motion.section
      variants={fadeUp}
      custom={idx}
      initial="hidden"
      animate="visible"
    >
      <div className="flex items-center gap-3 mb-4">
        <span className="text-primary">{icon}</span>
        <div>
          <h2 className="text-lg font-display font-black text-foreground leading-tight">{title}</h2>
          <p className="text-xs text-muted-foreground font-mono">{desc}</p>
        </div>
        <div className="ml-auto text-xs font-mono text-muted-foreground bg-muted/60 border border-border/30 px-2 py-0.5 rounded">
          {items.filter(a => a.unlocked).length}/{items.length}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {items.map((a, i) => (
          <AchievementCard key={a.id} a={a} idx={i} />
        ))}
      </div>
    </motion.section>
  );
}

/* ─── Main page ── */
export default function Achievements() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { t } = useLocale();
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [bossDefeats, setBossDefeats] = useState<string[]>([]);

  useEffect(() => {
    setBossDefeats(loadBossDefeats());
    const onStorage = () => setBossDefeats(loadBossDefeats());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) { setLoading(false); return; }
    fetch("/api/profile", { credentials: "include" })
      .then(r => r.json())
      .then(d => { if (!d.error) setStats(d.stats); })
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  const ta = t.achievements;

  const totalBids = stats?.totalBids ?? 0;
  const totalWon = stats?.totalWon ?? 0;
  const totalSpent = stats?.totalWonValue ?? 0;

  /* ── Rank achievements ── */
  const RANKS: { id: string; name: string; desc: string; req: number; icon: React.ReactNode; color: string; border: string; bg: string }[] = [
    { id: "rank-0", name: ta.rankUninitiated, desc: ta.rankUninitiatedDesc, req: 0,  icon: <ShieldAlert className="w-4 h-4" />, color: "text-muted-foreground", border: "border-border/40", bg: "bg-muted/30" },
    { id: "rank-1", name: ta.rankNovice,      desc: ta.rankNoviceDesc,      req: 1,  icon: <Gavel className="w-4 h-4" />,       color: "text-primary/80",         border: "border-primary/20",  bg: "bg-primary/5" },
    { id: "rank-2", name: ta.rankCollector,   desc: ta.rankCollectorDesc,   req: 2,  icon: <Star className="w-4 h-4" />,        color: "text-primary",            border: "border-primary/30",  bg: "bg-primary/8" },
    { id: "rank-3", name: ta.rankMerchant,    desc: ta.rankMerchantDesc,    req: 3,  icon: <TrendingUp className="w-4 h-4" />,  color: "text-yellow-400",         border: "border-yellow-400/30", bg: "bg-yellow-400/8" },
    { id: "rank-4", name: ta.rankDealer,      desc: ta.rankDealerDesc,      req: 5,  icon: <Flame className="w-4 h-4" />,       color: "text-orange-400",         border: "border-orange-400/30", bg: "bg-orange-400/8" },
    { id: "rank-5", name: ta.rankLord,        desc: ta.rankLordDesc,        req: 10, icon: <Skull className="w-4 h-4" />,       color: "text-red-400",            border: "border-red-400/30",    bg: "bg-red-400/8" },
    { id: "rank-6", name: ta.rankHarbinger,   desc: ta.rankHarbingerDesc,   req: 20, icon: <Crown className="w-4 h-4" />,       color: "text-purple-400",         border: "border-purple-400/30", bg: "bg-purple-400/8" },
  ];

  const rankItems: Achievement[] = RANKS.map(r => ({
    id: r.id,
    name: r.name,
    desc: r.desc,
    icon: r.icon,
    color: r.color,
    borderColor: r.border,
    bgColor: r.bg,
    value: totalWon,
    target: r.req,
    unlocked: totalWon >= r.req,
    isCurrentRank: (() => {
      const REQS = RANKS.map(x => x.req);
      const highest = Math.max(...REQS.filter(x => totalWon >= x));
      return r.req === highest;
    })(),
  }));

  /* ── Bid achievements ── */
  const bidItems: Achievement[] = [
    { id: "bid-1",   name: ta.bidFirstOffer, desc: ta.bidFirstOfferDesc, icon: <Gavel className="w-4 h-4" />,    color: "text-primary",      borderColor: "border-primary/30",      bgColor: "bg-primary/8",      value: totalBids, target: 1,   unlocked: totalBids >= 1 },
    { id: "bid-10",  name: ta.bidRelentless, desc: ta.bidRelentlessDesc, icon: <Zap className="w-4 h-4" />,      color: "text-yellow-400",   borderColor: "border-yellow-400/30",   bgColor: "bg-yellow-400/8",   value: totalBids, target: 10,  unlocked: totalBids >= 10 },
    { id: "bid-50",  name: ta.bidObsessed,   desc: ta.bidObsessedDesc,   icon: <Activity className="w-4 h-4" />, color: "text-orange-400",   borderColor: "border-orange-400/30",   bgColor: "bg-orange-400/8",   value: totalBids, target: 50,  unlocked: totalBids >= 50 },
    { id: "bid-100", name: ta.bidAddicted,   desc: ta.bidAddictedDesc,   icon: <Flame className="w-4 h-4" />,    color: "text-red-400",      borderColor: "border-red-400/30",      bgColor: "bg-red-400/8",      value: totalBids, target: 100, unlocked: totalBids >= 100 },
  ];

  /* ── Win achievements ── */
  const winItems: Achievement[] = [
    { id: "win-1",  name: ta.winFirstKill,   desc: ta.winFirstKillDesc,   icon: <Trophy className="w-4 h-4" />,      color: "text-primary",     borderColor: "border-primary/30",      bgColor: "bg-primary/8",      value: totalWon, target: 1,  unlocked: totalWon >= 1 },
    { id: "win-3",  name: ta.winGraveRobber, desc: ta.winGraveRobberDesc, icon: <Skull className="w-4 h-4" />,       color: "text-yellow-400",  borderColor: "border-yellow-400/30",   bgColor: "bg-yellow-400/8",   value: totalWon, target: 3,  unlocked: totalWon >= 3 },
    { id: "win-5",  name: ta.winHunter,      desc: ta.winHunterDesc,      icon: <Flame className="w-4 h-4" />,       color: "text-orange-400",  borderColor: "border-orange-400/30",   bgColor: "bg-orange-400/8",   value: totalWon, target: 5,  unlocked: totalWon >= 5 },
    { id: "win-10", name: ta.winLord,        desc: ta.winLordDesc,        icon: <Crown className="w-4 h-4" />,       color: "text-red-400",     borderColor: "border-red-400/30",      bgColor: "bg-red-400/8",      value: totalWon, target: 10, unlocked: totalWon >= 10 },
    { id: "win-20", name: ta.winOverlord,    desc: ta.winOverlordDesc,    icon: <ShieldAlert className="w-4 h-4" />, color: "text-purple-400",  borderColor: "border-purple-400/30",   bgColor: "bg-purple-400/8",   value: totalWon, target: 20, unlocked: totalWon >= 20 },
  ];

  /* ── Fortune achievements ── */
  const fortuneItems: Achievement[] = [
    { id: "fortune-500",   name: ta.fortuneBlood,   desc: ta.fortuneBloodDesc,   icon: <DollarSign className="w-4 h-4" />, color: "text-primary",    borderColor: "border-primary/30",    bgColor: "bg-primary/8",    value: totalSpent, target: 500,   unlocked: totalSpent >= 500 },
    { id: "fortune-2500",  name: ta.fortuneFlesh,   desc: ta.fortuneFleshDesc,   icon: <TrendingUp className="w-4 h-4" />, color: "text-orange-400", borderColor: "border-orange-400/30", bgColor: "bg-orange-400/8", value: totalSpent, target: 2500,  unlocked: totalSpent >= 2500 },
    { id: "fortune-10000", name: ta.fortuneWealthy, desc: ta.fortuneWealthyDesc, icon: <Crown className="w-4 h-4" />,      color: "text-purple-400", borderColor: "border-purple-400/30", bgColor: "bg-purple-400/8", value: totalSpent, target: 10000, unlocked: totalSpent >= 10000 },
  ];

  /* ── Boss achievements ── */
  const BOSS_COLORS: Record<string, { color: string; border: string; bg: string }> = {
    "dire-wolf":  { color: "text-amber-300",  border: "border-amber-500/30",  bg: "bg-amber-500/8" },
    "shadow-cat": { color: "text-purple-400", border: "border-purple-500/30", bg: "bg-purple-500/8" },
    "abyss-fish": { color: "text-green-400",  border: "border-green-500/30",  bg: "bg-green-500/8" },
    "storm-bird": { color: "text-red-400",    border: "border-red-500/30",    bg: "bg-red-500/8" },
  };

  const bossItems: Achievement[] = BOSSES.map(boss => {
    const palette = BOSS_COLORS[boss.id] ?? { color: "text-primary", border: "border-primary/30", bg: "bg-primary/8" };
    const unlocked = bossDefeats.includes(boss.id);
    return {
      id: boss.achievementId,
      name: boss.achievementName,
      desc: boss.achievementDesc,
      icon: <Skull className="w-4 h-4" />,
      color: palette.color,
      borderColor: palette.border,
      bgColor: palette.bg,
      value: unlocked ? 1 : 0,
      target: 1,
      unlocked,
    };
  });

  const totalUnlocked =
    rankItems.filter(a => a.unlocked).length +
    bidItems.filter(a => a.unlocked).length +
    winItems.filter(a => a.unlocked).length +
    fortuneItems.filter(a => a.unlocked).length +
    bossItems.filter(a => a.unlocked).length;
  const totalAll = rankItems.length + bidItems.length + winItems.length + fortuneItems.length + bossItems.length;

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="flex flex-col items-center gap-4 text-muted-foreground font-mono">
          <Skull className="w-10 h-10 animate-pulse text-primary" />
          <p className="text-sm uppercase tracking-widest">{t.common.loading}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-24 relative">
      {/* Background texture */}
      <div
        className="fixed inset-0 z-[-1] opacity-10 pointer-events-none bg-cover bg-center"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/bg-texture.webp)` }}
      />
      <div className="fixed inset-x-0 top-0 h-64 bg-gradient-to-b from-background to-transparent z-[-1] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 space-y-12">

        {/* ─── Header ─── */}
        <motion.div variants={fadeUp} initial="hidden" animate="visible" className="text-center space-y-3">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center shadow-[0_0_40px_rgba(34,197,94,0.2)]">
              <Trophy className="w-8 h-8 text-primary" />
            </div>
          </div>
          <h1 className="text-4xl sm:text-5xl font-display font-black text-foreground tracking-tight">
            {ta.pageTitle}
          </h1>
          <p className="text-muted-foreground font-mono text-sm max-w-xl mx-auto">
            {ta.pageSubtitle}
          </p>

          {/* Overall progress */}
          {isAuthenticated && (
            <div className="inline-flex items-center gap-3 mt-4 bg-card/60 border border-border/50 rounded-xl px-5 py-3">
              <div className="flex flex-col items-center gap-0.5">
                <span className="text-2xl font-black font-mono text-primary">{totalUnlocked}</span>
                <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">/ {totalAll}</span>
              </div>
              <div className="w-px h-8 bg-border/50" />
              <div className="w-32">
                <ProgressBar value={totalUnlocked} max={totalAll} color="bg-primary" />
              </div>
              <span className="text-xs font-mono text-muted-foreground">
                {Math.round((totalUnlocked / totalAll) * 100)}%
              </span>
            </div>
          )}

          {/* Guest CTA */}
          {!isAuthenticated && (
            <div className="inline-flex items-center gap-3 mt-4 bg-card/60 border border-border/50 rounded-xl px-6 py-3">
              <Lock className="w-4 h-4 text-muted-foreground" />
              <p className="text-sm text-muted-foreground font-mono">{ta.loginRequired}</p>
              <Button asChild size="sm" className="font-mono uppercase tracking-widest text-xs">
                <Link href="/login">{ta.loginBtn}</Link>
              </Button>
            </div>
          )}
        </motion.div>

        {/* ─── Stats strip (authenticated) ─── */}
        {isAuthenticated && stats && (
          <motion.div
            variants={fadeUp}
            custom={1}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-3 gap-4"
          >
            {[
              { icon: <Gavel className="w-4 h-4" />, label: ta.bidsPlaced, value: String(totalBids), color: "text-primary" },
              { icon: <Trophy className="w-4 h-4" />, label: ta.auctionsWon, value: String(totalWon), color: "text-yellow-400" },
              { icon: <DollarSign className="w-4 h-4" />, label: ta.spent, value: formatCurrency(totalSpent), color: "text-orange-400" },
            ].map(s => (
              <div key={s.label} className="bg-card/50 border border-border/40 rounded-xl p-4 text-center flex flex-col gap-1 items-center">
                <span className={s.color}>{s.icon}</span>
                <span className={cn("text-xl font-black font-mono", s.color)}>{s.value}</span>
                <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{s.label}</span>
              </div>
            ))}
          </motion.div>
        )}

        {/* ─── Divider ─── */}
        <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent" />

        {/* ─── Categories ─── */}
        <Category title={ta.categoryRanks}     desc={ta.categoryRanksDesc}     icon={<Crown className="w-5 h-5" />}    items={rankItems}    idx={2} />
        <div className="h-px bg-gradient-to-r from-transparent via-border/40 to-transparent" />
        <Category title={ta.categoryBids}      desc={ta.categoryBidsDesc}      icon={<Gavel className="w-5 h-5" />}    items={bidItems}     idx={3} />
        <div className="h-px bg-gradient-to-r from-transparent via-border/40 to-transparent" />
        <Category title={ta.categoryVictories} desc={ta.categoryVictoriesDesc} icon={<Trophy className="w-5 h-5" />}   items={winItems}     idx={4} />
        <div className="h-px bg-gradient-to-r from-transparent via-border/40 to-transparent" />
        <Category title={ta.categoryFortune}   desc={ta.categoryFortuneDesc}   icon={<DollarSign className="w-5 h-5" />} items={fortuneItems} idx={5} />
        <div className="h-px bg-gradient-to-r from-transparent via-border/40 to-transparent" />
        <Category title="Boss Slayer" desc="Defeat the legendary arena bosses and claim their achievements" icon={<Swords className="w-5 h-5" />} items={bossItems} idx={6} />
      </div>
    </div>
  );
}
