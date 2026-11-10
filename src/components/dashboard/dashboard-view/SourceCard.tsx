import { AlertCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { SourceScanSummary } from "@/lib/audio-sources/index";
import { countFilteredItemStates, getSourceDisplayContext } from "@/lib/source-display-filters";
import type { SourceDisplayFilterPrefs } from "@/lib/source-display-filters";
import { SourceCardFrame, SourceStatusBadge, sourceBadgeTone, type SourceCardTone } from "./SourceCardFrame";

interface SourceCardConfig {
  provider: string;
  label: string;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  tone: SourceCardTone;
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
            tone={config.tone}
            alert={isError}
            onClick={() => onTabChange(config.tab)}
            badges={
              <>
                <SourceStatusBadge tone={sourceBadgeTone.active}>Active</SourceStatusBadge>
                {isLive && <SourceStatusBadge tone={sourceBadgeTone.live}>Live</SourceStatusBadge>}
                {isSnapshot && <SourceStatusBadge tone={sourceBadgeTone.snapshot}>Snapshot</SourceStatusBadge>}
                {isReady && <SourceStatusBadge tone={sourceBadgeTone.active}>Scan ready</SourceStatusBadge>}
                {isError && (
                  <SourceStatusBadge tone={sourceBadgeTone.error}>
                    <AlertCircle className="h-2.5 w-2.5" />
                    Scan error
                  </SourceStatusBadge>
                )}
                {!isReady && !isError && !result && (
                  <SourceStatusBadge tone={sourceBadgeTone.idle}>Not scanned</SourceStatusBadge>
                )}
                {result?.status === "empty" && (
                  <SourceStatusBadge tone={sourceBadgeTone.empty}>No new audio</SourceStatusBadge>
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
