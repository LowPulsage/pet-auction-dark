import { Link } from "wouter";
import { Layers, Activity, Zap, Sparkles } from "lucide-react";
import { SidebarPanel } from "./sidebar-panel";
import { formatCurrency, cn } from "@/lib/utils";
import { useCountdown } from "@/hooks/use-countdown";
import type { PetWithAuction } from "@workspace/api-client-react";

interface SidebarOtherAuctionsProps {
  pets: PetWithAuction[];
  excludePetId: number;
}

function OtherAuctionCard({ data }: { data: PetWithAuction }) {
  const { pet, auction } = data;
  const { timeLeft, isEnded } = useCountdown(auction.endsAt);
  const currentPrice = auction.currentBid ?? auction.startingPrice;
  const isDecaying = pet.health < 30 || pet.energy < 30 || (pet.desirability ?? 5) < 3;

  return (
    <Link href={`/pets/${pet.id}`}>
      <div className={cn(
        "flex gap-3 p-2.5 rounded-lg border transition-all cursor-pointer group",
        isDecaying && !isEnded
          ? "bg-destructive/5 border-destructive/30 hover:border-destructive/60"
          : "bg-background/50 border-border/40 hover:border-primary/40"
      )}>
        {pet.imageUrl ? (
          <img
            src={pet.imageUrl}
            alt={pet.name}
            className={cn(
              "w-12 h-12 rounded-lg object-cover shrink-0 border border-border/40",
              isEnded && "grayscale"
            )}
          />
        ) : (
          <div className="w-12 h-12 rounded-lg bg-muted shrink-0 border border-border/40" />
        )}
        <div className="flex-1 min-w-0">
          <p className={cn(
            "text-xs font-display font-bold truncate transition-colors",
            isDecaying && !isEnded ? "text-destructive group-hover:text-destructive/80" : "text-foreground group-hover:text-primary"
          )}>
            {pet.name}
          </p>
          <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{pet.species}</p>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-[11px] font-mono text-primary font-bold">
              {formatCurrency(currentPrice)}
            </span>
            <span className={cn(
              "text-[10px] font-mono",
              isEnded ? "text-destructive" : "text-muted-foreground"
            )}>
              {timeLeft}
            </span>
          </div>
          {/* Mini stat row */}
          <div className="flex items-center gap-1.5 mt-1">
            {[
              { v: pet.health, icon: <Activity className="w-2.5 h-2.5" /> },
              { v: pet.energy, icon: <Zap className="w-2.5 h-2.5" /> },
              { v: (pet.desirability ?? 5) * 10, icon: <Sparkles className="w-2.5 h-2.5" /> },
            ].map(({ v, icon }, idx) => (
              <div key={idx} className="flex items-center gap-0.5">
                <span className={cn("w-2.5 h-2.5 shrink-0", v < 30 ? "text-destructive" : v < 60 ? "text-yellow-500" : "text-primary")}>
                  {icon}
                </span>
                <span className={cn(
                  "text-[10px] font-mono",
                  v < 30 ? "text-destructive" : "text-muted-foreground"
                )}>
                  {v}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Link>
  );
}

export function SidebarOtherAuctions({ pets, excludePetId }: SidebarOtherAuctionsProps) {
  const others = pets
    .filter(p => p.pet.id !== excludePetId && p.auction.status === "active")
    .slice(0, 4);

  if (others.length === 0) return null;

  return (
    <SidebarPanel
      title="Other Auctions"
      icon={<Layers className="w-3.5 h-3.5" />}
      badge={others.length}
    >
      <div className="space-y-2">
        {others.map(item => (
          <OtherAuctionCard key={item.pet.id} data={item} />
        ))}
      </div>
    </SidebarPanel>
  );
}
