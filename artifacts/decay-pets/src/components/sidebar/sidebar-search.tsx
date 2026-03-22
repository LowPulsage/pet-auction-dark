import { useRef, useEffect } from "react";
import { Link } from "wouter";
import { Search, X, Clock, Skull } from "lucide-react";
import { SidebarPanel } from "./sidebar-panel";
import type { PetWithAuction } from "@workspace/api-client-react";
import { useCountdown } from "@/hooks/use-countdown";
import { formatCurrency, cn } from "@/lib/utils";
import { useLocale } from "@/context/locale-context";

function ResultRow({ item }: { item: PetWithAuction }) {
  const { timeLeft, isEnded } = useCountdown(item.auction.endsAt);
  const price = item.auction.currentBid ?? item.auction.startingPrice;

  return (
    <Link href={`/pets/${item.pet.id}`}>
      <div className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-muted/30 transition-colors cursor-pointer group">
        {item.pet.imageUrl ? (
          <img
            src={item.pet.imageUrl}
            alt={item.pet.name}
            className="w-9 h-9 rounded-lg object-cover shrink-0 border border-border/40"
          />
        ) : (
          <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
            <Skull className="w-4 h-4 text-muted-foreground/40" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-xs font-display font-bold truncate group-hover:text-primary transition-colors">
            {item.pet.name}
          </p>
          <p className="text-[10px] text-muted-foreground font-mono truncate">
            {item.pet.species}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[11px] font-mono font-bold text-primary">{formatCurrency(price)}</p>
          <p className={cn(
            "text-[9px] font-mono flex items-center gap-0.5 justify-end",
            isEnded ? "text-destructive" : "text-muted-foreground"
          )}>
            <Clock className="w-2.5 h-2.5" />
            {timeLeft}
          </p>
        </div>
      </div>
    </Link>
  );
}

interface SidebarSearchProps {
  pets: PetWithAuction[];
  query: string;
  onQueryChange: (q: string) => void;
}

export function SidebarSearch({ pets, query, onQueryChange }: SidebarSearchProps) {
  const { t } = useLocale();
  const inputRef = useRef<HTMLInputElement>(null);

  const activePets = pets.filter(
    p => p.auction.status === "active" || p.auction.status === "recovering" || p.auction.status === "preparing"
  );

  const results = query.trim().length > 0
    ? activePets.filter(p =>
        p.pet.name.toLowerCase().includes(query.toLowerCase()) ||
        p.pet.species.toLowerCase().includes(query.toLowerCase())
      ).slice(0, 6)
    : [];

  return (
    <SidebarPanel
      title={t.auctions.searchLabel}
      icon={<Search className="w-3.5 h-3.5" />}
      badge={query && results.length > 0 ? results.length : undefined}
    >
      <div className="space-y-2">
        {/* Input */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={e => onQueryChange(e.target.value)}
            placeholder={t.auctions.searchPlaceholder}
            className="w-full pl-8 pr-7 py-2 text-xs font-mono bg-background/60 border border-border/60 rounded-lg focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all placeholder:text-muted-foreground/50"
          />
          {query && (
            <button
              onClick={() => { onQueryChange(""); inputRef.current?.focus(); }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Results */}
        {query.trim().length > 0 && (
          <div className="space-y-0.5">
            {results.length > 0 ? (
              results.map(item => (
                <ResultRow key={item.pet.id} item={item} />
              ))
            ) : (
              <p className="text-[11px] font-mono text-muted-foreground text-center py-3">
                {t.auctions.searchNoResults}
              </p>
            )}
          </div>
        )}
      </div>
    </SidebarPanel>
  );
}
