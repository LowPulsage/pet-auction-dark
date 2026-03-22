import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { Link } from "wouter";
import { format } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import { 
  useGetPet, 
  useListBids, 
  useListPets,
  usePlaceBid, 
  getListBidsQueryKey 
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Activity, Zap, Sparkles, Clock, Gavel, ArrowLeft, Loader2, Skull, HeartPulse, Pill, Utensils, Moon, Sword, ShoppingBag, CheckCircle, Tag, User, TrendingUp, Star, Timer, DollarSign, Wrench } from "lucide-react";
import { StatBar } from "@/components/stat-bar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCountdown } from "@/hooks/use-countdown";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useLocale } from "@/context/locale-context";
import { formatCurrency, formatAge, computeIntrinsicValue, cn } from "@/lib/utils";
import { SidebarOtherAuctions } from "@/components/sidebar/sidebar-other-auctions";
import { SidebarEndangered } from "@/components/sidebar/sidebar-endangered";

export default function PetDetail() {
  const [, params] = useRoute("/pets/:id");
  const petId = parseInt(params?.id || "0", 10);
  const queryClient = useQueryClient();

  const { data: detailData, isLoading: isLoadingPet, refetch: refetchPet } = useGetPet(petId);
  const { data: bids, isLoading: isLoadingBids } = useListBids(detailData?.auction.id || 0, {
    query: { enabled: !!detailData?.auction.id }
  });
  const { data: allPets } = useListPets();

  const placeBidMutation = usePlaceBid({
    mutation: {
      onSuccess: () => {
        if (detailData) {
          queryClient.invalidateQueries({ queryKey: getListBidsQueryKey(detailData.auction.id) });
        }
        setBidAmount("");
      }
    }
  });

  const [bidderName, setBidderName] = useState("");
  const [bidAmount, setBidAmount] = useState("");
  const [formError, setFormError] = useState("");
  const [careLoading, setCareLoading] = useState<"heal" | "feed" | null>(null);
  const [modeLoading, setModeLoading] = useState(false);
  const [buyNowLoading, setBuyNowLoading] = useState(false);
  const [cancelBidLoading, setCancelBidLoading] = useState(false);
  const { user, isAuthenticated, refetch: refetchAuth } = useAuth();
  const { toast } = useToast();
  const { t } = useLocale();

  // Owner = winner OR seller who got their listing back (no bids / cancelled)
  const isOwner = isAuthenticated && !!user && !!detailData &&
    detailData.auction.status === "ended" &&
    (
      detailData.auction.currentBidder === user.username ||
      (detailData.auction.currentBidder == null && detailData.auction.seller === user.username)
    );

  // Seller = the user who listed this pet (active auction)
  const isSeller = isAuthenticated && !!user && !!detailData &&
    detailData.auction.status === "active" &&
    !!detailData.auction.seller &&
    detailData.auction.seller === user.username;

  const handleHeal = async () => {
    setCareLoading("heal");
    try {
      const res = await fetch(`/api/pets/${petId}/heal`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      await refetchPet();
      await refetchAuth();
      toast({ title: t.care.medicine, description: t.care.healSuccess });
    } catch (err: any) {
      const msg = err.message ?? "";
      toast({
        title: t.care.medicine,
        description: msg.toLowerCase().includes("insufficient") ? t.care.insufficientFunds : msg,
        variant: "destructive",
      });
    } finally {
      setCareLoading(null);
    }
  };

  const handleFeed = async () => {
    setCareLoading("feed");
    try {
      const res = await fetch(`/api/pets/${petId}/feed`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      await refetchPet();
      await refetchAuth();
      toast({ title: t.care.food, description: t.care.feedSuccess });
    } catch (err: any) {
      const msg = err.message ?? "";
      toast({
        title: t.care.food,
        description: msg.toLowerCase().includes("insufficient") ? t.care.insufficientFunds : msg,
        variant: "destructive",
      });
    } finally {
      setCareLoading(null);
    }
  };

  const handleModeChange = async (newMode: "duty" | "rest") => {
    if (!detailData || modeLoading) return;
    if (detailData.pet.mode === newMode) return;
    setModeLoading(true);
    try {
      const res = await fetch(`/api/pets/${petId}/mode`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: newMode }),
      });
      if (!res.ok) throw new Error("Failed");
      await refetchPet();
      toast({ title: t.care.modeChanged, description: newMode === "rest" ? t.care.modeRestDesc : t.care.modeDutyDesc });
    } catch {
      toast({ title: "Error", description: "Could not change mode.", variant: "destructive" });
    } finally {
      setModeLoading(false);
    }
  };

  const handleBuyNow = async () => {
    if (!detailData) return;
    setBuyNowLoading(true);
    try {
      const res = await fetch(`/api/auctions/${detailData.auction.id}/buy-now`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      await refetchPet();
      await refetchAuth();
      toast({ title: t.buyNow.successTitle, description: t.buyNow.successDesc });
    } catch (err: any) {
      const msg = err.message ?? "";
      toast({
        title: t.buyNow.failTitle,
        description: msg.toLowerCase().includes("insufficient") ? t.buyNow.insufficientFunds : msg,
        variant: "destructive",
      });
    } finally {
      setBuyNowLoading(false);
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [petId]);

  useEffect(() => {
    if (isAuthenticated && user) {
      setBidderName(user.username);
    }
  }, [isAuthenticated, user]);

  if (isLoadingPet) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!detailData) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center p-4">
        <Skull className="w-16 h-16 text-muted-foreground mb-4" />
        <h1 className="text-2xl font-display mb-2">Entity Not Found</h1>
        <Link href="/" className="text-primary hover:underline font-mono">Return to Morgue</Link>
      </div>
    );
  }

  const { pet, auction } = detailData;
  const currentPrice = auction.currentBid ?? auction.startingPrice;
  const minNextBid = currentPrice + 1; // Assuming integer increments

  const handlePlaceBid = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!isAuthenticated && !bidderName.trim()) {
      setFormError("Identity is required to bind a contract.");
      return;
    }

    const amount = parseInt(bidAmount, 10);
    if (isNaN(amount) || amount < minNextBid) {
      setFormError(`Offer must be at least ${formatCurrency(minNextBid)}.`);
      return;
    }

    placeBidMutation.mutate({
      id: auction.id,
      data: {
        bidder: bidderName,
        amount: amount,
      }
    });
  };

  const handleCancelBid = async () => {
    if (!detailData) return;
    setCancelBidLoading(true);
    try {
      const res = await fetch(`/api/auctions/${detailData.auction.id}/bid`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to cancel bid");
      await refetchPet();
      queryClient.invalidateQueries({ queryKey: getListBidsQueryKey(detailData.auction.id) });
      toast({ title: "Bid Cancelled", description: "Your bid has been withdrawn from this auction." });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Cancel Failed", description: err.message });
    } finally {
      setCancelBidLoading(false);
    }
  };

  return (
    <div className="pb-20 relative">
      <div 
        className="fixed inset-0 z-[-1] opacity-10 pointer-events-none bg-cover bg-center"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/bg-texture.webp)` }}
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24">
        <Link href="/" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-mono text-sm mb-8 group">
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to Auction Block
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_300px] gap-6 items-start">

          {/* ═══ COL 1: VISUAL ═══ — mobile: order-1 */}
          <div className="order-1 lg:order-none lg:sticky lg:top-24 space-y-4">
            {pet.imageUrl ? (
              <div className="rounded-2xl overflow-hidden border border-border/50 relative shadow-2xl">
                <img src={pet.imageUrl} alt={pet.name} className="w-full aspect-[3/4] object-cover object-center" />
                <div className="absolute inset-0 bg-gradient-to-t from-background/80 via-transparent to-transparent" />
                {/* species + rarity overlaid at bottom */}
                <div className="absolute bottom-0 left-0 right-0 p-4 flex flex-wrap gap-2">
                  <span className="text-[11px] font-mono uppercase tracking-widest bg-background/80 border border-border/60 px-2 py-1 rounded-md backdrop-blur-sm text-primary font-bold">
                    {pet.species}
                  </span>
                  <span className="text-[11px] font-mono uppercase tracking-widest bg-background/80 border border-border/60 px-2 py-1 rounded-md backdrop-blur-sm text-amber-400 font-bold flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />{pet.rarity}%
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-border/50 aspect-[3/4] flex flex-col items-center justify-center bg-card/60 space-y-3 shadow-lg">
                <Skull className="w-16 h-16 text-muted-foreground/20" />
                <span className="text-xs font-mono text-muted-foreground/40 uppercase tracking-widest">No Image</span>
              </div>
            )}

            {/* compact vitals card in col 1 */}
            {(() => {
              const desirability = pet.desirability ?? 5;
              const age = pet.age ?? 0;
              const lifespan = pet.lifespan ?? 10;
              const iv = computeIntrinsicValue({ baseValue: pet.baseValue ?? 100, health: pet.health, desirability, age, lifespan });
              const agePercent = lifespan > 0 ? Math.min(100, (age / lifespan) * 100) : 0;
              return (
                <div className="bg-card/60 border border-border/60 rounded-xl p-4 space-y-3 backdrop-blur-sm">
                  <p className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground/60">Vital Signs</p>
                  <StatBar label="Health" value={pet.health} icon={<Activity className="w-4 h-4" />} />
                  <StatBar label="Energy" value={pet.energy} icon={<Zap className="w-4 h-4" />} />
                  <StatBar label="Desirability" value={desirability * 10} icon={<Star className="w-4 h-4" />} />
                  {/* Age bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground">
                      <span className="flex items-center gap-1"><Timer className="w-3 h-3" />Age</span>
                      <span>{formatAge(age)} / {formatAge(lifespan)}</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          agePercent > 80 ? "bg-destructive" : agePercent > 50 ? "bg-amber-400" : "bg-blue-400/60"
                        )}
                        style={{ width: `${agePercent}%` }}
                      />
                    </div>
                  </div>
                  {/* Intrinsic Value */}
                  <div className="h-px bg-border/40 w-full" />
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground/60 flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" />Intrinsic Value
                    </span>
                    <span className="font-bold font-mono text-primary text-sm">{formatCurrency(iv)}</span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* ═══ COL 2: PET INFO + HISTORY ═══ — mobile: order-3 */}
          <div className="order-3 lg:order-none space-y-6 min-w-0">
            {/* Pet name & description */}
            <div className="bg-card/80 border border-border p-6 md:p-8 rounded-2xl gothic-border relative overflow-hidden backdrop-blur-sm">
              <header className="mb-6">
                <h1 className="text-4xl md:text-5xl font-display font-bold text-foreground drop-shadow-md leading-tight">
                  {pet.name}
                </h1>
                <p className="text-primary font-mono mt-2 uppercase tracking-widest text-sm font-semibold">
                  Species: {pet.species}
                </p>
              </header>
              <div className="prose prose-invert max-w-none text-muted-foreground font-sans leading-relaxed">
                <p>{pet.description}</p>
              </div>

              {/* Breed Parameters */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-border/40">
                {[
                  { icon: <Timer className="w-3.5 h-3.5" />, label: "Lifespan", value: `${pet.lifespan ?? 10} yr`, color: "text-blue-400" },
                  { icon: <Star className="w-3.5 h-3.5" />, label: "Base Desirability", value: `${(pet.desirability ?? 5).toFixed(1)} / 10`, color: "text-amber-400" },
                  { icon: <Wrench className="w-3.5 h-3.5" />, label: "Maintenance", value: formatCurrency(pet.maintenanceCost ?? 10), color: "text-orange-400" },
                  { icon: <DollarSign className="w-3.5 h-3.5" />, label: "Base Value", value: formatCurrency(pet.baseValue ?? 100), color: "text-primary" },
                ].map(({ icon, label, value, color }) => (
                  <div key={label} className="bg-background/40 rounded-lg border border-border/40 px-3 py-2.5 space-y-1">
                    <p className={`text-[10px] font-mono uppercase tracking-widest flex items-center gap-1 ${color}/70`}>
                      {icon}{label}
                    </p>
                    <p className={`font-bold font-mono text-sm ${color}`}>{value}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Contract History (bid log) */}
            <div className="bg-card/80 border border-border p-6 rounded-2xl gothic-border backdrop-blur-sm flex flex-col h-[320px]">
              <h3 className="text-xl font-display font-bold mb-4 border-b border-border/50 pb-2">
                Contract History
              </h3>
              <div className="flex-grow overflow-y-auto pr-2 space-y-3 custom-scrollbar">
                {isLoadingBids ? (
                  <div className="flex justify-center py-4"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
                ) : bids?.length === 0 ? (
                  <p className="text-muted-foreground text-sm font-mono text-center py-8 opacity-50">No offers have been made.</p>
                ) : (
                  <AnimatePresence initial={false}>
                    {[...bids].sort((a, b) => b.amount - a.amount).map((bid, index) => (
                      <motion.div
                        key={bid.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.3, delay: index * 0.05 }}
                        className={cn(
                          "p-3 rounded-lg border flex justify-between items-center text-sm font-mono",
                          index === 0 ? "bg-primary/10 border-primary/30" : "bg-background/50 border-border/50"
                        )}
                      >
                        <div>
                          <p className={cn("font-bold", index === 0 ? "text-primary" : "text-foreground")}>
                            {bid.bidder}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {format(new Date(bid.createdAt), "HH:mm:ss")}
                          </p>
                        </div>
                        <span className={cn("font-bold", index === 0 && "drop-shadow-[0_0_5px_rgba(34,197,94,0.5)]")}>
                          {formatCurrency(bid.amount)}
                        </span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                )}
              </div>
            </div>
          </div>

          {/* ═══ COL 3: AUCTION ACTIONS ═══ — mobile: order-2 (important info first!) */}
          <div className="order-2 lg:order-none space-y-4">
            <AuctionStatusPanel auction={auction} currentPrice={currentPrice} />

            <div className="bg-card/80 border border-border p-6 rounded-2xl gothic-border backdrop-blur-sm">
              <h3 className="text-xl font-display font-bold mb-4 flex items-center gap-2">
                <Gavel className="w-5 h-5 text-primary" />
                Place Offer
              </h3>
              
              {auction.status === 'ended' ? (
                <div className="bg-muted p-4 rounded-lg text-center border border-border">
                  <p className="text-muted-foreground font-mono text-sm">This contract has concluded.</p>
                  {auction.currentBidder && (
                    <p className="mt-2 text-foreground font-bold">Won by {auction.currentBidder}</p>
                  )}
                </div>
              ) : auction.status === 'preparing' ? (
                <div className="bg-blue-950/30 border border-blue-500/30 p-4 rounded-lg text-center space-y-3">
                  <div className="flex items-center justify-center gap-2 text-blue-400">
                    <Clock className="w-5 h-5 animate-pulse" />
                    <span className="font-mono text-sm font-bold uppercase tracking-widest">Preparing Relist</span>
                  </div>
                  <p className="text-blue-300/70 font-mono text-xs leading-relaxed">
                    No bids were placed. A new auction will begin automatically when the timer runs out.
                  </p>
                </div>
              ) : auction.status === 'recovering' ? (
                <div className="bg-amber-950/30 border border-amber-500/30 p-4 rounded-lg text-center space-y-3">
                  <div className="flex items-center justify-center gap-2 text-amber-400">
                    <HeartPulse className="w-5 h-5 animate-pulse" />
                    <span className="font-mono text-sm font-bold uppercase tracking-widest">Recovering</span>
                  </div>
                  <p className="text-amber-300/70 font-mono text-xs leading-relaxed">
                    The creature's vital signs collapsed. Bidding is suspended while it recovers +10% per minute.
                  </p>
                  <div className="w-full bg-amber-950/50 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-full bg-amber-400/60 rounded-full transition-all duration-1000"
                      style={{ width: `${Math.min(100, ((pet.health + pet.energy) / 200) * 100)}%` }}
                    />
                  </div>
                  <p className="text-[11px] font-mono text-amber-400/60">
                    Vitals: {Math.round(pet.health)}% / {Math.round(pet.energy)}%
                  </p>
                </div>
              ) : isSeller ? (
                <div className="bg-primary/5 border border-primary/20 p-4 rounded-lg text-center space-y-2">
                  <ShoppingBag className="w-6 h-6 text-primary/60 mx-auto" />
                  <p className="text-sm font-mono text-muted-foreground">This is your active listing.</p>
                  <p className="text-xs font-mono text-muted-foreground/60">You cannot bid on your own pet.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Winning notice + cancel option */}
                  {isAuthenticated && user?.username === auction.currentBidder && auction.status === "active" && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-primary/10 border border-primary/30 rounded-xl p-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-primary flex-shrink-0" />
                        <div>
                          <p className="text-xs font-mono font-bold text-primary">You are winning</p>
                          <p className="text-[10px] font-mono text-muted-foreground">Current bid: {formatCurrency(auction.currentBid ?? 0)}</p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCancelBid}
                        disabled={cancelBidLoading}
                        className="text-destructive border-destructive/40 hover:bg-destructive/10 hover:border-destructive/70 font-mono text-xs h-8 shrink-0"
                      >
                        {cancelBidLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : "Withdraw"}
                      </Button>
                    </motion.div>
                  )}

                  <form onSubmit={handlePlaceBid} className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Your Identity</label>
                      <Input 
                        placeholder="Enter name..." 
                        value={bidderName}
                        onChange={(e) => setBidderName(e.target.value)}
                        disabled={placeBidMutation.isPending || isAuthenticated}
                        className={cn("font-mono", isAuthenticated && "bg-muted/50 text-muted-foreground")}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                        Offer Amount (Min: {formatCurrency(minNextBid)})
                      </label>
                      <Input 
                        type="number" 
                        placeholder={minNextBid.toString()}
                        value={bidAmount}
                        onChange={(e) => setBidAmount(e.target.value)}
                        disabled={placeBidMutation.isPending}
                        className="font-mono text-primary font-bold"
                      />
                    </div>

                    <AnimatePresence>
                      {formError && (
                        <motion.p 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="text-destructive text-xs font-mono"
                        >
                          {formError}
                        </motion.p>
                      )}
                      {placeBidMutation.isError && (
                        <motion.p 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="text-destructive text-xs font-mono"
                        >
                          Error: {placeBidMutation.error.message || "Failed to place bid"}
                        </motion.p>
                      )}
                    </AnimatePresence>

                    <Button 
                      type="submit" 
                      className="w-full font-display tracking-widest text-lg h-12 mt-2"
                      disabled={placeBidMutation.isPending}
                    >
                      {placeBidMutation.isPending ? "Binding..." : "BIND CONTRACT"}
                    </Button>
                  </form>
                </div>
              )}
            </div>

            {/* Buy Now Panel — hidden for the seller */}
            {auction.buyNowPrice && auction.status === "active" && !isSeller && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-amber-950/30 border border-amber-500/40 p-6 rounded-2xl backdrop-blur-sm space-y-4"
              >
                <div>
                  <h3 className="text-xl font-display font-bold flex items-center gap-2 text-amber-300">
                    <ShoppingBag className="w-5 h-5" />
                    {t.buyNow.title}
                  </h3>
                  <p className="text-xs text-amber-400/70 font-mono mt-1">{t.buyNow.subtitle}</p>
                </div>
                <div className="flex items-center justify-between bg-amber-950/40 px-3 py-2 rounded-lg border border-amber-500/20">
                  <span className="text-xs font-mono uppercase tracking-wider text-amber-400/70">{t.buyNow.price}</span>
                  <span className="font-bold font-mono text-amber-300 text-lg">{formatCurrency(auction.buyNowPrice)}</span>
                </div>
                {isAuthenticated && user && (
                  <div className="flex items-center justify-between bg-background/30 px-3 py-2 rounded-lg border border-border/30">
                    <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">{t.care.balance}</span>
                    <span className={cn("font-bold font-mono text-sm", (user.balance ?? 0) < auction.buyNowPrice ? "text-destructive" : "text-foreground")}>
                      {formatCurrency(user.balance ?? 0)}
                    </span>
                  </div>
                )}
                {!isAuthenticated ? (
                  <p className="text-xs text-center font-mono text-muted-foreground">{t.buyNow.loginRequired}</p>
                ) : (
                  <Button
                    onClick={handleBuyNow}
                    disabled={buyNowLoading || (user?.balance ?? 0) < auction.buyNowPrice}
                    className="w-full h-12 font-display tracking-widest text-base bg-amber-500 hover:bg-amber-400 text-black font-bold"
                  >
                    {buyNowLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4 mr-2" />
                        {t.buyNow.button} {formatCurrency(auction.buyNowPrice)}
                      </>
                    )}
                  </Button>
                )}
              </motion.div>
            )}

            {/* Pet Care Panel — only for the winner */}
            <AnimatePresence>
              {isOwner && detailData && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 16 }}
                  className="bg-card/80 border border-primary/20 p-6 rounded-2xl gothic-border backdrop-blur-sm space-y-4"
                >
                  <div>
                    <h3 className="text-xl font-display font-bold flex items-center gap-2">
                      <HeartPulse className="w-5 h-5 text-primary" />
                      {t.care.title}
                    </h3>
                    <p className="text-xs text-muted-foreground font-mono mt-1">{t.care.subtitle}</p>
                  </div>

                  <div className="flex items-center justify-between bg-background/50 px-3 py-2 rounded-lg border border-border/50">
                    <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">{t.care.balance}</span>
                    <span className="font-bold font-mono text-primary">{formatCurrency(user?.balance ?? 0)}</span>
                  </div>

                  <div className="space-y-3">
                    {/* Medicine */}
                    <div className="bg-background/40 border border-border/50 rounded-xl p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                          <Pill className="w-4 h-4 text-red-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm text-foreground">{t.care.medicine}</p>
                          <p className="text-[11px] text-muted-foreground font-mono">{t.care.medicineDesc}</p>
                        </div>
                        <span className="font-bold font-mono text-primary text-sm shrink-0">{t.care.medicineCost}</span>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-mono text-muted-foreground">
                          <span>{t.common.health}</span>
                          <span>{Math.round(detailData.pet.health)}/100</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-full bg-red-400/70 rounded-full transition-all duration-500"
                            style={{ width: `${detailData.pet.health}%` }}
                          />
                        </div>
                      </div>
                      <Button
                        size="sm"
                        className="w-full font-mono tracking-widest text-xs h-9"
                        onClick={handleHeal}
                        disabled={careLoading !== null || detailData.pet.health >= 100}
                      >
                        {careLoading === "heal" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : detailData.pet.health >= 100 ? (
                          t.care.maxed
                        ) : (
                          t.care.buy
                        )}
                      </Button>
                    </div>

                    {/* Food */}
                    <div className="bg-background/40 border border-border/50 rounded-xl p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center">
                          <Utensils className="w-4 h-4 text-yellow-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm text-foreground">{t.care.food}</p>
                          <p className="text-[11px] text-muted-foreground font-mono">{t.care.foodDesc}</p>
                        </div>
                        <span className="font-bold font-mono text-primary text-sm shrink-0">{t.care.foodCost}</span>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-mono text-muted-foreground">
                          <span>{t.common.energy}</span>
                          <span>{Math.round(detailData.pet.energy)}/100</span>
                        </div>
                        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                          <div
                            className="h-full bg-yellow-400/70 rounded-full transition-all duration-500"
                            style={{ width: `${detailData.pet.energy}%` }}
                          />
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full font-mono tracking-widest text-xs h-9"
                        onClick={handleFeed}
                        disabled={careLoading !== null || detailData.pet.energy >= 100}
                      >
                        {careLoading === "feed" ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : detailData.pet.energy >= 100 ? (
                          t.care.maxed
                        ) : (
                          t.care.buy
                        )}
                      </Button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Mode Panel — only for the owner */}
            <AnimatePresence>
              {isOwner && detailData && (
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 16 }}
                  className="bg-card/80 border border-border p-6 rounded-2xl gothic-border backdrop-blur-sm space-y-4"
                >
                  <div>
                    <h3 className="text-xl font-display font-bold flex items-center gap-2">
                      {detailData.pet.mode === "rest"
                        ? <Moon className="w-5 h-5 text-blue-400" />
                        : <Sword className="w-5 h-5 text-orange-400" />}
                      {t.care.modeTitle}
                    </h3>
                    <p className="text-xs text-muted-foreground font-mono mt-1">{t.care.modeSubtitle}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {/* Duty */}
                    <button
                      onClick={() => handleModeChange("duty")}
                      disabled={modeLoading || detailData.pet.mode === "duty"}
                      className={cn(
                        "relative rounded-xl border p-4 text-left transition-all duration-200 flex flex-col gap-2 group",
                        detailData.pet.mode === "duty"
                          ? "bg-orange-500/10 border-orange-500/50 cursor-default"
                          : "bg-background/40 border-border/40 hover:border-orange-400/40 hover:bg-orange-500/5"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <div className={cn(
                          "w-7 h-7 rounded-lg flex items-center justify-center",
                          detailData.pet.mode === "duty"
                            ? "bg-orange-500/20 border border-orange-500/40"
                            : "bg-muted border border-border"
                        )}>
                          <Sword className={cn("w-3.5 h-3.5", detailData.pet.mode === "duty" ? "text-orange-400" : "text-muted-foreground")} />
                        </div>
                        <span className={cn("font-display font-bold text-sm", detailData.pet.mode === "duty" ? "text-orange-400" : "text-foreground")}>
                          {t.care.modeDuty}
                        </span>
                        {detailData.pet.mode === "duty" && (
                          <span className="ml-auto text-[9px] font-mono uppercase tracking-widest text-orange-400 bg-orange-400/10 px-1.5 py-0.5 rounded">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-muted-foreground leading-relaxed">{t.care.modeDutyDesc}</p>
                    </button>

                    {/* Rest */}
                    <button
                      onClick={() => handleModeChange("rest")}
                      disabled={modeLoading || detailData.pet.mode === "rest"}
                      className={cn(
                        "relative rounded-xl border p-4 text-left transition-all duration-200 flex flex-col gap-2 group",
                        detailData.pet.mode === "rest"
                          ? "bg-blue-500/10 border-blue-500/50 cursor-default"
                          : "bg-background/40 border-border/40 hover:border-blue-400/40 hover:bg-blue-500/5"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <div className={cn(
                          "w-7 h-7 rounded-lg flex items-center justify-center",
                          detailData.pet.mode === "rest"
                            ? "bg-blue-500/20 border border-blue-500/40"
                            : "bg-muted border border-border"
                        )}>
                          <Moon className={cn("w-3.5 h-3.5", detailData.pet.mode === "rest" ? "text-blue-400" : "text-muted-foreground")} />
                        </div>
                        <span className={cn("font-display font-bold text-sm", detailData.pet.mode === "rest" ? "text-blue-400" : "text-foreground")}>
                          {t.care.modeRest}
                        </span>
                        {detailData.pet.mode === "rest" && (
                          <span className="ml-auto text-[9px] font-mono uppercase tracking-widest text-blue-400 bg-blue-400/10 px-1.5 py-0.5 rounded">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-muted-foreground leading-relaxed">{t.care.modeRestDesc}</p>
                    </button>
                  </div>

                  {modeLoading && (
                    <div className="flex items-center gap-2 justify-center text-xs font-mono text-muted-foreground">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Switching mode...
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Other Active Auctions */}
            <SidebarOtherAuctions pets={allPets ?? []} excludePetId={petId} />

            {/* Most Endangered */}
            <SidebarEndangered pets={allPets ?? []} excludePetId={petId} />

          </div>
        </div>
      </div>
    </div>
  );
}

function AuctionStatusPanel({ auction, currentPrice }: { auction: any, currentPrice: number }) {
  const { timeLeft, isEnded } = useCountdown(auction.endsAt);
  const isPreparing = auction.status === "preparing";
  const isActive = auction.status === "active";

  return (
    <div className={cn(
      "p-6 rounded-2xl border gothic-border backdrop-blur-sm relative overflow-hidden",
      isPreparing
        ? "bg-blue-950/20 border-blue-500/30"
        : isEnded
          ? "bg-muted/50 border-border"
          : "bg-primary/5 border-primary/20"
    )}>
      {/* Glow effect for active auction */}
      {isActive && (
        <div className="absolute -top-20 -right-20 w-40 h-40 bg-primary/20 rounded-full blur-[50px] pointer-events-none" />
      )}
      
      <div className="relative z-10 flex flex-col gap-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-muted-foreground mb-1">
            {isPreparing ? "Last Bid" : "Current Value"}
          </p>
          <div className="text-4xl font-bold font-mono text-foreground tracking-tight drop-shadow-md flex items-center gap-2">
            {formatCurrency(currentPrice)}
            {auction.currentBidder && isActive && (
              <span className="text-sm font-sans bg-primary/20 text-primary px-2 py-1 rounded border border-primary/30 ml-2">
                Leading
              </span>
            )}
          </div>
          {auction.currentBidder && !isPreparing && (
            <p className="text-sm text-muted-foreground mt-1 font-mono">
              by <span className="text-foreground">{auction.currentBidder}</span>
            </p>
          )}
        </div>

        {/* Seller badge for user-listed pets */}
        {auction.seller && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/25">
            <Tag className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase tracking-widest text-amber-400/70 leading-none mb-0.5">Listed by trader</p>
              <p className="text-sm font-mono font-bold text-amber-300 truncate flex items-center gap-1">
                <User className="w-3 h-3 inline" /> {auction.seller}
              </p>
            </div>
          </div>
        )}

        <div className="h-px bg-border/50 w-full" />

        <div>
          <p className={cn(
            "text-xs font-mono uppercase tracking-wider mb-1 flex items-center gap-1",
            isPreparing ? "text-blue-400/70" : "text-muted-foreground"
          )}>
            <Clock className="w-3 h-3" />
            {isPreparing ? "New Auction In" : "Time Remaining"}
          </p>
          <div className={cn(
            "text-2xl font-mono font-bold tracking-tight",
            isPreparing ? "text-blue-400" : isEnded ? "text-destructive" : "text-foreground"
          )}>
            {timeLeft}
          </div>
        </div>
      </div>
    </div>
  );
}
