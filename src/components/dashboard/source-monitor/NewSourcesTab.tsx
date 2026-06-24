import { CheckCircle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  scanStatusStyles,
  sourceFilterTabs,
  statusBannerStyles,
} from "./constants";
import { FilterTabs } from "./FilterTabs";
import { SourceCard } from "./SourceCard";
import type { SourceMonitorViewModel } from "./use-source-monitor";
import { NewSourceResultSection } from "./NewSourceResultSection";

type NewSourcesTabProps = {
  vm: SourceMonitorViewModel;
};

export const NewSourcesTab = ({ vm }: NewSourcesTabProps) => {
  const {
    lastScanLabel,
    runScan,
    isScanning,
    scanNotice,
    scanError,
    newSourceFilter,
    setNewSourceFilter,
    displayScanResults,
    matchedScanResults,
    visibleNewSources,
    scanResultsByProvider,
    totalScanItems,
    selectedQueueIds,
    hasSelectedQueueItems,
    queueableItems,
    selectAllNewItems,
    clearSelectedNewItems,
    sendSelectedToReview,
    scrollToSourceResults,
    openSourceLink,
  } = vm;

  return (
    <TabsContent value="new" className="space-y-4">
        <div className="glass-card">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">New sources</h2>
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
                className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 h-9 px-4"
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

          <div className="space-y-3">
            {/*
             * SOURCE vs PUBLISH cloud drive note:
             * - "MEGA" here = source scanning (where audio files are fetched FROM)
             * - "Dropbox" in publish/settings = upload destination (where audio is PUBLISHED TO)
             * These are two different services for two different purposes.
             */}

            <FilterTabs
              tabs={sourceFilterTabs}
              activeTab={newSourceFilter}
              onChange={setNewSourceFilter}
              getCount={(tabId) =>
                tabId === "all" ? 0 : (displayScanResults.find((result) => result.provider === tabId)?.items.length ?? 0)
              }
            />

            {/* Source tiles */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {visibleNewSources.map((source) => (
                <SourceCard key={source.name} source={source} scanResult={scanResultsByProvider.get(source.provider)} onScrollToSourceResults={scrollToSourceResults} onOpenSourceLink={openSourceLink} />
              ))}
            </div>

            {scanError && (
              <div className={cn("rounded-2xl border px-4 py-3 text-sm", scanStatusStyles.error)}>
                {scanError}
              </div>
            )}

            {/* File count header with selection controls */}
            {totalScanItems > 0 && (
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {totalScanItems} file{totalScanItems === 1 ? "" : "s"}
                  </span>
                  {selectedQueueIds.length > 0 && (
                    <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                      {selectedQueueIds.length} selected
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={queueableItems.length > 0 ? selectAllNewItems : clearSelectedNewItems}
                  className="text-xs font-medium text-primary hover:text-primary/80"
                >
                  {selectedQueueIds.length > 0 ? "Clear selection" : "Select all"}
                </button>
              </div>
            )}

            {displayScanResults
              .filter((result) => newSourceFilter === "all" || result.provider === newSourceFilter)
              .map((result) => (
                <NewSourceResultSection
                  key={result.provider}
                  result={result}
                  totalScanItems={totalScanItems}
                  matchedScanResults={matchedScanResults}
                  vm={vm}
                />
              ))}

            {/* Sticky bottom action bar */}
            {totalScanItems > 0 && (
              <div className={cn(
                "mt-4 rounded-2xl border-2 border-emerald-800 bg-background/95 p-4 shadow-lg backdrop-blur-md",
                hasSelectedQueueItems && "sticky bottom-4 z-10",
              )}>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-muted-foreground">
                    {selectedQueueIds.length} of {totalScanItems} selected across all sources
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
        </div>
    </TabsContent>
  );
};
