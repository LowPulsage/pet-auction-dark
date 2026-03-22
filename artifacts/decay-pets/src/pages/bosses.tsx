import { useState, useEffect } from "react";
import { Link } from "wouter";
import { motion } from "framer-motion";
import { Skull, Trophy, ChevronLeft, Swords, Lock, Check, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BOSSES, loadBossDefeats, saveBossDefeat } from "@/lib/boss-data";
import type { BossData } from "@/lib/boss-data";
import { useLocale } from "@/context/locale-context";
import { useAuth } from "@/hooks/use-auth";

const BOSS_ICONS: Record<string, string> = {
  "dire-wolf":  "🐺",
  "shadow-cat": "🐱",
  "abyss-fish": "🐟",
  "storm-bird": "🦅",
};

function DifficultyStars({ n }: { n: 1 | 2 | 3 | 4 }) {
  return (
    <span className="font-mono text-xs tracking-widest">
      {Array.from({ length: 4 }).map((_, i) => (
        <Star key={i} className={cn("inline w-3 h-3", i < n ? "text-amber-400 fill-amber-400" : "text-muted-foreground/40")} />
      ))}
    </span>
  );
}

function PathConnector({ defeated }: { defeated: boolean }) {
  return (
    <div className="flex justify-center py-1">
      <div className={cn(
        "w-0.5 h-14 rounded-full transition-colors duration-500",
        defeated ? "bg-primary/60" : "bg-border/40",
      )} />
    </div>
  );
}

function BossCard({ boss, defeated, index, isLocked, t }: {
  boss: BossData;
  defeated: boolean;
  index: number;
  isLocked: boolean;
  t: any;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: index % 2 === 0 ? -40 : 40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.15, type: "spring", stiffness: 200, damping: 24 }}
      className="relative"
    >
      {/* Node indicator */}
      <div className="flex items-center gap-3 mb-3">
        <div className={cn(
          "w-8 h-8 rounded-full flex items-center justify-center border-2 font-mono font-black text-sm shrink-0",
          defeated
            ? "bg-primary border-primary text-black"
            : isLocked
            ? "bg-muted/30 border-border/40 text-muted-foreground"
            : boss.borderColor + " bg-card/60 " + boss.color,
        )}>
          {defeated ? <Check className="w-4 h-4" /> : isLocked ? <Lock className="w-3 h-3" /> : index + 1}
        </div>
        <div className={cn(
          "h-0.5 flex-1 rounded-full",
          defeated ? "bg-primary/50" : "bg-border/30",
        )} />
      </div>

      {/* Boss panel */}
      <div className={cn(
        "rounded-2xl border overflow-hidden transition-all duration-300",
        defeated
          ? "border-primary/40 shadow-lg shadow-primary/10"
          : isLocked
          ? "border-border/30 opacity-60"
          : boss.borderColor,
        !isLocked && `shadow-lg ${boss.glowColor}`,
      )}>
        <div className={cn("px-6 py-5 bg-gradient-to-br", boss.bgGradient)}>
          <div className="flex items-start gap-4">
            {/* Portrait */}
            <div className={cn(
              "w-16 h-16 rounded-xl flex items-center justify-center text-4xl shrink-0 border",
              boss.borderColor,
              isLocked ? "grayscale opacity-40" : "",
              "bg-black/20",
            )}>
              {BOSS_ICONS[boss.id] ?? "👾"}
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className={cn("font-display font-black text-xl tracking-wide", defeated ? "text-primary" : isLocked ? "text-muted-foreground" : boss.color)}>
                  {boss.name}
                </h2>
                {defeated && (
                  <span className="bg-primary text-black text-[10px] font-mono font-black px-2 py-0.5 rounded-full uppercase tracking-widest">
                    {t.arena.bossDefeated}
                  </span>
                )}
              </div>
              <p className={cn("text-sm font-mono mt-0.5", boss.color, isLocked ? "opacity-50" : "opacity-80")}>
                {boss.title}
              </p>
              <DifficultyStars n={boss.difficulty} />
            </div>
          </div>

          {!isLocked && (
            <>
              <p className="text-sm text-muted-foreground mt-4 leading-relaxed">
                {boss.description}
              </p>
              <p className="text-xs text-muted-foreground/70 mt-2 italic leading-relaxed">
                "{boss.lore}"
              </p>

              {/* Deck preview */}
              <div className="mt-4 space-y-2">
                <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{t.arena.bossDeck} ({boss.deck.length})</p>
                <div className="flex flex-wrap gap-1.5">
                  {boss.deck.map((card, i) => (
                    <span key={i} className={cn(
                      "text-[10px] font-mono px-2 py-0.5 rounded border",
                      boss.borderColor, "bg-black/20", boss.color,
                    )}>
                      {card.name} <span className="opacity-60">pw:{card.basePower}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Reward & CTA */}
              <div className="mt-4 flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-mono text-amber-400">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{t.arena.bossReward} {boss.reward} · {t.arena.bossAchievement}: <span className="font-bold">"{boss.achievementName}"</span></span>
                </div>
                <Link href={`/arena?boss=${boss.id}`}>
                  <Button
                    size="sm"
                    variant={defeated ? "outline" : "default"}
                    className={cn("gap-2 font-mono font-bold", defeated && boss.borderColor)}
                  >
                    <Swords className="w-3.5 h-3.5" />
                    {defeated ? t.arena.bossFightAgain : t.arena.bossChallenge}
                  </Button>
                </Link>
              </div>
            </>
          )}

          {isLocked && (
            <p className="text-sm text-muted-foreground mt-4 italic">
              {t.arena.bossLocked}
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default function BossRoadPage() {
  const [defeats, setDefeats] = useState<string[]>([]);
  const { t } = useLocale();
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    const local = loadBossDefeats();
    setDefeats(local);

    if (isAuthenticated) {
      fetch("/api/arena/boss-defeats", { credentials: "include" })
        .then(r => r.json())
        .then(data => {
          const server: string[] = data.bossDefeats ?? [];
          const merged = Array.from(new Set([...server, ...local]));
          if (merged.length > local.length) {
            merged.forEach(id => saveBossDefeat(id));
          }
          setDefeats(merged);
        })
        .catch(() => { /* keep local */ });
    }

    const onStorage = () => setDefeats(loadBossDefeats());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [isAuthenticated]);

  const defeatedCount = defeats.length;
  const totalCount = BOSSES.length;

  const isLocked = (boss: BossData, index: number) => {
    if (index === 0) return false;
    return !defeats.includes(BOSSES[index - 1].id);
  };

  return (
    <div className="min-h-screen bg-background pt-16">
      {/* Header */}
      <div className="border-b border-border/40 bg-background/80 backdrop-blur-sm">
        <div className="max-w-2xl mx-auto px-4 py-8">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <Link href="/arena">
              <button className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-sm font-mono">
                <ChevronLeft className="w-4 h-4" />
                {t.arena.backToArena}
              </button>
            </Link>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shadow-lg shadow-amber-500/10">
                  <Skull className="w-6 h-6 text-amber-400" />
                </div>
                <div>
                  <h1 className="font-display text-3xl font-black tracking-widest text-foreground">{t.arena.bossRoad}</h1>
                  <p className="text-muted-foreground text-sm mt-0.5 font-mono">{t.arena.bossPathSubtitle}</p>
                </div>
              </div>

              {/* Progress */}
              <div className="text-right">
                <div className="text-2xl font-black font-mono text-amber-400">{defeatedCount}/{totalCount}</div>
                <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{t.arena.bossSlain}</div>
              </div>
            </div>

            {/* Progress bar */}
            <div className="w-full h-1.5 rounded-full bg-border/40 overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300"
                initial={{ width: 0 }}
                animate={{ width: `${(defeatedCount / totalCount) * 100}%` }}
                transition={{ duration: 1, ease: "easeOut", delay: 0.4 }}
              />
            </div>
            {defeatedCount === totalCount && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-center text-amber-400 font-mono font-bold text-sm"
              >
                {t.arena.bossAllDefeated}
              </motion.p>
            )}
          </motion.div>
        </div>
      </div>

      {/* Road map */}
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-0">
        {BOSSES.map((boss, index) => (
          <div key={boss.id}>
            <BossCard
              boss={boss}
              defeated={defeats.includes(boss.id)}
              index={index}
              isLocked={isLocked(boss, index)}
              t={t}
            />
            {index < BOSSES.length - 1 && (
              <PathConnector defeated={defeats.includes(boss.id)} />
            )}
          </div>
        ))}

        {/* End marker */}
        <div className="flex justify-center pt-6">
          <div className={cn(
            "flex flex-col items-center gap-2 px-8 py-4 rounded-2xl border text-center",
            defeatedCount === totalCount
              ? "border-amber-500/50 bg-amber-500/5 shadow-lg shadow-amber-500/10"
              : "border-border/30 opacity-40",
          )}>
            <Trophy className={cn("w-8 h-8", defeatedCount === totalCount ? "text-amber-400" : "text-muted-foreground")} />
            <p className={cn("font-display font-black text-lg tracking-widest", defeatedCount === totalCount ? "text-amber-400" : "text-muted-foreground")}>
              {t.arena.grandChampion}
            </p>
            <p className="text-xs text-muted-foreground font-mono">{t.arena.grandChampionDesc}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
