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
  scanStatusStyles,
} from "./constants";
import type { ExistingSourceCardProps } from "./types";
import { formatResultCountLabel } from "./utils";

export const ExistingSourceCard = ({
  id,
  name,
  detail,
  icon,
  enabled,
  resultCount,
  resultMessage,
  statusLabel,
  metaLabel,
  existingAudioLastScanLabel,
  onScrollToExistingBlock,
}: ExistingSourceCardProps) => {
  const Icon = iconMap[icon];
  const hasPreview = resultCount > 0;
  const cardCount = resultCount;

  return (
    <div
      className={cn(
        "flex flex-col rounded-2xl bg-secondary/30 p-4 transition-colors",
        GLASS_BORDER,
        "cursor-pointer hover:border-primary/40 hover:bg-secondary/50",
      )}
      onClick={() => onScrollToExistingBlock(id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onScrollToExistingBlock(id);
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className={cn("rounded-full p-3", enabled ? "bg-primary/15" : "bg-slate-400/15")}>
            <Icon className={cn("h-4.5 w-4.5", enabled ? "text-primary" : "text-slate-500")} />
          </div>
          <div className="min-w-0 flex-1">
            <p className={cardTitleClass}>{name}</p>
            <p className={cardSubtitleClass}>{detail}</p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className={cardCountValueClass}>{cardCount}</p>
          <p className={cardCountLabelClass}>items</p>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className={cn(cardNeutralBadgeClass, enabled && "border-green-700/30 bg-green-700/10 text-green-800")}>
          <CheckCircle className="mr-1.5 h-3.5 w-3.5" />
          {enabled ? "Active" : "Off"}
        </span>
        <span className={cardNeutralBadgeClass}>{metaLabel}</span>
      </div>

      <div className="mt-auto space-y-3 pt-1">
        <div className="flex flex-wrap items-start gap-2">
          <span
            className={cn(
              cardMetaBadgeClass,
              enabled
                ? hasPreview
                  ? scanStatusStyles.success
                  : "border-slate-400/40 bg-slate-100/80 text-slate-700"
                : "border-slate-400/40 bg-slate-100/80 text-slate-700",
            )}
          >
            {enabled ? statusLabel : "Source off"}
          </span>
          <span className={cn(cardMetaBadgeClass, "border-violet-500/30 bg-violet-500/10 uppercase tracking-wide text-violet-600")}>
            {id === "csv" ? "CSV" : "RSS"}
          </span>
          {hasPreview && <span className={cn(cardMetaBadgeClass, "border-green-700/25 bg-green-700/10 text-green-800")}>Preview loaded</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span className="h-2 w-2 rounded-full bg-primary/80" />
          <span>{formatResultCountLabel(resultCount)}</span>
          {existingAudioLastScanLabel && <span>{existingAudioLastScanLabel}</span>}
        </div>
        <p className={cardSubtextClass}>{resultMessage}</p>
      </div>

      <div className="mt-auto pt-2">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onScrollToExistingBlock(id);
          }}
          className={cardActionButtonClass}
        >
          View {id === "csv" ? "CSV source" : "RSS feeds"}
        </button>
      </div>
    </div>
  );
};
