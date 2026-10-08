import { AlertTriangle, CheckCircle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  scanStatusStyles,
  sourceFilterTabs,
  statusBannerStyles,
} from "./constants";
import { FilterTabs } from "./FilterTabs";
import type { SourceMonitorViewModel } from "./use-source-monitor";
import { MegaSessionConnect } from "./MegaSessionConnect";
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
    catalogueLoaded,
    catalogueWarning,
    isExistingAudioScanning,
    scanExistingAudios,
    displayScanResults,
    matchedScanResults,
    totalScanItems,
    selectedQueueIds,
    hasSelectedQueueItems,
    queueableItems,
    selectAllNewItems,
    clearSelectedNewItems,
    sendSelectedToReview,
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

          {(newSourceFilter === "all" || newSourceFilter === "mega-drive") && (
            <MegaSessionConnect />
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

          {catalogueWarning && (
            <div
              className={cn(
                "mb-4 flex flex-col gap-3 rounded-2xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between",
                scanStatusStyles.error,
              )}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{catalogueWarning}</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 shrink-0 gap-1.5 rounded-xl border-destructive/40 bg-white/70 text-destructive hover:bg-white"
                disabled={isExistingAudioScanning}
                onClick={() => void scanExistingAudios({ showToast: true })}
              >
                {isExistingAudioScanning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Retry catalogue
              </Button>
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
                tabId === "all" ? totalScanItems : (displayScanResults.find((result) => result.provider === tabId)?.items.length ?? 0)
              }
            />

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

            {!isScanning && !scanError && totalScanItems === 0 && (
              catalogueLoaded ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-emerald-600/25 bg-emerald-600/8 p-10 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
                    <CheckCircle className="h-6 w-6" />
                  </div>
                  <p className="text-[15px] font-bold tracking-wide text-emerald-900">
                    ALL UP TO DATE
                  </p>
                  <p className="max-w-[320px] text-[12px] leading-relaxed text-emerald-900/70">
                    Every scanned file is already on the CSV sheet or an RSS feed. New files appear
                    here only when they are on neither.
                  </p>
                </div>
              ) : catalogueWarning ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-destructive/30 bg-destructive/5 p-10 text-center">
                  <AlertTriangle className="h-5 w-5 text-destructive" />
                  <p className="text-[13px] font-semibold text-foreground">
                    Catalogue unavailable
                  </p>
                  <p className="max-w-[320px] text-[12px] leading-relaxed text-muted-foreground">
                    New sources stays empty until CSV/RSS loads successfully — that keeps false
                    “new” files from flooding this list.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-muted/30 p-10 text-center">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  <p className="text-[13px] font-semibold text-foreground">
                    Checking CSV and RSS…
                  </p>
                  <p className="max-w-[320px] text-[12px] leading-relaxed text-muted-foreground">
                    New files are only flagged after the existing catalogue loads.
                  </p>
                </div>
              )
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
                "mt-4 rounded-2xl border-2 border-emerald-800 bg-card p-4 shadow-lg",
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
