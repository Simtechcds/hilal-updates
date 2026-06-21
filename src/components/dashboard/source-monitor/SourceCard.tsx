import { CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import {
  cardActionButtonClass,
  cardCountLabelClass,
  cardCountValueClass,
  cardMetaBadgeClass,
  cardNeutralBadgeClass,
  cardSubtextClass,
  cardSubtitleClass,
  cardTitleClass,
  iconMap,
  scanStatusLabels,
  scanStatusStyles,
  transportStyles,
} from "./constants";
import type { SourceCardProps } from "./types";
import { formatResultCountLabel, formatScanTimestamp, formatSourceDetail, getSourceActionLabel } from "./utils";

export const SourceCard = ({
  source,
  scanResult,
  onScrollToSourceResults,
  onOpenSourceLink,
}: SourceCardProps) => {
  const Icon = iconMap[source.icon];
  const isLive = source.type === "live";
  const isMegaDrive = source.provider === "mega-drive";
  const isJumpableSource = Boolean(source.provider);
  const newFileCount = scanResult?.items.length ?? source.newFiles ?? 0;
  const cardCount = scanResult?.items.length ?? source.newFiles ?? 0;

  const renderCardAction = () => {
    if (isMegaDrive && source.scanUrl) {
      return (
        <div className="mt-auto pt-2">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpenSourceLink(source.scanUrl);
            }}
            className={cardActionButtonClass}
          >
            View shared folder
          </button>
        </div>
      );
    }

    if (!isLive && newFileCount > 0) {
      return (
        <div className="mt-auto pt-2">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onScrollToSourceResults(source.provider);
            }}
            className={cardActionButtonClass}
          >
            {getSourceActionLabel(newFileCount)}
          </button>
        </div>
      );
    }

    return null;
  };

  return (
    <div
      className={cn(
        "flex flex-col p-4 rounded-2xl bg-secondary/30 hover:bg-secondary/50 transition-colors",
        GLASS_BORDER,
        isJumpableSource && "cursor-pointer hover:border-primary/40",
      )}
      onClick={() => onScrollToSourceResults(source.provider)}
      onKeyDown={(event) => {
        if (!isJumpableSource) {
          return;
        }

        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onScrollToSourceResults(source.provider);
        }
      }}
      role={isJumpableSource ? "button" : undefined}
      tabIndex={isJumpableSource ? 0 : undefined}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className={cn(
            "rounded-full p-3",
            isLive ? "bg-blue-700/15" : "bg-primary/15"
          )}>
            <Icon className={cn(
              "h-4.5 w-4.5",
              isLive ? "text-blue-800" : "text-primary"
            )} />
          </div>
          <div className="min-w-0 flex-1">
            <p className={cardTitleClass}>{source.name}</p>
            <p className={cardSubtitleClass}>{formatSourceDetail(source)}</p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className={cardCountValueClass}>{cardCount}</p>
          <p className={cardCountLabelClass}>items</p>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-full border border-green-700/30 bg-green-700/10 px-3 py-1.5 text-xs font-semibold leading-none text-green-800">
          <CheckCircle className="mr-1.5 h-3.5 w-3.5" />
          Active
        </span>
        {isLive ? (
          <span className="inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold leading-none text-blue-800">
            <span className="mr-1.5 h-2 w-2 rounded-full bg-blue-700 animate-pulse" />
            Monitoring
          </span>
        ) : source.lastSync && (
          <span className={cardNeutralBadgeClass}>{source.lastSync}</span>
        )}
      </div>

      {scanResult && (
        <div className="mt-auto space-y-3 pt-1">
          <div className="flex flex-wrap items-start gap-2">
            <span className={cn(cardMetaBadgeClass, scanStatusStyles[scanResult.status])}>
              {scanStatusLabels[scanResult.status]}
            </span>
            <span className={cn(cardMetaBadgeClass, "uppercase tracking-wide", transportStyles[scanResult.transport])}>
              {scanResult.transport}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-primary/80" />
            <span>{formatResultCountLabel(scanResult.items.length)}</span>
            <span>{formatScanTimestamp(scanResult.scannedAt)}</span>
          </div>
          <p className={cardSubtextClass}>{scanResult.message}</p>
        </div>
      )}

      {renderCardAction()}
    </div>
  );
};
