import { cn } from "@/lib/utils";

interface StatBarProps {
  label: string;
  value: number; // 0 to 100
  icon?: React.ReactNode;
  compact?: boolean;
}

// Pure CSS transition — removes Framer Motion JS overhead from every tick.
export function StatBar({ label, value, icon, compact = false }: StatBarProps) {
  const clamped = Math.max(0, Math.min(100, value));

  let barColor = "bg-primary shadow-[0_0_8px_rgba(34,197,94,0.4)]";
  let textColor = "text-primary";

  if (clamped < 30) {
    barColor = "bg-destructive shadow-[0_0_12px_rgba(220,38,38,0.7)] animate-pulse-fast";
    textColor = "text-destructive animate-pulse-fast font-bold";
  } else if (clamped < 60) {
    barColor = "bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.4)]";
    textColor = "text-yellow-500";
  }

  return (
    <div className={cn("flex flex-col w-full", compact ? "gap-1" : "gap-1.5")}>
      <div className={cn(
        "flex justify-between items-end uppercase tracking-wider",
        compact ? "text-[10px]" : "text-xs"
      )}>
        <span className="flex items-center gap-1 text-muted-foreground font-semibold">
          {icon}
          {!compact && label}
        </span>
        <span className={cn("font-mono", textColor)}>{clamped.toFixed(0)}%</span>
      </div>

      <div className={cn(
        "w-full bg-background border border-border/50 rounded-full overflow-hidden relative shadow-inner",
        compact ? "h-1.5" : "h-2"
      )}>
        {/* GPU-composited CSS transition — no JS animation overhead */}
        <div
          className={cn("h-full rounded-full transition-[width] duration-500 ease-out will-change-[width]", barColor)}
          style={{ width: `${clamped}%` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
      </div>
    </div>
  );
}
