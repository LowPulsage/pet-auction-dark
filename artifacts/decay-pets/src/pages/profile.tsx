import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { StatBar } from "@/components/stat-bar";
import { formatCurrency } from "@/lib/utils";
import { useCountdown } from "@/hooks/use-countdown";
import { motion, AnimatePresence } from "framer-motion";
import { WalletTopUpModal } from "@/components/wallet-topup-modal";
import {
  Trophy,
  Gavel,
  Activity,
  Zap,
  Sparkles,
  Clock,
  TrendingUp,
  Skull,
  ShieldAlert,
  Star,
  Flame,
  Crown,
  Wallet,
  Plus,
  Pencil,
  Camera,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { useLocale } from "@/context/locale-context";

/* ─── Types ─────────────────────────────────────────────────────────────────── */
type Pet = {
  id: number;
  name: string;
  species: string;
  health: number;
  energy: number;
  rarity: number;
};

type Auction = {
  id: number;
  petId: number;
  startingPrice: number;
  currentBid: number | null;
  currentBidder: string | null;
  status: "active" | "ended" | "recovering" | "preparing";
  endsAt: string;
};

type WonEntry = { pet: Pet; auction: Auction };
type ActiveBidEntry = { pet: Pet; auction: Auction; myBid: number; isWinning: boolean };

type ProfileData = {
  user: {
    id: number;
    username: string;
    name: string;
    bio: string | null;
    avatarUrl: string | null;
    isAdmin: boolean;
    createdAt: string;
  };
  stats: {
    totalBids: number;
    totalWon: number;
    totalWonValue: number;
    activeBidsCount: number;
  };
  wonAuctions: WonEntry[];
  activeBids: ActiveBidEntry[];
};

async function resizeImageToBase64(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = reject;
    img.src = url;
  });
}

/* ─── Collector title ────────────────────────────────────────────────────────── */
type TProfile = { titleHarbinger: string; titleLord: string; titleDealer: string; titleMerchant: string; titleCollector: string; titleNovice: string; titleUninitiated: string; [k: string]: string };

function getCollectorTitle(wins: number, tp: TProfile) {
  if (wins >= 20) return { title: tp.titleHarbinger, icon: <Crown className="w-4 h-4" />, color: "text-purple-400" };
  if (wins >= 10) return { title: tp.titleLord, icon: <Skull className="w-4 h-4" />, color: "text-red-400" };
  if (wins >= 5)  return { title: tp.titleDealer, icon: <Flame className="w-4 h-4" />, color: "text-orange-400" };
  if (wins >= 3)  return { title: tp.titleMerchant, icon: <TrendingUp className="w-4 h-4" />, color: "text-yellow-400" };
  if (wins >= 2)  return { title: tp.titleCollector, icon: <Star className="w-4 h-4" />, color: "text-primary" };
  if (wins >= 1)  return { title: tp.titleNovice, icon: <Gavel className="w-4 h-4" />, color: "text-primary/80" };
  return { title: tp.titleUninitiated, icon: <ShieldAlert className="w-4 h-4" />, color: "text-muted-foreground" };
}

/* ─── Win rate ring ──────────────────────────────────────────────────────────── */
function WinRateRing({ wins, bids }: { wins: number; bids: number }) {
  const { t } = useLocale();
  const rate = bids === 0 ? 0 : Math.min(100, Math.round((wins / bids) * 100));
  const r = 36;
  const circ = 2 * Math.PI * r;
  const dash = (rate / 100) * circ;

  return (
    <div className="flex flex-col items-center gap-2 relative">
      <div className="relative w-24 h-24 flex items-center justify-center">
        <svg width="96" height="96" className="-rotate-90 absolute inset-0">
          <circle cx="48" cy="48" r={r} fill="none" stroke="hsl(var(--border))" strokeWidth="6" />
          <motion.circle
            cx="48"
            cy="48"
            r={r}
            fill="none"
            stroke="hsl(var(--primary))"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: circ - dash }}
            transition={{ duration: 1.2, ease: "easeOut", delay: 0.4 }}
          />
        </svg>
        <div className="text-center z-10">
          <div className="text-xl font-black font-mono text-primary">{rate}%</div>
        </div>
      </div>
      <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground">{t.common.winRate}</p>
    </div>
  );
}

/* ─── Compact auction card ───────────────────────────────────────────────────── */
function AuctionMiniCard({
  pet,
  auction,
  badge,
}: {
  pet: Pet;
  auction: Auction;
  badge?: React.ReactNode;
}) {
  const { timeLeft, isEnded } = useCountdown(auction.endsAt);
  const { t } = useLocale();
  const finalPrice = auction.currentBid ?? auction.startingPrice;

  return (
    <div className="bg-card/60 border border-border/60 rounded-xl p-4 flex flex-col gap-3 hover:border-primary/40 transition-colors cursor-pointer">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display font-bold text-base text-foreground leading-tight">{pet.name}</p>
          <p className="text-xs text-muted-foreground uppercase tracking-widest mt-0.5">{pet.species}</p>
        </div>
        {badge}
      </div>
      <div className="space-y-1.5">
        <StatBar label={t.common.health} value={pet.health} icon={<Activity className="w-2.5 h-2.5" />} compact />
        <StatBar label={t.common.energy} value={pet.energy} icon={<Zap className="w-2.5 h-2.5" />} compact />
        <StatBar label={t.common.rarity} value={pet.rarity} icon={<Sparkles className="w-2.5 h-2.5" />} compact />
      </div>
      <div className="flex items-center justify-between pt-1 border-t border-border/40">
        <span className="text-primary font-mono font-bold text-sm">{formatCurrency(finalPrice)}</span>
        <span className="text-xs text-muted-foreground font-mono flex items-center gap-1">
          <Clock className="w-3 h-3" />
          {isEnded ? t.common.ended : timeLeft}
        </span>
      </div>
    </div>
  );
}

function ActiveBidCard({ entry }: { entry: ActiveBidEntry }) {
  const { pet, auction, myBid, isWinning } = entry;
  const { t } = useLocale();

  return (
    <Link href={`/pets/${pet.id}`}>
      <div className="bg-card/60 border border-border/60 rounded-xl p-4 flex flex-col gap-3 hover:border-primary/40 transition-colors cursor-pointer">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-display font-bold text-base text-foreground leading-tight">{pet.name}</p>
            <p className="text-xs text-muted-foreground uppercase tracking-widest mt-0.5">{pet.species}</p>
          </div>
          {isWinning ? (
            <span className="text-[10px] font-bold uppercase tracking-widest text-primary bg-primary/15 px-2 py-1 rounded border border-primary/30 whitespace-nowrap flex items-center gap-1">
              <Trophy className="w-3 h-3" /> {t.profile.winning}
            </span>
          ) : (
            <span className="text-[10px] font-bold uppercase tracking-widest text-orange-400 bg-orange-400/10 px-2 py-1 rounded border border-orange-400/20 whitespace-nowrap">
              {t.profile.outbid}
            </span>
          )}
        </div>
        <div className="space-y-1.5">
          <StatBar label={t.common.health} value={pet.health} icon={<Activity className="w-2.5 h-2.5" />} compact />
          <StatBar label={t.common.energy} value={pet.energy} icon={<Zap className="w-2.5 h-2.5" />} compact />
          <StatBar label={t.common.rarity} value={pet.rarity} icon={<Sparkles className="w-2.5 h-2.5" />} compact />
        </div>
        <div className="flex items-center justify-between pt-1 border-t border-border/40 text-xs font-mono">
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground uppercase tracking-wider">{t.profile.myBid}</span>
            <span className="text-primary font-bold">{formatCurrency(myBid)}</span>
          </div>
          <div className="flex flex-col gap-0.5 items-end">
            <span className="text-muted-foreground uppercase tracking-wider">{t.profile.topBid}</span>
            <span className={isWinning ? "text-primary font-bold" : "text-orange-400 font-bold"}>
              {formatCurrency(auction.currentBid ?? auction.startingPrice)}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

/* ─── Main ───────────────────────────────────────────────────────────────────── */
const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.4, delay: i * 0.08 } }),
};

export default function Profile() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [walletOpen, setWalletOpen] = useState(false);
  const { t } = useLocale();

  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editAvatar, setEditAvatar] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function openEdit() {
    if (!profile) return;
    setEditName(profile.user.name);
    setEditBio(profile.user.bio ?? "");
    setEditAvatar(null);
    setSaveError(null);
    setEditMode(true);
  }

  async function handleAvatarFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await resizeImageToBase64(file, 256);
      setEditAvatar(b64);
    } catch {
      setSaveError("Failed to read image");
    }
  }

  async function handleSave() {
    if (!profile) return;
    setSaving(true);
    setSaveError(null);
    const body: Record<string, string> = {};
    if (editName.trim() && editName.trim() !== profile.user.name) body.name = editName.trim();
    if (editBio !== (profile.user.bio ?? "")) body.bio = editBio;
    if (editAvatar) body.avatarUrl = editAvatar;

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to save");
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              user: {
                ...prev.user,
                name: body.name ?? prev.user.name,
                bio: body.bio !== undefined ? body.bio : prev.user.bio,
                avatarUrl: body.avatarUrl ?? prev.user.avatarUrl,
              },
            }
          : prev
      );
      setEditMode(false);
    } catch {
      setSaveError("Could not save changes");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      setLocation("/login");
      return;
    }
    if (!isAuthenticated) return;

    fetch("/api/profile", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setProfile(data);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [isAuthenticated, authLoading, setLocation]);

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="flex flex-col items-center gap-4 text-muted-foreground font-mono">
          <Skull className="w-10 h-10 animate-pulse" />
          <p className="text-sm uppercase tracking-widest">{t.profile.consultingVoid}</p>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex items-center justify-center py-32">
        <p className="text-destructive font-mono">{error ?? "Unknown error"}</p>
      </div>
    );
  }

  const { stats, wonAuctions, activeBids } = profile;

  const { title, icon, color } = getCollectorTitle(stats.totalWon, t.profile as TProfile);
  const thresholds = [1, 2, 3, 5, 10, 20];
  const nextThreshold = thresholds.find(n => n > stats.totalWon) ?? 20;
  const nextRank = getCollectorTitle(nextThreshold, t.profile as TProfile);
  const winsNeeded = nextThreshold - stats.totalWon;

  const joinDate = new Date(profile.user.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const initials = profile.user.name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="pb-20 relative">
      <div
        className="fixed inset-0 z-[-1] opacity-15 pointer-events-none bg-cover bg-center"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/bg-texture.webp)` }}
      />
      <div className="fixed inset-x-0 top-0 h-64 bg-gradient-to-b from-background to-transparent z-[-1] pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 space-y-10">

        {/* ─── Profile Header ─── */}
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          className="bg-card/70 border border-border/60 rounded-2xl p-6 sm:p-8 backdrop-blur-sm"
        >
          <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start">
            {/* Avatar */}
            <div className="relative shrink-0 group">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary/30 to-primary/10 border-2 border-primary/40 flex items-center justify-center shadow-[0_0_30px_rgba(34,197,94,0.2)] overflow-hidden">
                {profile.user.avatarUrl ? (
                  <img src={profile.user.avatarUrl} alt="avatar" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-3xl font-black font-display text-primary">{initials}</span>
                )}
              </div>
              {editMode && (
                <>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute inset-0 rounded-full bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Camera className="w-6 h-6 text-white" />
                  </button>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarFile} />
                </>
              )}
              {!editMode && profile.user.isAdmin && (
                <div className="absolute -bottom-1 -right-1 bg-yellow-400/20 border border-yellow-400/50 rounded-full p-1">
                  <Crown className="w-3.5 h-3.5 text-yellow-400" />
                </div>
              )}
              {editMode && editAvatar && (
                <div className="absolute inset-0 rounded-full overflow-hidden border-2 border-primary pointer-events-none">
                  <img src={editAvatar} alt="preview" className="w-full h-full object-cover" />
                </div>
              )}
            </div>

            {/* Info */}
            <div className="flex-1 text-center sm:text-left min-w-0">
              <AnimatePresence mode="wait">
                {editMode ? (
                  <motion.div
                    key="edit"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="space-y-3"
                  >
                    <div>
                      <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground block mb-1">
                        Display Name
                      </label>
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        maxLength={64}
                        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm font-mono text-foreground focus:outline-none focus:border-primary transition-colors"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground block mb-1">
                        Bio <span className="text-muted-foreground/50">(max 280)</span>
                      </label>
                      <textarea
                        value={editBio}
                        onChange={(e) => setEditBio(e.target.value)}
                        maxLength={280}
                        rows={2}
                        className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm font-mono text-foreground resize-none focus:outline-none focus:border-primary transition-colors"
                      />
                    </div>
                    {saveError && (
                      <p className="text-xs text-destructive font-mono">{saveError}</p>
                    )}
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={handleSave}
                        disabled={saving || !editName.trim()}
                        className="font-mono uppercase tracking-widest text-xs gap-1.5"
                      >
                        {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditMode(false)}
                        disabled={saving}
                        className="font-mono uppercase tracking-widest text-xs gap-1.5 border-border/50"
                      >
                        <X className="w-3 h-3" />
                        Cancel
                      </Button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="view"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                  >
                    <div className="flex items-center gap-2 justify-center sm:justify-start">
                      <h1 className="text-2xl font-black font-display text-foreground">{profile.user.name}</h1>
                      <button
                        onClick={openEdit}
                        className="text-muted-foreground/40 hover:text-primary transition-colors"
                        title="Edit profile"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-muted-foreground font-mono text-sm mt-0.5">@{profile.user.username}</p>

                    {profile.user.bio && (
                      <p className="text-sm text-muted-foreground font-mono mt-2 max-w-sm leading-relaxed">
                        {profile.user.bio}
                      </p>
                    )}

                    <div className={`flex items-center gap-1.5 mt-3 font-mono text-sm font-semibold ${color} justify-center sm:justify-start`}>
                      {icon}
                      <span>{title}</span>
                    </div>

                    <div className="flex flex-wrap gap-4 mt-4 justify-center sm:justify-start text-xs font-mono text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {t.common.joined} {joinDate}
                      </span>
                      {profile.user.isAdmin && (
                        <span className="flex items-center gap-1 text-yellow-400">
                          <Crown className="w-3 h-3" /> {t.common.administrator}
                        </span>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Win Rate Ring */}
            {!editMode && (
              <div className="relative flex items-center justify-center w-24">
                <WinRateRing wins={stats.totalWon} bids={stats.totalBids} />
              </div>
            )}
          </div>
        </motion.div>

        {/* ─── Wallet Card ─── */}
        <motion.div
          variants={fadeUp}
          custom={0.5}
          initial="hidden"
          animate="visible"
          className="bg-card/60 border border-primary/20 rounded-2xl p-5 flex flex-col sm:flex-row items-center sm:items-stretch gap-4"
        >
          <div className="flex items-center gap-4 flex-1">
            <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
              <Wallet className="w-6 h-6 text-primary" />
            </div>
            <div>
              <p className="text-xs font-mono uppercase tracking-widest text-muted-foreground mb-0.5">{t.profile.availableBalance}</p>
              <p className="text-3xl font-black font-mono text-primary drop-shadow-[0_0_12px_rgba(34,197,94,0.35)]">
                {formatCurrency(user?.balance ?? 0)}
              </p>
              <p className="text-xs text-muted-foreground font-mono mt-1">
                {t.profile.sandboxNote}
              </p>
            </div>
          </div>
          <div className="flex items-center shrink-0">
            <Button
              onClick={() => setWalletOpen(true)}
              className="font-mono uppercase tracking-widest text-xs gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.profile.topUp}
            </Button>
          </div>
        </motion.div>

        {/* ─── Stats Row ─── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: <Gavel className="w-5 h-5" />, label: t.profile.totalBids, value: String(stats.totalBids), color: "text-primary" },
            { icon: <Trophy className="w-5 h-5" />, label: t.profile.auctionsWon, value: String(stats.totalWon), color: "text-yellow-400" },
            { icon: <TrendingUp className="w-5 h-5" />, label: t.profile.totalSpent, value: formatCurrency(stats.totalWonValue), color: "text-orange-400" },
            { icon: <Flame className="w-5 h-5" />, label: t.profile.activeBids, value: String(stats.activeBidsCount), color: "text-red-400" },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              variants={fadeUp}
              custom={i}
              initial="hidden"
              animate="visible"
              className="bg-card/60 border border-border/50 rounded-xl p-5 flex flex-col gap-2 text-center"
            >
              <div className={`flex justify-center ${stat.color}`}>{stat.icon}</div>
              <div className={`text-2xl font-black font-mono ${stat.color}`}>{stat.value}</div>
              <div className="text-xs text-muted-foreground font-mono uppercase tracking-wider">{stat.label}</div>
            </motion.div>
          ))}
        </div>

        {/* ─── Active Bids ─── */}
        {activeBids.length > 0 && (
          <motion.section variants={fadeUp} custom={1} initial="hidden" animate="visible">
            <div className="flex items-center gap-3 mb-5">
              <Gavel className="w-5 h-5 text-primary" />
              <h2 className="text-xl font-black font-display text-foreground">{t.profile.currentlyBidding}</h2>
              <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">
                {activeBids.length}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeBids.map((entry, i) => (
                <motion.div key={entry.auction.id} variants={fadeUp} custom={i} initial="hidden" animate="visible">
                  <ActiveBidCard entry={entry} />
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}

        {/* ─── Won Auctions ─── */}
        <motion.section variants={fadeUp} custom={2} initial="hidden" animate="visible">
          <div className="flex items-center gap-3 mb-5">
            <Trophy className="w-5 h-5 text-yellow-400" />
            <h2 className="text-xl font-black font-display text-foreground">{t.profile.trophyCollection}</h2>
            <span className="text-xs font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded">
              {wonAuctions.length}
            </span>
          </div>

          {wonAuctions.length === 0 ? (
            <div className="bg-card/40 border border-border/40 rounded-2xl p-12 text-center">
              <Trophy className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground font-display text-lg">{t.profile.noTrophies}</p>
              <p className="text-muted-foreground/60 font-mono text-sm mt-2">
                {t.profile.noTrophiesHint}
              </p>
              <Button asChild variant="outline" className="mt-6 font-mono uppercase tracking-widest text-xs border-primary/30 text-primary">
                <Link href="/auctions">{t.profile.browseAuctions}</Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {wonAuctions.map(({ pet, auction }, i) => (
                <motion.div key={auction.id} variants={fadeUp} custom={i} initial="hidden" animate="visible">
                  <Link href={`/pets/${pet.id}`}>
                    <AuctionMiniCard
                      pet={pet}
                      auction={auction}
                      badge={
                        <span className="text-[10px] font-bold uppercase tracking-widest text-yellow-400 bg-yellow-400/10 px-2 py-1 rounded border border-yellow-400/20 whitespace-nowrap flex items-center gap-1">
                          <Trophy className="w-3 h-3" /> {t.profile.won}
                        </span>
                      }
                    />
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </motion.section>

        {/* ─── Next title hint ─── */}
        {stats.totalWon < 20 && (
          <motion.div
            variants={fadeUp}
            custom={3}
            initial="hidden"
            animate="visible"
            className="bg-card/40 border border-border/30 rounded-xl p-5 flex items-center gap-4"
          >
            <div className={`${nextRank.color} opacity-60`}>{nextRank.icon}</div>
            <div>
              <p className="text-xs text-muted-foreground font-mono uppercase tracking-widest">{t.profile.nextRank}</p>
              <p className={`font-display font-bold ${nextRank.color}`}>{nextRank.title}</p>
            </div>
            <p className="ml-auto text-xs text-muted-foreground font-mono">
              {winsNeeded} {winsNeeded !== 1 ? t.profile.auctionsWon.toLowerCase() : t.profile.won.toLowerCase()}
            </p>
          </motion.div>
        )}
      </div>

      <WalletTopUpModal
        open={walletOpen}
        onClose={() => setWalletOpen(false)}
        currentBalance={user?.balance ?? 0}
      />
    </div>
  );
}
