import { useMemo } from "react";
import { Link } from "wouter";
import { useListPets } from "@workspace/api-client-react";
import { PetCard } from "@/components/pet-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  Activity,
  Zap,
  Sparkles,
  Gavel,
  Clock,
  Skull,
  TrendingDown,
  Trophy,
  ChevronRight,
  Flame,
} from "lucide-react";
import { motion } from "framer-motion";
import { formatCurrency } from "@/lib/utils";
import { useLocale } from "@/context/locale-context";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.1 },
  }),
};

function HeroSection() {
  const { t } = useLocale();
  return (
    <section className="relative flex flex-col items-center justify-center text-center pt-32 pb-24 px-4">
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="mb-8"
      >
        <div className="relative inline-block">
          <img
            src={`${import.meta.env.BASE_URL}images/logo-icon.webp`}
            alt="Hellbound Logo"
            className="w-28 h-28 drop-shadow-[0_0_30px_rgba(34,197,94,0.5)]"
          />
          <div className="absolute inset-0 rounded-full bg-primary/10 animate-pulse" />
        </div>
      </motion.div>

      <motion.h1
        variants={fadeUp}
        custom={1}
        initial="hidden"
        animate="visible"
        className="text-5xl md:text-7xl font-black font-display text-transparent bg-clip-text bg-gradient-to-b from-foreground via-foreground/80 to-muted-foreground leading-tight mb-6"
      >
        Hellbound
      </motion.h1>

      <motion.p
        variants={fadeUp}
        custom={2}
        initial="hidden"
        animate="visible"
        className="text-muted-foreground font-mono text-sm md:text-base max-w-xl mx-auto leading-relaxed mb-10"
      >
        {t.home.tagline}
      </motion.p>

      <motion.div
        variants={fadeUp}
        custom={3}
        initial="hidden"
        animate="visible"
        className="flex flex-col sm:flex-row gap-4 items-center"
      >
        <Button
          asChild
          size="lg"
          className="font-display tracking-widest text-base px-8 h-13 shadow-[0_0_20px_rgba(34,197,94,0.25)] hover:shadow-[0_0_30px_rgba(34,197,94,0.4)] transition-shadow"
        >
          <Link href="/auctions">
            <Gavel className="w-4 h-4 mr-2" />
            {t.home.enterAuction}
          </Link>
        </Button>
        <Button
          asChild
          size="lg"
          variant="outline"
          className="font-mono tracking-widest text-sm px-8 border-border/50 text-muted-foreground hover:text-foreground"
        >
          <Link href="/register">{t.home.signContract}</Link>
        </Button>
      </motion.div>

      {/* Scroll hint */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5, duration: 1 }}
        className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 opacity-30"
      >
        <div className="w-px h-8 bg-gradient-to-b from-transparent to-border animate-pulse" />
      </motion.div>
    </section>
  );
}

function HowItWorksSection() {
  const { t } = useLocale();

  const steps = [
    {
      icon: <Skull className="w-7 h-7" />,
      title: t.home.step1Title,
      description: t.home.step1Desc,
      color: "text-primary",
      bg: "bg-primary/10",
      border: "border-primary/20",
    },
    {
      icon: <TrendingDown className="w-7 h-7" />,
      title: t.home.step2Title,
      description: t.home.step2Desc,
      color: "text-orange-400",
      bg: "bg-orange-400/10",
      border: "border-orange-400/20",
    },
    {
      icon: <Gavel className="w-7 h-7" />,
      title: t.home.step3Title,
      description: t.home.step3Desc,
      color: "text-yellow-400",
      bg: "bg-yellow-400/10",
      border: "border-yellow-400/20",
    },
    {
      icon: <Trophy className="w-7 h-7" />,
      title: t.home.step4Title,
      description: t.home.step4Desc,
      color: "text-purple-400",
      bg: "bg-purple-400/10",
      border: "border-purple-400/20",
    },
  ];

  return (
    <section className="py-20 px-4">
      <div className="max-w-6xl mx-auto">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="text-center mb-14"
        >
          <p className="text-xs text-primary font-mono uppercase tracking-widest mb-3">
            {t.home.theRitual}
          </p>
          <h2 className="text-3xl md:text-4xl font-black font-display text-foreground">
            {t.home.howItWorks}
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, i) => (
            <motion.div
              key={i}
              variants={fadeUp}
              custom={i}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              className={`relative p-6 rounded-xl border ${step.border} bg-card/60 backdrop-blur-sm flex flex-col gap-4`}
            >
              <div
                className={`w-12 h-12 rounded-xl ${step.bg} ${step.color} flex items-center justify-center`}
              >
                {step.icon}
              </div>
              <div>
                <span className="text-xs text-muted-foreground font-mono uppercase tracking-widest mb-1 block">
                  {t.common.step} {i + 1}
                </span>
                <h3 className="font-display font-bold text-lg text-foreground mb-2">
                  {step.title}
                </h3>
                <p className="text-muted-foreground text-sm font-mono leading-relaxed">
                  {step.description}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function StatsSection({ pets }: { pets: ReturnType<typeof useListPets>["data"] }) {
  const { t } = useLocale();

  const stats = useMemo(() => {
    if (!pets) return null;
    const active = pets.filter((p) => p.auction.status === "active");
    const decaying = pets.filter(
      (p) => p.pet.health < 30 || p.pet.energy < 30 || (p.pet.desirability ?? 5) < 3
    );
    const highestBid = pets.reduce((max, p) => {
      const bid = p.auction.currentBid ?? p.auction.startingPrice;
      return bid > max ? bid : max;
    }, 0);
    const avgHealth =
      pets.length > 0
        ? Math.round(pets.reduce((s, p) => s + p.pet.health, 0) / pets.length)
        : 0;
    return { active: active.length, decaying: decaying.length, highestBid, avgHealth };
  }, [pets]);

  const items = [
    {
      icon: <Gavel className="w-5 h-5" />,
      label: t.home.activeAuctions,
      value: stats ? `${stats.active}` : "—",
      color: "text-primary",
    },
    {
      icon: <Flame className="w-5 h-5" />,
      label: t.home.criticallyDecaying,
      value: stats ? `${stats.decaying}` : "—",
      color: "text-destructive",
    },
    {
      icon: <Trophy className="w-5 h-5" />,
      label: t.home.highestBid,
      value: stats ? formatCurrency(stats.highestBid) : "—",
      color: "text-yellow-400",
    },
    {
      icon: <Activity className="w-5 h-5" />,
      label: t.home.avgHealth,
      value: stats ? `${stats.avgHealth}%` : "—",
      color: "text-orange-400",
    },
  ];

  return (
    <section className="py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {items.map((item, i) => (
            <motion.div
              key={item.label}
              variants={fadeUp}
              custom={i}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              className="bg-card/60 border border-border/50 rounded-xl p-5 flex flex-col gap-2 text-center"
            >
              <div className={`flex justify-center ${item.color}`}>{item.icon}</div>
              <div className={`text-2xl md:text-3xl font-black font-mono ${item.color}`}>
                {item.value}
              </div>
              <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider">
                {item.label}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturedSection({ pets }: { pets: ReturnType<typeof useListPets>["data"] }) {
  const { t } = useLocale();

  const featured = useMemo(() => {
    if (!pets) return [];
    return [...pets]
      .filter((p) => p.auction.status === "active")
      .sort((a, b) => (a.pet.health + a.pet.energy) - (b.pet.health + b.pet.energy))
      .slice(0, 3);
  }, [pets]);

  if (!pets) {
    return (
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-[360px] rounded-xl border border-border bg-card/50 p-5 flex flex-col gap-4">
                <Skeleton className="h-8 w-2/3 bg-muted/50" />
                <Skeleton className="h-4 w-1/3 bg-muted/50" />
                <div className="space-y-4 mt-4">
                  <Skeleton className="h-5 w-full bg-muted/50 rounded-full" />
                  <Skeleton className="h-5 w-full bg-muted/50 rounded-full" />
                  <Skeleton className="h-5 w-full bg-muted/50 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (featured.length === 0) return null;

  return (
    <section className="py-20 px-4">
      <div className="max-w-6xl mx-auto">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="flex items-end justify-between mb-10"
        >
          <div>
            <p className="text-xs text-destructive font-mono uppercase tracking-widest mb-2 flex items-center gap-1">
              <Flame className="w-3 h-3" /> {t.home.mostCritical}
            </p>
            <h2 className="text-3xl md:text-4xl font-black font-display text-foreground">
              {t.home.fadingFast}
            </h2>
            <p className="text-muted-foreground font-mono text-sm mt-2">
              {t.home.runningOut}
            </p>
          </div>
          <Button asChild variant="ghost" className="font-mono uppercase tracking-widest text-xs text-primary hover:bg-primary/10 hidden sm:flex">
            <Link href="/auctions">
              {t.common.viewAll} <ChevronRight className="w-4 h-4 ml-1" />
            </Link>
          </Button>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {featured.map((item, i) => (
            <motion.div
              key={item.pet.id}
              variants={fadeUp}
              custom={i}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
            >
              <PetCard data={item} />
            </motion.div>
          ))}
        </div>

        <div className="flex justify-center mt-10 sm:hidden">
          <Button asChild variant="outline" className="font-mono uppercase tracking-widest text-xs border-primary/30 text-primary">
            <Link href="/auctions">{t.home.viewAllAuctions}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

function StatBadge({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2 bg-card/40 border border-border/30 rounded-lg px-4 py-2">
      <span className="text-primary opacity-70">{icon}</span>
      <span className="text-xs text-muted-foreground font-mono uppercase tracking-wider">{label}</span>
      <span className="text-sm font-bold font-mono text-foreground">{value}</span>
    </div>
  );
}

function CtaSection() {
  const { t } = useLocale();
  return (
    <section className="py-24 px-4">
      <div className="max-w-3xl mx-auto text-center">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="relative rounded-2xl border border-primary/20 bg-card/60 backdrop-blur-sm p-12 overflow-hidden"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent pointer-events-none" />
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent" />

          <Skull className="w-12 h-12 text-primary mx-auto mb-6 opacity-80" />
          <h2 className="text-3xl md:text-4xl font-black font-display text-foreground mb-4">
            {t.home.readyToBid}
          </h2>
          <p className="text-muted-foreground font-mono text-sm mb-8 max-w-md mx-auto leading-relaxed">
            {t.home.ctaText}
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              asChild
              size="lg"
              className="font-display tracking-widest shadow-[0_0_20px_rgba(34,197,94,0.2)] hover:shadow-[0_0_30px_rgba(34,197,94,0.4)] transition-shadow"
            >
              <Link href="/register">
                <Skull className="w-4 h-4 mr-2" />
                {t.home.registerNow}
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="font-mono tracking-widest text-sm border-border/50 text-muted-foreground hover:text-foreground"
            >
              <Link href="/auctions">
                <Gavel className="w-4 h-4 mr-2" />
                {t.home.browseAuctions}
              </Link>
            </Button>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <StatBadge icon={<Clock className="w-3 h-3" />} label={t.home.decaySpeed} value="2pts/min" />
            <StatBadge icon={<Activity className="w-3 h-3" />} label={t.home.statsTracked} value="3" />
            <StatBadge icon={<Zap className="w-3 h-3" />} label={t.home.realtime} value="✓" />
            <StatBadge icon={<Sparkles className="w-3 h-3" />} label={t.home.uniquePets} value="6+" />
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export default function Home() {
  const { data: pets } = useListPets();

  return (
    <div className="pb-10 relative overflow-hidden">
      {/* Background */}
      <div
        className="fixed inset-0 z-[-1] opacity-15 pointer-events-none bg-cover bg-center"
        style={{
          backgroundImage: `url(${import.meta.env.BASE_URL}images/bg-texture.webp)`,
        }}
      />
      <div className="fixed inset-x-0 top-0 h-96 bg-gradient-to-b from-background to-transparent z-[-1] pointer-events-none" />
      <div className="fixed inset-x-0 bottom-0 h-48 bg-gradient-to-t from-background to-transparent z-[-1] pointer-events-none" />

      <div className="max-w-7xl mx-auto">
        <HeroSection />

        <div className="h-px mx-8 bg-gradient-to-r from-transparent via-border/50 to-transparent" />

        <StatsSection pets={pets} />

        <div className="h-px mx-8 bg-gradient-to-r from-transparent via-border/50 to-transparent" />

        <HowItWorksSection />

        <div className="h-px mx-8 bg-gradient-to-r from-transparent via-border/50 to-transparent" />

        <FeaturedSection pets={pets} />

        <div className="h-px mx-8 bg-gradient-to-r from-transparent via-border/50 to-transparent" />

        <CtaSection />
      </div>
    </div>
  );
}
