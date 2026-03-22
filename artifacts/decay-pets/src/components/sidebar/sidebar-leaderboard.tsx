import { Trophy } from "lucide-react";
import { SidebarPanel } from "./sidebar-panel";
import { formatCurrency, cn } from "@/lib/utils";
import type { LeaderboardEntry } from "@/hooks/use-stats";
import { useLocale } from "@/context/locale-context";

const RANK_COLORS = [
  "text-yellow-400",
  "text-slate-300",
  "text-amber-600",
];
const RANK_LABELS = ["1st", "2nd", "3rd"];

interface SidebarLeaderboardProps {
  entries: LeaderboardEntry[];
}

export function SidebarLeaderboard({ entries }: SidebarLeaderboardProps) {
  const { t } = useLocale();

  return (
    <SidebarPanel title={t.sidebar.topBidders} icon={<Trophy className="w-3.5 h-3.5" />}>
      {entries.length === 0 ? (
        <p className="text-center text-xs text-muted-foreground font-mono py-4 opacity-50">
          {t.sidebar.noBids}
        </p>
      ) : (
        <div className="space-y-1.5">
          {entries.map((entry, i) => (
            <div
              key={entry.bidder}
              className={cn(
                "flex items-center gap-2 p-2 rounded-lg border transition-all",
                i === 0
                  ? "bg-yellow-400/5 border-yellow-400/20"
                  : "bg-background/50 border-border/40"
              )}
            >
              <span className={cn(
                "text-[10px] font-mono font-bold w-6 shrink-0 text-center",
                RANK_COLORS[i] ?? "text-muted-foreground"
              )}>
                {RANK_LABELS[i] ?? `${i + 1}th`}
              </span>
              <div className="flex-1 min-w-0">
                <p className={cn(
                  "text-[11px] font-mono font-semibold truncate",
                  i === 0 ? "text-yellow-400" : "text-foreground"
                )}>
                  {entry.bidder}
                </p>
                <p className="text-[10px] text-muted-foreground">
                  {entry.totalBids} bid{Number(entry.totalBids) !== 1 ? "s" : ""}
                </p>
              </div>
              <span className={cn(
                "text-[11px] font-mono font-bold shrink-0",
                i === 0 ? "text-yellow-400" : "text-muted-foreground"
              )}>
                {formatCurrency(parseFloat(entry.totalAmount ?? "0"))}
              </span>
            </div>
          ))}
        </div>
      )}
    </SidebarPanel>
  );
}
