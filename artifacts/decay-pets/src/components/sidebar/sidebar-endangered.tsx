import { Link } from "wouter";
import { Flame } from "lucide-react";
import { SidebarPanel } from "./sidebar-panel";
import { formatCurrency, cn } from "@/lib/utils";
import { useCountdown } from "@/hooks/use-countdown";
import type { PetWithAuction } from "@workspace/api-client-react";
import { useLocale } from "@/context/locale-context";

interface SidebarEndangeredProps {
  pets: PetWithAuction[];
  excludePetId?: number;
}

function StatDot({ value }: { value: number }) {
  const color = value < 20 ? "bg-destructive" : value < 40 ? "bg-yellow-500" : "bg-primary";
  return (
    <span
      className={cn("inline-block w-1.5 h-1.5 rounded-full shrink-0", color)}
      style={{ opacity: Math.max(0.4, value / 100) }}
    />
  );
}

function EndangeredRow({ data }: { data: PetWithAuction }) {
  const { pet, auction } = data;
  const { timeLeft } = useCountdown(auction.endsAt);
  const danger = Math.round((pet.health + pet.energy + pet.rarity) / 3);

  return (
    <Link href={`/pets/${pet.id}`}>
      <div className="flex items-center gap-2 p-2 rounded-lg bg-background/50 hover:bg-background/80 border border-border/40 hover:border-destructive/40 transition-all cursor-pointer group">
        {pet.imageUrl && (
          <img
            src={pet.imageUrl}
            alt={pet.name}
            className="w-8 h-8 rounded object-cover shrink-0 border border-border/40 grayscale-[30%]"
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-mono font-semibold text-foreground truncate group-hover:text-destructive transition-colors">
              {pet.name}
            </span>
            <span className="text-[10px] font-mono text-destructive font-bold shrink-0">{danger}%</span>
          </div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <StatDot value={pet.health} />
            <StatDot value={pet.energy} />
            <StatDot value={pet.rarity} />
            <span className="text-[10px] text-muted-foreground ml-auto">{timeLeft}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export function SidebarEndangered({ pets, excludePetId }: SidebarEndangeredProps) {
  const { t } = useLocale();

  const endangered = pets
    .filter(p => p.auction.status === "active" && p.pet.id !== excludePetId)
    .sort((a, b) => {
      const avgA = (a.pet.health + a.pet.energy + a.pet.rarity) / 3;
      const avgB = (b.pet.health + b.pet.energy + b.pet.rarity) / 3;
      return avgA - avgB;
    })
    .slice(0, 5);

  return (
    <SidebarPanel title={t.sidebar.mostEndangered} icon={<Flame className="w-3.5 h-3.5" />}>
      {endangered.length === 0 ? (
        <p className="text-center text-xs text-muted-foreground font-mono py-4 opacity-50">
          {t.sidebar.noneInDanger}
        </p>
      ) : (
        <div className="space-y-1.5">
          {endangered.map(item => (
            <EndangeredRow key={item.pet.id} data={item} />
          ))}
        </div>
      )}
    </SidebarPanel>
  );
}
