import { memo } from "react";
import { Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, Zap, Sparkles, Clock, Gavel, Flame, HeartPulse, ShoppingBag, Tag, TrendingUp, Star } from "lucide-react";
import type { PetWithAuction } from "@workspace/api-client-react";
import { StatBar } from "./stat-bar";
import { formatCurrency, formatAge, computeIntrinsicValue, cn } from "@/lib/utils";
import { useCountdown } from "@/hooks/use-countdown";
import { useRevive } from "@/context/revive-context";
import { useLocale } from "@/context/locale-context";

interface PetCardProps {
  data: PetWithAuction;
}

function PetCardInner({ data }: PetCardProps) {
  const { pet, auction } = data;
  const { timeLeft, isEnded } = useCountdown(auction.endsAt);
  const { revivedPets } = useRevive();
  const { t } = useLocale();
  
  const isRevived = revivedPets.has(pet.id);
  const isRecovering = auction.status === "recovering";
  const isPreparing = auction.status === "preparing";
  const isDecaying = !isRevived && !isRecovering && !isPreparing && (pet.health < 30 || pet.energy < 30);
  const currentPrice = auction.currentBid ?? auction.startingPrice;

  const desirability = pet.desirability ?? 5;
  const age = pet.age ?? 0;
  const lifespan = pet.lifespan ?? 10;
  const intrinsicValue = computeIntrinsicValue({
    baseValue: pet.baseValue ?? 100,
    health: pet.health,
    desirability,
    age,
    lifespan,
  });
  const agePercent = lifespan > 0 ? Math.min(100, (age / lifespan) * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4, scale: 1.01 }}
      transition={{ duration: 0.3 }}
      className="relative group h-full"
    >
      <AnimatePresence>
        {isRevived && (
          <motion.div
            key="revive-glow"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0 rounded-xl pointer-events-none z-10 border-2 border-primary shadow-[0_0_30px_rgba(34,197,94,0.5)] animate-pulse"
          />
        )}
      </AnimatePresence>

      <Link href={`/pets/${pet.id}`} className="block h-full">
        <div className={cn(
          "h-full rounded-xl bg-card border gothic-border p-5 flex flex-col gap-4 overflow-hidden transition-colors duration-300",
          isRevived
            ? "border-primary/60"
            : isRecovering
              ? "border-amber-500/60 hover:border-amber-400/80"
              : isPreparing
                ? "border-blue-500/30 hover:border-blue-400/50"
                : isDecaying
                  ? "border-destructive/40 hover:border-destructive/70"
                  : "border-border hover:border-primary/50",
          (isEnded || isPreparing) && "opacity-75 grayscale-[30%]"
        )}>
          
          {/* Pet Image */}
          {pet.imageUrl && (
            <div className="relative -mx-5 -mt-5 h-44 overflow-hidden rounded-t-xl">
              <img
                src={pet.imageUrl}
                alt={pet.name}
                className={cn(
                  "w-full h-full object-cover transition-transform duration-500 group-hover:scale-105",
                  isEnded && "grayscale-[60%]",
                  isRevived && "brightness-110 saturate-150"
                )}
              />
              {/* Bottom fade to card */}
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-card to-transparent" />
              {/* Status badge over image */}
              <div className="absolute top-2 right-2">
                <AnimatePresence mode="wait">
                  {isRevived ? (
                    <motion.span
                      key="revived"
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.6, opacity: 0 }}
                      className="text-[10px] font-bold uppercase tracking-widest text-primary bg-background/80 backdrop-blur px-2 py-1 rounded border border-primary/40 flex items-center gap-1"
                    >
                      <Flame className="w-3 h-3" /> {t.petCard.revived}
                    </motion.span>
                  ) : isRecovering ? (
                    <motion.span
                      key="recovering"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [1, 0.5, 1] }}
                      transition={{ repeat: Infinity, duration: 1.5 }}
                      className="text-[10px] font-bold uppercase tracking-widest text-amber-400 bg-background/80 backdrop-blur px-2 py-1 rounded border border-amber-500/40 flex items-center gap-1"
                    >
                      <HeartPulse className="w-3 h-3" /> {t.petCard.recovering}
                    </motion.span>
                  ) : isPreparing ? (
                    <motion.span
                      key="preparing"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [1, 0.6, 1] }}
                      transition={{ repeat: Infinity, duration: 2 }}
                      className="text-[10px] font-bold uppercase tracking-widest text-blue-400 bg-background/80 backdrop-blur px-2 py-1 rounded border border-blue-500/40 flex items-center gap-1"
                    >
                      <Clock className="w-3 h-3" /> {t.petCard.preparing}
                    </motion.span>
                  ) : isDecaying && !isEnded ? (
                    <motion.span
                      key="decaying"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="animate-flicker text-[10px] font-bold uppercase tracking-widest text-destructive bg-background/80 backdrop-blur px-2 py-1 rounded border border-destructive/30"
                    >
                      {t.petCard.decaying}
                    </motion.span>
                  ) : isEnded ? (
                    <motion.span
                      key="ended"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground bg-background/80 backdrop-blur px-2 py-1 rounded border border-border"
                    >
                      {t.petCard.ended}
                    </motion.span>
                  ) : null}
                </AnimatePresence>
              </div>
            </div>
          )}

          {/* Top Header (no image fallback keeps badge here) */}
          <div className="flex justify-between items-start">
            <div>
              <h3 className="text-xl font-bold font-display text-foreground group-hover:text-primary transition-colors">
                {pet.name}
              </h3>
              <p className="text-xs text-muted-foreground uppercase tracking-widest mt-1">
                {pet.species}
              </p>
            </div>
            {/* Only show badge here when no image */}
            {!pet.imageUrl && (
              <AnimatePresence mode="wait">
                {isRevived ? (
                  <motion.span
                    key="revived"
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    className="text-[10px] font-bold uppercase tracking-widest text-primary bg-primary/15 px-2 py-1 rounded border border-primary/40 flex items-center gap-1"
                  >
                    <Flame className="w-3 h-3" /> {t.petCard.revived}
                  </motion.span>
                ) : isRecovering ? (
                  <motion.span
                    key="recovering"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [1, 0.5, 1] }}
                    transition={{ repeat: Infinity, duration: 1.5 }}
                    className="text-[10px] font-bold uppercase tracking-widest text-amber-400 bg-amber-500/10 px-2 py-1 rounded border border-amber-500/30 flex items-center gap-1"
                  >
                    <HeartPulse className="w-3 h-3" /> {t.petCard.recovering}
                  </motion.span>
                ) : isPreparing ? (
                  <motion.span
                    key="preparing"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [1, 0.6, 1] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="text-[10px] font-bold uppercase tracking-widest text-blue-400 bg-blue-500/10 px-2 py-1 rounded border border-blue-500/30 flex items-center gap-1"
                  >
                    <Clock className="w-3 h-3" /> {t.petCard.preparing}
                  </motion.span>
                ) : isDecaying && !isEnded ? (
                  <motion.span
                    key="decaying"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="animate-flicker text-[10px] font-bold uppercase tracking-widest text-destructive bg-destructive/10 px-2 py-1 rounded border border-destructive/30"
                  >
                    {t.petCard.decaying}
                  </motion.span>
                ) : isEnded ? (
                  <motion.span
                    key="ended"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground bg-muted px-2 py-1 rounded border border-border"
                  >
                    {t.petCard.ended}
                  </motion.span>
                ) : null}
              </AnimatePresence>
            )}
          </div>

          {/* Stats Grid */}
          <div className="space-y-2.5 my-2 flex-grow">
            <StatBar label={t.common.health} value={pet.health} icon={<Activity className="w-3 h-3" />} />
            <StatBar label={t.common.energy} value={pet.energy} icon={<Zap className="w-3 h-3" />} />
            <StatBar label="Desirability" value={desirability * 10} icon={<Star className="w-3 h-3" />} />
            {/* Age bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
                <span className="flex items-center gap-1"><Clock className="w-2.5 h-2.5" />Age</span>
                <span>{formatAge(age)} / {formatAge(lifespan)}</span>
              </div>
              <div className="w-full bg-muted rounded-full h-1 overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    agePercent > 80 ? "bg-destructive" : agePercent > 50 ? "bg-amber-400" : "bg-primary/50"
                  )}
                  style={{ width: `${agePercent}%` }}
                />
              </div>
            </div>
          </div>

          <div className="h-px w-full bg-gradient-to-r from-transparent via-border to-transparent" />

          {/* Intrinsic value chip */}
          <div className="flex items-center gap-1 text-[10px] font-mono text-primary/70 bg-primary/5 border border-primary/20 px-2 py-1 rounded-md w-fit">
            <TrendingUp className="w-2.5 h-2.5" />
            IV {formatCurrency(intrinsicValue)}
          </div>

          {/* Auction Info */}
          <div className="flex justify-between items-end mt-auto pt-1">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground flex items-center gap-1 uppercase tracking-wider">
                <Gavel className="w-3 h-3" />
                {auction.currentBid ? t.petCard.currentBid : t.petCard.starting}
              </span>
              <span className="text-lg font-bold text-primary font-mono drop-shadow-[0_0_8px_rgba(34,197,94,0.3)]">
                {formatCurrency(currentPrice)}
              </span>
              {auction.buyNowPrice && auction.status === "active" && (
                <span className="flex items-center gap-1 text-[10px] font-mono font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.5 rounded mt-0.5">
                  <ShoppingBag className="w-2.5 h-2.5" />
                  {t.petCard.buyNow} {formatCurrency(auction.buyNowPrice)}
                </span>
              )}
              {auction.seller && (
                <span className="flex items-center gap-1 text-[10px] font-mono text-amber-300/80 mt-0.5">
                  <Tag className="w-2.5 h-2.5 text-amber-400" />
                  {auction.seller}
                </span>
              )}
            </div>
            
            <div className="flex flex-col gap-1 items-end">
              <span className="text-xs text-muted-foreground flex items-center gap-1 uppercase tracking-wider">
                <Clock className="w-3 h-3" />
                {t.petCard.timeLeft}
              </span>
              <span className={cn(
                "text-sm font-mono font-medium",
                isEnded ? "text-destructive" : "text-foreground"
              )}>
                {timeLeft}
              </span>
            </div>
          </div>
          
          {/* Hover glow effect */}
          <div className="absolute inset-0 bg-primary/5 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-500" />
        </div>
      </Link>
    </motion.div>
  );
}

export const PetCard = memo(PetCardInner, (prev, next) => {
  const pp = prev.data.pet;
  const np = next.data.pet;
  const pa = prev.data.auction;
  const na = next.data.auction;
  return (
    pp.health === np.health &&
    pp.energy === np.energy &&
    pp.desirability === np.desirability &&
    pp.age === np.age &&
    pa.currentBid === na.currentBid &&
    pa.currentBidder === na.currentBidder &&
    pa.status === na.status &&
    pa.endsAt === na.endsAt
  );
});
