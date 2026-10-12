import { AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { SourceScanSummary } from "@/lib/audio-sources/index";
import { countFilteredItemStates, getSourceDisplayContext } from "@/lib/source-display-filters";
import type { SourceDisplayFilterPrefs } from "@/lib/source-display-filters";
import { SourceCardFrame, sourceStatusBadgeClass } from "./SourceCardFrame";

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
  const { total, existingCount, newCount } = countFilteredItemStates(result);
  const isLive = result?.transport === "live";
  const isReady = result?.status === "success";
  const isError = result?.status === "error";
  const isSnapshot = result?.transport === "snapshot";
  const context = result
    ? getSourceDisplayContext(config.provider, filterPrefs, result)
    : "Run a scan to load data";
  const footer = [lastScanLabel, context].filter(Boolean).join(" · ");

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <SourceCardFrame
            icon={config.icon}
            iconBg={config.iconBg}
            iconColor={config.iconColor}
            label={config.label}
            subtitle={result ? config.getUrl(result) : ""}
            total={total}
            newCount={newCount}
            existingCount={existingCount}
            footer={footer}
            onClick={() => onTabChange(config.tab)}
            badges={
              <>
                <span className={cn(sourceStatusBadgeClass, "border-green-700/25 bg-green-700/10 text-green-800")}>
                  Active
                </span>
                {isLive && (
                  <span className={cn(sourceStatusBadgeClass, "border-blue-700/25 bg-blue-700/10 text-blue-800")}>
                    Live
                  </span>
                )}
                {isSnapshot && (
                  <span className={cn(sourceStatusBadgeClass, "border-violet-500/25 bg-violet-500/10 text-violet-700")}>
                    Snapshot
                  </span>
                )}
                {isReady && (
                  <span className={cn(sourceStatusBadgeClass, "border-green-700/25 bg-green-700/10 text-green-800")}>
                    Scan ready
                  </span>
                )}
                {isError && (
                  <span className={cn(sourceStatusBadgeClass, "border-red-600/25 bg-red-600/10 text-red-700")}>
                    <AlertCircle className="h-2.5 w-2.5" />
                    Scan error
                  </span>
                )}
                {!isReady && !isError && !result && (
                  <span className={cn(sourceStatusBadgeClass, "border-slate-300/70 bg-slate-100/80 text-slate-500")}>
                    Not scanned
                  </span>
                )}
                {result?.status === "empty" && (
                  <span className={cn(sourceStatusBadgeClass, "border-amber-600/25 bg-amber-600/10 text-amber-800")}>
                    No new audio
                  </span>
                )}
              </>
            }
          />
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          Click to view {config.label} sources
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
