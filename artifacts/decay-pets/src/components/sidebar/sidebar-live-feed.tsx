import { motion, AnimatePresence } from "framer-motion";
import { Gavel } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Link } from "wouter";
import { SidebarPanel } from "./sidebar-panel";
import { useLiveFeed } from "@/hooks/use-live-feed";
import { formatCurrency } from "@/lib/utils";
import type { RecentBidEntry } from "@/hooks/use-stats";
import { useLocale } from "@/context/locale-context";

interface SidebarLiveFeedProps {
  initialBids?: RecentBidEntry[];
}

export function SidebarLiveFeed({ initialBids = [] }: SidebarLiveFeedProps) {
  const { t } = useLocale();

  const seedEntries = initialBids.map(b => ({
    id: `seed-${b.id}`,
    bidder: b.bidder,
    amount: b.amount,
    petName: b.petName,
    petId: b.petId,
    petImageUrl: b.petImageUrl,
    timestamp: new Date(b.createdAt),
  }));

  const feed = useLiveFeed(seedEntries);

  return (
    <SidebarPanel title={t.sidebar.liveActivity} icon={<Gavel className="w-3.5 h-3.5" />} badge={feed.length > 0 ? t.sidebar.live : undefined}>
      {feed.length === 0 ? (
        <p className="text-center text-xs text-muted-foreground font-mono py-4 opacity-50">
          {t.sidebar.awaitingFirst}
        </p>
      ) : (
        <div className="space-y-1.5 max-h-64 overflow-y-auto custom-scrollbar pr-1">
          <AnimatePresence initial={false}>
            {feed.map((entry) => (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -12, height: 0 }}
                animate={{ opacity: 1, x: 0, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25 }}
              >
                <Link href={`/pets/${entry.petId}`}>
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-background/50 hover:bg-background/80 border border-border/40 hover:border-primary/30 transition-all cursor-pointer group">
                    {entry.petImageUrl && (
                      <img
                        src={entry.petImageUrl}
                        alt={entry.petName}
                        className="w-7 h-7 rounded object-cover shrink-0 border border-border/40"
                      />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-mono text-foreground font-semibold truncate group-hover:text-primary transition-colors">
                          {entry.petName}
                        </span>
                        <span className="text-[11px] font-mono text-primary font-bold shrink-0">
                          {formatCurrency(entry.amount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] text-muted-foreground truncate">{entry.bidder}</span>
                        <span className="text-[10px] text-muted-foreground/60 shrink-0">
                          {formatDistanceToNow(entry.timestamp, { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </SidebarPanel>
  );
}
