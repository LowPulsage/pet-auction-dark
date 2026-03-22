import { useState } from "react";
import { motion } from "framer-motion";
import { ShoppingBag, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useLocale } from "@/context/locale-context";
import { cn, formatCurrency } from "@/lib/utils";

interface ShopItem {
  id: string;
  name: string;
  description: string;
  price: number;
  bonus: string;
  bonusValue?: number;
  category: "arena" | "healing" | "special";
}

interface InventoryItem { id: string; name: string; bonusValue: number; }
function addToArenaInventory(item: ShopItem) {
  if (item.category !== "arena" && item.category !== "special") return;
  if (!item.bonusValue) return;
  try {
    const inv: InventoryItem[] = JSON.parse(localStorage.getItem("arena-inventory") || "[]");
    inv.push({ id: item.id, name: item.name, bonusValue: item.bonusValue });
    localStorage.setItem("arena-inventory", JSON.stringify(inv));
  } catch { /* silent */ }
}

const SHOP_ITEMS: ShopItem[] = [
  {
    id: "strength-elixir",
    name: "Strength Elixir",
    description: "+20 Power in Arena battles",
    price: 250,
    bonus: "+20 Power",
    bonusValue: 20,
    category: "arena",
  },
  {
    id: "wisdom-scroll",
    name: "Wisdom Scroll",
    description: "+15 Strategic bonus in Arena",
    price: 200,
    bonus: "+15 Strategy",
    bonusValue: 15,
    category: "arena",
  },
  {
    id: "shadow-cloak",
    name: "Shadow Cloak",
    description: "+10 Evasion bonus in Arena",
    price: 180,
    bonus: "+10 Evasion",
    bonusValue: 10,
    category: "arena",
  },
  {
    id: "heal-potion",
    name: "Healing Potion",
    description: "Restore 30% pet health",
    price: 100,
    bonus: "+30% Health",
    category: "healing",
  },
  {
    id: "energy-drink",
    name: "Energy Drink",
    description: "Restore 40% pet energy",
    price: 120,
    bonus: "+40% Energy",
    category: "healing",
  },
  {
    id: "rare-crystal",
    name: "Rare Crystal",
    description: "+30 Power + combo bonus in Arena",
    price: 500,
    bonus: "+30 Power & Combos",
    bonusValue: 30,
    category: "special",
  },
];

const CATEGORY_COLORS: Record<string, { bg: string; border: string; label: string }> = {
  arena: {
    bg: "bg-purple-950/40",
    border: "border-purple-500/30",
    label: "Arena",
  },
  healing: {
    bg: "bg-green-950/40",
    border: "border-green-500/30",
    label: "Healing",
  },
  special: {
    bg: "bg-amber-950/40",
    border: "border-amber-500/30",
    label: "Special",
  },
};

function ShopItemCard({ item, onPurchase, loading }: { item: ShopItem; onPurchase: () => void; loading: boolean }) {
  const { user } = useAuth();
  const colors = CATEGORY_COLORS[item.category];
  const canAfford = user && user.balance >= item.price;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "relative group rounded-xl border p-4 transition-all duration-300 overflow-hidden",
        colors.bg,
        colors.border,
        canAfford ? "hover:border-primary/50 hover:shadow-lg hover:shadow-primary/20" : ""
      )}
    >
      {/* Background glow */}
      <div className="absolute inset-0 -z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/10 to-transparent" />
      </div>

      {/* Category badge */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground bg-black/40 px-2 py-1 rounded">
          {CATEGORY_COLORS[item.category].label}
        </span>
        <div className="text-xs font-mono font-bold text-primary">{formatCurrency(item.price)}</div>
      </div>

      {/* Content */}
      <h3 className="font-display font-bold text-sm mb-1">{item.name}</h3>
      <p className="text-xs text-muted-foreground mb-3 leading-relaxed">{item.description}</p>

      {/* Bonus */}
      <div className="bg-black/40 rounded-lg px-3 py-2 mb-3 border border-primary/20">
        <p className="text-[11px] font-mono text-primary font-bold">{item.bonus}</p>
      </div>

      {/* Button */}
      <Button
        onClick={onPurchase}
        disabled={loading || !canAfford}
        className="w-full h-8 text-xs font-mono uppercase tracking-widest gap-2"
        variant={canAfford ? "default" : "outline"}
        size="sm"
      >
        {loading ? (
          <><Loader2 className="w-3 h-3 animate-spin" /> Buying...</>
        ) : canAfford ? (
          <><ShoppingBag className="w-3 h-3" /> Buy</>
        ) : (
          <><AlertCircle className="w-3 h-3" /> Insufficient Funds</>
        )}
      </Button>
    </motion.div>
  );
}

export default function Shop() {
  const { user, refetch } = useAuth();
  const { toast } = useToast();
  const { t } = useLocale();
  const [purchasingId, setPurchasingId] = useState<string | null>(null);

  const handlePurchase = async (item: ShopItem) => {
    if (!user || user.balance < item.price) {
      toast({
        variant: "destructive",
        title: "Purchase Failed",
        description: "You don't have enough funds.",
      });
      return;
    }

    setPurchasingId(item.id);
    try {
      const res = await fetch("/api/wallet/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ itemId: item.id, itemName: item.name, price: item.price }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Purchase failed");
      }

      // Save arena/special items to local inventory
      addToArenaInventory(item);

      toast({
        variant: "success",
        title: "Purchase Successful",
        description: `Bought ${item.name} for ${formatCurrency(item.price)}`,
      });

      // Refresh user balance
      await refetch();
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Purchase Failed",
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setPurchasingId(null);
    }
  };

  return (
    <div className="pb-24 relative">
      <div 
        className="fixed inset-0 z-[-1] opacity-10 pointer-events-none bg-cover bg-center"
        style={{ backgroundImage: `url(${import.meta.env.BASE_URL}images/bg-texture.webp)` }}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-24">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-12">
          <div className="flex items-center gap-3 mb-4">
            <ShoppingBag className="w-8 h-8 text-primary" />
            <h1 className="text-4xl font-display font-bold">Item Shop</h1>
          </div>
          <p className="text-muted-foreground max-w-2xl">
            Equip your creatures with powerful items to boost their performance in arena battles. Each item provides unique bonuses and stat improvements.
          </p>
        </motion.div>

        {/* Balance display */}
        {user && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="bg-card/80 border border-border rounded-xl p-4 mb-8 flex items-center justify-between"
          >
            <span className="text-sm font-mono text-muted-foreground uppercase tracking-widest">Your Balance</span>
            <span className="text-2xl font-black font-mono text-primary">{formatCurrency(user.balance)}</span>
          </motion.div>
        )}

        {/* Items by category */}
        {Object.keys(CATEGORY_COLORS).map((category, categoryIdx) => {
          const itemsInCategory = SHOP_ITEMS.filter(item => item.category === category);
          if (itemsInCategory.length === 0) return null;

          return (
            <motion.div
              key={category}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + categoryIdx * 0.1 }}
              className="mb-10"
            >
              <h2 className="text-lg font-display font-bold mb-4 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-primary" />
                {CATEGORY_COLORS[category].label} Items
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {itemsInCategory.map(item => (
                  <ShopItemCard
                    key={item.id}
                    item={item}
                    onPurchase={() => handlePurchase(item)}
                    loading={purchasingId === item.id}
                  />
                ))}
              </div>
            </motion.div>
          );
        })}

        {/* Empty state */}
        {!user && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-16"
          >
            <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <p className="text-muted-foreground font-mono text-sm">Log in to view available items</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}
