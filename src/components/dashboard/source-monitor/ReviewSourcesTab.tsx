import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { CheckCircle, Cloud, ExternalLink, Eye, Globe, Loader2, Radio, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import {
  blueMetadataBadgeClass,
  mutedMetadataBadgeClass,
  neutralSlateButtonClass,
  scanStatusStyles,
  statusBannerStyles,
} from "./constants";
import type { SourceScanSummary } from "@/lib/audio-sources/index";
import type { SourceMonitorViewModel } from "./use-source-monitor";
import { formatDateBadge } from "./utils";

type ReviewSourcesTabProps = {
  vm: SourceMonitorViewModel;
};

const getProviderIcon = (provider: string) => {
  if (provider === "mega-drive") return <Cloud className="h-5 w-5 text-blue-800" />;
  if (provider === "mixlr") return <Radio className="h-5 w-5 text-orange-700" />;
  return <Globe className="h-5 w-5 text-green-800" />;
};

const getProviderIconClass = (provider: string) => {
  if (provider === "mega-drive") return "bg-blue-700/15";
  if (provider === "mixlr") return "bg-orange-600/15";
  return "bg-green-700/15";
};

function ReviewProviderRows({
  result,
  selectedQueueIdSet,
  getReviewDateReference,
  toggleQueueSelection,
  openSourcePreview,
}: {
  result: SourceScanSummary;
  selectedQueueIdSet: Set<string>;
  getReviewDateReference: SourceMonitorViewModel["getReviewDateReference"];
  toggleQueueSelection: SourceMonitorViewModel["toggleQueueSelection"];
  openSourcePreview: SourceMonitorViewModel["openSourcePreview"];
}) {
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: result.items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 96,
    overscan: 5,
  });

  return (
    <div ref={parentRef} className="mt-4 max-h-[65vh] overflow-y-auto pr-2">
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: "100%",
          position: "relative",
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const item = result.items[virtualRow.index];
          const queueId = `${result.provider}:${item.id}`;
          const isSelected = selectedQueueIdSet.has(queueId);
          const csvReferenceState = getReviewDateReference(item);

          return (
            <div
              key={virtualRow.key}
              data-index={virtualRow.index}
              ref={virtualizer.measureElement}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                transform: `translateY(${virtualRow.start}px)`,
                paddingBottom: 8,
              }}
            >
              <div
                className={cn(
                  "rounded-2xl border px-3 py-3 transition-colors sm:px-4",
                  isSelected ? "border-green-700/25 bg-green-700/10" : "border-transparent bg-card",
                )}
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={(checked) => toggleQueueSelection(queueId, checked === true)}
                        className="mt-0.5 border-slate-400 data-[state=checked]:bg-green-700 data-[state=checked]:border-green-700"
                      />
                      <p className="min-w-0 flex-1 text-sm font-medium leading-snug text-foreground">{item.title}</p>
                      <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2 py-0.5 text-[11px] font-medium text-green-800">
                        New
                      </span>
                      {csvReferenceState === "before-csv-ref" && (
                        <span className="rounded-full border border-amber-600/30 bg-amber-600/10 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                          Before CSV ref
                        </span>
                      )}
                      {csvReferenceState === "after-csv-ref" && (
                        <span className="rounded-full border border-blue-600/30 bg-blue-600/10 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                          After CSV ref
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {item.recordedAt && <span className={mutedMetadataBadgeClass}>{formatDateBadge(item.recordedAt)}</span>}
                      {item.duration && <span>{item.duration}</span>}
                      {item.size && <span className={blueMetadataBadgeClass}>{item.size}</span>}
                    </div>
                  </div>
                  {item.audioUrl && (
                    <div className="flex flex-wrap items-center gap-2 lg:self-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className={cn("rounded-lg gap-1.5", neutralSlateButtonClass)}
                        onClick={() => openSourcePreview(result, item)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Preview
                      </Button>
                      <a
                        href={item.audioUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex w-fit items-center gap-1.5 text-sm text-primary hover:underline"
                      >
                        Open audio
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export const ReviewSourcesTab = ({ vm }: ReviewSourcesTabProps) => {
  const {
    lastScanLabel,
    runScan,
    isScanning,
    scanNotice,
    scanError,
    reviewScanResults,
    existingCsvLatestDate,
    getReviewDateReference,
    reviewTotalItems,
    selectedQueueIds,
    selectedQueueIdSet,
    hasSelectedQueueItems,
    reviewQueueableItems,
    toggleQueueSelection,
    selectAllReviewItems,
    clearSelectedNewItems,
    sendSelectedToReview,
    openSourcePreview,
    openSourceLink,
  } = vm;

  return (
    <TabsContent value="review" className="space-y-4">
      <div className="glass-card">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Review ready</h2>
            <p className="text-sm text-muted-foreground">
              Masjid Site, MEGA, and Mixlr items that are not already in existing podcast or CSV sources.
            </p>
            {existingCsvLatestDate && (
              <p className="mt-1 text-xs font-medium text-slate-600">
                CSV latest-date reference: {formatDateBadge(existingCsvLatestDate)}. Older unmatched items are flagged, not hidden.
              </p>
            )}
          </div>
          <div className="flex items-center gap-3">
            {lastScanLabel && (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle className="h-3.5 w-3.5 text-green-700" />
                Scanned {lastScanLabel}
              </span>
            )}
            <Button
              onClick={() => void runScan()}
              disabled={isScanning}
              size="sm"
              className="h-9 rounded-xl bg-primary px-4 text-primary-foreground gap-1.5 hover:bg-primary/90"
            >
              {isScanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              {isScanning ? "Scanning..." : "Scan now"}
            </Button>
          </div>
        </div>

        {isScanning && (
          <div
            className={cn(
              "mb-4 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm",
              statusBannerStyles.active,
            )}
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{scanNotice ?? "Scanning audio sources..."}</span>
          </div>
        )}

        {!isScanning && scanNotice && (
          <div
            className={cn(
              "mb-4 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm",
              statusBannerStyles.complete,
            )}
          >
            <CheckCircle className="h-4 w-4" />
            <span>{scanNotice}</span>
          </div>
        )}

        {scanError && (
          <div className={cn("mb-4 rounded-2xl border px-4 py-3 text-sm", scanStatusStyles.error)}>
            {scanError}
          </div>
        )}

        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-green-700/20 bg-green-700/10 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-green-900">
              {reviewTotalItems} ready item{reviewTotalItems === 1 ? "" : "s"}
            </p>
            <p className="text-xs text-green-800/75">
              Exact RSS/CSV matches are filtered out. Use New sources to rerun matched items.
            </p>
          </div>
          <button
            type="button"
            onClick={selectedQueueIds.length > 0 ? clearSelectedNewItems : selectAllReviewItems}
            disabled={reviewQueueableItems.length === 0}
            className="text-xs font-semibold text-green-800 hover:text-green-900 disabled:text-green-800/35"
          >
            {selectedQueueIds.length > 0 ? "Clear selection" : "Select all"}
          </button>
        </div>

        {reviewScanResults.length > 0 ? (
          <div className="space-y-4">
            {reviewScanResults.map((result) => (
              <div
                key={result.provider}
                id={`source-results-review-${result.provider}`}
                className={cn("rounded-2xl bg-secondary/20 p-4", GLASS_BORDER)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={cn("rounded-xl p-2.5", getProviderIconClass(result.provider))}>
                      {getProviderIcon(result.provider)}
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-foreground">{result.sourceName}</h3>
                      <p className="text-xs text-muted-foreground">Ready for processing</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-3xl font-bold text-primary tabular-nums">{result.items.length}</p>
                    <p className="text-[11px] text-muted-foreground">items</p>
                  </div>
                </div>

                <ReviewProviderRows
                  result={result}
                  selectedQueueIdSet={selectedQueueIdSet}
                  getReviewDateReference={getReviewDateReference}
                  toggleQueueSelection={toggleQueueSelection}
                  openSourcePreview={openSourcePreview}
                />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-border/50 bg-white/75 px-4 py-6 text-center text-sm text-muted-foreground">
            No review-ready Masjid Site, MEGA, or Mixlr items yet. Run a scan after existing sources are checked.
          </div>
        )}

        {reviewTotalItems > 0 && (
          <div className={cn(
            "mt-4 rounded-2xl border-2 border-emerald-800 bg-card p-4 shadow-lg",
            hasSelectedQueueItems && "sticky bottom-4 z-10",
          )}>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">
                {selectedQueueIds.length} of {reviewTotalItems} selected for processing
              </span>
              <Button
                className={cn(
                  "rounded-xl h-10 px-5 text-sm font-semibold gap-2",
                  hasSelectedQueueItems
                    ? "bg-primary hover:bg-primary/90 text-primary-foreground shadow-md"
                    : "border border-emerald-700/35 bg-emerald-700/10 text-emerald-900 cursor-not-allowed",
                )}
                onClick={() => sendSelectedToReview(selectedQueueIds)}
                disabled={!hasSelectedQueueItems}
              >
                {hasSelectedQueueItems ? "Send to process →" : "Select Audio"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </TabsContent>
  );
};
