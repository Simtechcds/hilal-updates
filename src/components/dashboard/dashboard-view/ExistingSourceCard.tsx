import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface ExistingSourceCardProps {
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  label: string;
  subtitle: string;
  typeBadge: string;
  typeBadgeClass: string;
  newCount: number;
  existingCount: number;
  total: number;
  context: string;
  lastScanLabel?: string | null;
  onTabChange: (tab: string) => void;
}

export function ExistingSourceCard({
  icon: Icon,
  iconBg,
  iconColor,
  label,
  subtitle,
  typeBadge,
  typeBadgeClass,
  newCount,
  existingCount,
  total,
  context,
  lastScanLabel,
  onTabChange,
}: ExistingSourceCardProps) {
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => onTabChange("sources-existing")}
            className={cn("glass-card text-left w-full transition-all hover:-translate-y-0.5 hover:shadow-lg", GLASS_BORDER)}
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2.5">
                <div className={cn("rounded-xl p-2", iconBg)}>
                  <Icon className={cn("h-4 w-4", iconColor)} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{label}</p>
                  <p className="text-[11px] text-muted-foreground truncate max-w-[140px]">{subtitle}</p>
                </div>
              </div>
              <span className="text-2xl font-bold text-foreground tabular-nums shrink-0">{total}</span>
            </div>

            <div className="flex flex-wrap gap-1.5 mb-3">
              <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2 py-0.5 text-[10px] font-semibold text-green-800">Active</span>
              <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", typeBadgeClass)}>{typeBadge}</span>
              <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2 py-0.5 text-[10px] font-semibold text-green-800">Scan ready</span>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-2">
              <div>
                <p className="text-base font-bold text-blue-600 tabular-nums">{newCount}</p>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">New</p>
              </div>
              <div>
                <p className="text-base font-bold text-orange-500 tabular-nums">{existingCount}</p>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Existing</p>
              </div>
              <div>
                <p className="text-base font-bold text-foreground tabular-nums">{total}</p>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Total</p>
              </div>
            </div>

            <p className="text-[10px] text-muted-foreground truncate">
              {lastScanLabel ? `${lastScanLabel} · ` : ""}{context}
            </p>
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          Click to view {label} existing sources
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
