import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useNotifications } from "@/hooks/use-notifications";
import { formatCurrency, cn } from "@/lib/utils";
import { Link } from "wouter";
import {
  Wallet, Lock, TrendingUp, PawPrint, Gavel, ShoppingBag,
  Trophy, BarChart3, Bell, CheckCheck, Trash2, LayoutDashboard,
  ArrowRight, Clock, CircleDollarSign,
} from "lucide-react";
import { motion } from "framer-motion";
import { socket } from "@/lib/socket";

interface DashboardData {
  wallet: {
    balance: number;
    lockedCash: number;
    availableCash: number;
  };
  stats: {
    totalPets: number;
    activeBidsCount: number;
    activeListingsCount: number;
    wonCount: number;
    soldCount: number;
    totalEarned: number;
  };
  ownedPets: {
    petId: number;
    name: string;
    imageUrl: string | null;
    health: number;
    energy: number;
    rarity: number;
    species: string | null;
  }[];
  activeListings: {
    id: number;
    petId: number;
    petName: string | null;
    petImageUrl: string | null;
    currentBid: number | null;
    currentBidder: string | null;
    startingPrice: number;
    buyNowPrice: number | null;
    endsAt: string;
    status: string;
  }[];
  activeBids: {
    auctionId: number;
    petId: number;
    petName: string | null;
    petImageUrl: string | null;
    myBid: number | null;
    startingPrice: number;
    endsAt: string;
    status: string;
    buyNowPrice: number | null;
  }[];
  wonAuctions: {
    id: number;
    petId: number;
    petName: string | null;
    petImageUrl: string | null;
    finalBid: number | null;
    endsAt: string;
  }[];
  soldListings: {
    id: number;
    petId: number;
    petName: string | null;
    petImageUrl: string | null;
    finalBid: number | null;
    buyer: string | null;
    endsAt: string;
  }[];
}

function timeLeft(endsAt: string) {
  const diff = new Date(endsAt).getTime() - Date.now();
  if (diff <= 0) return "Ended";
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

const NOTIF_TYPE_COLORS: Record<string, string> = {
  outbid: "text-orange-400",
  won: "text-emerald-400",
  sold: "text-sky-400",
  listing_expired: "text-red-400",
  listing_cancelled: "text-muted-foreground",
};
const NOTIF_TYPE_LABELS: Record<string, string> = {
  outbid: "Outbid",
  won: "Won",
  sold: "Sold",
  listing_expired: "Expired",
  listing_cancelled: "Cancelled",
};

export default function Dashboard() {
  const { isAuthenticated, user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const { notifications, unread, markAllRead, deleteNotification } = useNotifications();
  const queryClient = useQueryClient();

  // Ticker: force re-render every second so countdown timers stay live
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Last-updated timestamp shown in the header
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      setLocation("/login");
    }
  }, [authLoading, isAuthenticated, setLocation]);

  const { data, isLoading, error, refetch } = useQuery<DashboardData>({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const res = await fetch("/api/dashboard", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load dashboard");
      return res.json();
    },
    enabled: isAuthenticated,
    refetchInterval: 60_000,
  });

  // Real-time: refetch dashboard on bid / auction / notification events
  useEffect(() => {
    const refresh = () => {
      refetch();
      setLastUpdated(new Date());
      // Also keep the auth query fresh (wallet balance)
      queryClient.invalidateQueries({ queryKey: ["me"] });
    };

    socket.on("new_bid",         refresh);
    socket.on("auction_ended",   refresh);
    socket.on("notification",    refresh);
    socket.on("listing_created", refresh);

    return () => {
      socket.off("new_bid",         refresh);
      socket.off("auction_ended",   refresh);
      socket.off("notification",    refresh);
      socket.off("listing_created", refresh);
    };
  }, [refetch, queryClient]);

  if (authLoading) return null;
  if (!isAuthenticated) return null;

  return (
    <div className="min-h-screen pt-20 pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-8">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <LayoutDashboard className="w-7 h-7 text-primary" />
            <div>
              <h1 className="font-display text-2xl font-bold tracking-wider text-foreground">
                Trader Dashboard
              </h1>
              <p className="text-xs text-muted-foreground font-mono mt-0.5">
                Welcome back, {user?.name ?? user?.username}
              </p>
            </div>
          </div>

          {/* Live indicator */}
          <div className="flex flex-col items-end gap-0.5">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-emerald-500/30 bg-emerald-500/8">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-emerald-400 font-bold">Live</span>
            </div>
            <span className="text-[9px] font-mono text-muted-foreground/50 pr-1">
              updated {lastUpdated.toLocaleTimeString()}
            </span>
          </div>
        </motion.div>

        {isLoading ? (
          <div className="text-center text-muted-foreground font-mono text-sm py-20">Loading dashboard…</div>
        ) : error ? (
          <div className="text-center text-destructive font-mono text-sm py-20">Failed to load dashboard.</div>
        ) : data ? (
          <>
            {/* Wallet cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <WalletCard
                icon={<CircleDollarSign className="w-5 h-5 text-primary" />}
                label="Total Balance"
                value={formatCurrency(data.wallet.balance)}
                sub="wallet total"
                color="border-primary/20 bg-primary/5"
              />
              <WalletCard
                icon={<Lock className="w-5 h-5 text-orange-400" />}
                label="Locked in Bids"
                value={formatCurrency(data.wallet.lockedCash)}
                sub="leading bids"
                color="border-orange-400/20 bg-orange-400/5"
              />
              <WalletCard
                icon={<Wallet className="w-5 h-5 text-emerald-400" />}
                label="Available Cash"
                value={formatCurrency(data.wallet.availableCash)}
                sub="free to spend"
                color="border-emerald-400/20 bg-emerald-400/5"
              />
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <StatCard icon={<PawPrint className="w-4 h-4" />} label="Pets Owned" value={data.stats.totalPets} />
              <StatCard icon={<Gavel className="w-4 h-4" />} label="Active Bids" value={data.stats.activeBidsCount} accent="text-orange-400" />
              <StatCard icon={<ShoppingBag className="w-4 h-4" />} label="Active Listings" value={data.stats.activeListingsCount} accent="text-sky-400" />
              <StatCard icon={<Trophy className="w-4 h-4" />} label="Won" value={data.stats.wonCount} accent="text-yellow-400" />
              <StatCard
                icon={<TrendingUp className="w-4 h-4" />}
                label="Total Earned"
                value={formatCurrency(data.stats.totalEarned)}
                accent="text-emerald-400"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Active Listings */}
              <Section
                title="My Active Listings"
                icon={<ShoppingBag className="w-4 h-4" />}
                link="/my-pets"
                linkLabel="Manage"
              >
                {data.activeListings.length === 0 ? (
                  <EmptyState msg="You have no active listings." />
                ) : (
                  <div className="space-y-2">
                    {data.activeListings.map((l) => (
                      <Link href={`/pets/${l.petId}`} key={l.id}>
                        <div className="flex items-center gap-3 p-3 rounded-lg border border-border/40 hover:border-primary/30 hover:bg-primary/3 transition-all cursor-pointer">
                          <PetThumb src={l.petImageUrl} name={l.petName} />
                          <div className="flex-1 min-w-0">
                            <p className="font-mono text-sm font-medium truncate">{l.petName ?? "Pet"}</p>
                            <p className="text-xs text-muted-foreground font-mono">
                              {l.currentBid != null
                                ? `Bid: ${formatCurrency(l.currentBid)} by ${l.currentBidder ?? "—"}`
                                : `Starting: ${formatCurrency(l.startingPrice)}`}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[10px] text-muted-foreground font-mono flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {timeLeft(l.endsAt)}
                            </p>
                            {l.buyNowPrice != null && (
                              <p className="text-[10px] text-emerald-400 font-mono mt-0.5">
                                BN {formatCurrency(l.buyNowPrice)}
                              </p>
                            )}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </Section>

              {/* Active Bids */}
              <Section
                title="My Active Bids"
                icon={<Gavel className="w-4 h-4" />}
                link="/auctions"
                linkLabel="Browse"
              >
                {data.activeBids.length === 0 ? (
                  <EmptyState msg="You are not currently leading any bids." />
                ) : (
                  <div className="space-y-2">
                    {data.activeBids.map((b) => (
                      <Link href={`/pets/${b.petId}`} key={b.auctionId}>
                        <div className="flex items-center gap-3 p-3 rounded-lg border border-orange-400/20 bg-orange-400/3 hover:border-orange-400/40 transition-all cursor-pointer">
                          <PetThumb src={b.petImageUrl} name={b.petName} />
                          <div className="flex-1 min-w-0">
                            <p className="font-mono text-sm font-medium truncate">{b.petName ?? "Pet"}</p>
                            <p className="text-xs text-orange-400 font-mono font-bold">
                              Your bid: {formatCurrency(b.myBid ?? 0)}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[10px] text-muted-foreground font-mono flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {timeLeft(b.endsAt)}
                            </p>
                            <p className="text-[10px] text-orange-400/70 font-mono mt-0.5">locked</p>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </Section>

              {/* Past Won Auctions */}
              <Section
                title="Won Auctions"
                icon={<Trophy className="w-4 h-4" />}
                link="/profile"
                linkLabel="View Profile"
              >
                {data.wonAuctions.length === 0 ? (
                  <EmptyState msg="You haven't won any auctions yet." />
                ) : (
                  <div className="space-y-2">
                    {data.wonAuctions.map((w) => (
                      <Link href={`/pets/${w.petId}`} key={w.id}>
                        <div className="flex items-center gap-3 p-3 rounded-lg border border-yellow-400/20 bg-yellow-400/3 hover:border-yellow-400/40 transition-all cursor-pointer">
                          <PetThumb src={w.petImageUrl} name={w.petName} />
                          <div className="flex-1 min-w-0">
                            <p className="font-mono text-sm font-medium truncate">{w.petName ?? "Pet"}</p>
                            <p className="text-xs text-yellow-400 font-mono font-bold">
                              Won for {formatCurrency(w.finalBid ?? 0)}
                            </p>
                          </div>
                          <p className="text-[10px] text-muted-foreground font-mono shrink-0">
                            {new Date(w.endsAt).toLocaleDateString()}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </Section>

              {/* Sold Listings */}
              <Section
                title="Sold Listings"
                icon={<BarChart3 className="w-4 h-4" />}
              >
                {data.soldListings.length === 0 ? (
                  <EmptyState msg="You haven't sold any pets yet." />
                ) : (
                  <div className="space-y-2">
                    {data.soldListings.map((s) => (
                      <Link href={`/pets/${s.petId}`} key={s.id}>
                        <div className="flex items-center gap-3 p-3 rounded-lg border border-emerald-400/20 bg-emerald-400/3 hover:border-emerald-400/40 transition-all cursor-pointer">
                          <PetThumb src={s.petImageUrl} name={s.petName} />
                          <div className="flex-1 min-w-0">
                            <p className="font-mono text-sm font-medium truncate">{s.petName ?? "Pet"}</p>
                            <p className="text-xs text-emerald-400 font-mono font-bold">
                              Sold for {formatCurrency(s.finalBid ?? 0)}
                            </p>
                            <p className="text-[10px] text-muted-foreground font-mono">
                              to {s.buyer ?? "—"}
                            </p>
                          </div>
                          <p className="text-[10px] text-muted-foreground font-mono shrink-0">
                            {new Date(s.endsAt).toLocaleDateString()}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </Section>
            </div>

            {/* Notifications section */}
            <Section
              title="Notifications"
              icon={<Bell className="w-4 h-4" />}
              action={
                unread > 0 ? (
                  <button
                    onClick={markAllRead}
                    className="flex items-center gap-1 text-[11px] font-mono text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <CheckCheck className="w-3 h-3" />
                    Mark all read
                  </button>
                ) : undefined
              }
            >
              {notifications.length === 0 ? (
                <EmptyState msg="No notifications yet." />
              ) : (
                <div className="divide-y divide-border/30">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={cn(
                        "flex items-start gap-3 py-3 group",
                        !n.read && "bg-primary/3 -mx-4 px-4 rounded-lg"
                      )}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className={cn("text-[10px] font-mono font-bold uppercase", NOTIF_TYPE_COLORS[n.type])}>
                            {NOTIF_TYPE_LABELS[n.type] ?? n.type}
                          </span>
                          {!n.read && (
                            <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block" />
                          )}
                        </div>
                        <p className="text-sm text-foreground/80">{n.message}</p>
                        <p className="text-[10px] text-muted-foreground/60 mt-1 font-mono">
                          {new Date(n.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <button
                        onClick={() => deleteNotification(n.id)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive mt-1"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Section>
          </>
        ) : null}
      </div>
    </div>
  );
}

/* ── Sub-components ─────────────────────────────────────── */

function WalletCard({ icon, label, value, sub, color }: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  color: string;
}) {
  return (
    <div className={cn("rounded-xl border p-5 space-y-1", color)}>
      <div className="flex items-center gap-2 text-muted-foreground mb-2">
        {icon}
        <span className="text-[10px] font-mono uppercase tracking-widest">{label}</span>
      </div>
      <p className="font-display text-2xl font-bold text-foreground">{value}</p>
      <p className="text-[10px] font-mono text-muted-foreground/70">{sub}</p>
    </div>
  );
}

function StatCard({ icon, label, value, accent }: {
  icon: React.ReactNode;
  label: string;
  value: number | string;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-border/40 bg-card p-4 space-y-1">
      <div className={cn("flex items-center gap-1.5 text-muted-foreground", accent ?? "")}>
        {icon}
        <span className="text-[10px] font-mono uppercase tracking-widest">{label}</span>
      </div>
      <p className={cn("font-display text-xl font-bold", accent ?? "text-foreground")}>{value}</p>
    </div>
  );
}

function Section({ title, icon, link, linkLabel, action, children }: {
  title: string;
  icon: React.ReactNode;
  link?: string;
  linkLabel?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/40 bg-card overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border/40">
        <div className="flex items-center gap-2 text-muted-foreground">
          {icon}
          <span className="font-mono text-xs uppercase tracking-widest font-medium text-foreground">{title}</span>
        </div>
        {action ?? (link && linkLabel && (
          <Link href={link} className="flex items-center gap-1 text-[11px] font-mono text-muted-foreground hover:text-foreground transition-colors">
            {linkLabel}
            <ArrowRight className="w-3 h-3" />
          </Link>
        ))}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

function EmptyState({ msg }: { msg: string }) {
  return (
    <p className="text-center text-xs text-muted-foreground font-mono py-6">{msg}</p>
  );
}

function PetThumb({ src, name }: { src: string | null; name: string | null }) {
  return (
    <div className="w-10 h-10 rounded-lg bg-muted/40 border border-border/40 overflow-hidden shrink-0">
      {src ? (
        <img src={src} alt={name ?? "pet"} className="w-full h-full object-cover" />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-muted-foreground">
          <PawPrint className="w-4 h-4" />
        </div>
      )}
    </div>
  );
}
