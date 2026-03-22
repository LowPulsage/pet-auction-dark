import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface SidebarPanelProps {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  badge?: string | number;
}

export function SidebarPanel({ title, icon, children, className, badge }: SidebarPanelProps) {
  return (
    <div className={cn(
      "bg-card/80 border border-border rounded-xl backdrop-blur-sm overflow-hidden",
      className
    )}>
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/60 bg-background/30">
        <div className="flex items-center gap-2">
          {icon && <span className="text-primary">{icon}</span>}
          <h3 className="text-xs font-mono uppercase tracking-widest text-muted-foreground font-semibold">
            {title}
          </h3>
        </div>
        {badge !== undefined && (
          <span className="text-[10px] font-mono bg-primary/15 text-primary border border-primary/30 px-1.5 py-0.5 rounded">
            {badge}
          </span>
        )}
      </div>
      <div className="p-3">
        {children}
      </div>
    </div>
  );
}
