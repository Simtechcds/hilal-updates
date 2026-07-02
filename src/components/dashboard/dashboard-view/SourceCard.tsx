import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { SourceScanSummary } from "@/lib/audio-sources/index";
import { countFilteredItemStates, getSourceDisplayContext } from "@/lib/source-display-filters";
import type { SourceDisplayFilterPrefs } from "@/lib/source-display-filters";

interface SourceCardConfig {
  provider: string;
  label: string;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  tab: string;
  getUrl: (r: SourceScanSummary) => string;
}

interface SourceCardProps {
  config: SourceCardConfig;
  result?: SourceScanSummary;
  filterPrefs: SourceDisplayFilterPrefs;
  lastScanLabel?: string | null;
  onTabChange: (tab: string) => void;
}

export function SourceCard({ config, result, filterPrefs, lastScanLabel, onTabChange }: SourceCardProps) {
  const Icon = config.icon;
  const { total, existingCount, newCount } = countFilteredItemStates(result);
  const isLive = result?.transport === "live";
  const isReady = result?.status === "success";
  const isError = result?.status === "error";
  const isSnapshot = result?.transport === "snapshot";
  const context = result
    ? getSourceDisplayContext(config.provider, filterPrefs, result)
    : "Run a scan to load data";

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => onTabChange(config.tab)}
            className={cn(
              "glass-card text-left w-full transition-all hover:-translate-y-0.5 hover:shadow-lg",
              GLASS_BORDER,
            )}
          >
            {/* Header row */}
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2.5">
                <div className={cn("rounded-xl p-2", config.iconBg)}>
                  <Icon className={cn("h-4 w-4", config.iconColor)} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{config.label}</p>
                  <p className="text-[11px] text-muted-foreground truncate max-w-[140px]">
                    {result ? config.getUrl(result) : "—"}
                  </p>
                </div>
              </div>
              <span className="text-2xl font-bold text-foreground tabular-nums shrink-0">{total}</span>
            </div>

            {/* Status badges */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2 py-0.5 text-[10px] font-semibold text-green-800">
                Active
              </span>
              {isLive && (
                <span className="rounded-full border border-blue-700/30 bg-blue-700/10 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                  LIVE
                </span>
              )}
              {isSnapshot && (
                <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
                  Snapshot
                </span>
              )}
              {isReady && (
                <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2 py-0.5 text-[10px] font-semibold text-green-800">
                  Scan ready
                </span>
              )}
              {isError && (
                <span className="rounded-full border border-red-600/30 bg-red-600/10 px-2 py-0.5 text-[10px] font-semibold text-red-700 flex items-center gap-1">
                  <AlertCircle className="h-2.5 w-2.5" />
                  Scan error
                </span>
              )}
              {!isReady && !isError && !result && (
                <span className="rounded-full border border-slate-300/60 bg-slate-100/70 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                  Not scanned
                </span>
              )}
              {result?.status === "empty" && (
                <span className="rounded-full border border-amber-600/30 bg-amber-600/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                  No new audio
                </span>
              )}
            </div>

            {/* NEW / EXISTING / TOTAL counts */}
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

            {/* Footer */}
            <p className="text-[10px] text-muted-foreground truncate">
              {lastScanLabel ? `${lastScanLabel} · ` : ""}{context}
            </p>
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          Click to view {config.label} sources
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
