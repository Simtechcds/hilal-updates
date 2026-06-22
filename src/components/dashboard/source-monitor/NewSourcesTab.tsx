import { CheckCircle, Cloud, ExternalLink, Eye, Globe, Loader2, Pencil, Radio, RefreshCw, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import {
  LIVE_MASJID_DAY_OPTIONS,
  MASJID_SITE_DAY_OPTIONS,
  MASJID_SITE_SECTION_LABELS,
  MEGA_SECTION_PRIORITY,
  blueMetadataBadgeClass,
  likelyLiveMasjidTypeStyles,
  liveMasjidFilterButtonStyles,
  mutedMetadataBadgeClass,
  neutralSlateButtonClass,
  scanStatusLabels,
  scanStatusStyles,
  sourceFilterTabs,
  sourceItemStateLabels,
  sourceItemStateStyles,
  sourceMatchReasonLabels,
  statusBannerStyles,
  transportStyles,
} from "./constants";
import { FilterTabs } from "./FilterTabs";
import { SourceCard } from "./SourceCard";
import type { SourceMonitorViewModel } from "./use-source-monitor";
import { formatDateBadge, formatScanTimestamp, getLikelyLiveMasjidType } from "./utils";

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
    selectedQueueIdSet,
    hasSelectedQueueItems,
    queueableItems,
    queuedPipelineItemIds,
    isQueueSelectableItem,
    toggleQueueSelection,
    selectAllNewItems,
    clearSelectedNewItems,
    sendSelectedToReview,
    sendSingleToReview,
    openSourcePreview,
    scrollToSourceResults,
    openSourceLink,
    selectedMasjidSiteSection,
    setSelectedMasjidSiteSection,
    setSelectedMasjidSiteDate,
    masjidSiteSectionCounts,
    masjidSiteLookbackDays,
    setMasjidSiteLookbackDays,
    selectedMegaSection,
    setSelectedMegaSection,
    megaSectionCounts,
    megaLimitMode,
    setMegaLimitMode,
    megaItemLimit,
    setMegaItemLimit,
    megaLookbackWeeks,
    setMegaLookbackWeeks,
    megaLookbackDays,
    setMegaLookbackDays,
    megaFolderLinks,
    editingMegaLinks,
    setEditingMegaLinks,
    updateMegaFolderLink,
    liveMasjidAvailableDates,
    liveMasjidLookbackDays,
    setLiveMasjidLookbackDays,
    selectedLiveMasjidDate,
    setSelectedLiveMasjidDate,
    scopedLiveMasjidDates,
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

          {(isScanning || scanNotice) && (
            <div
              className={cn(
                "mb-4 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm",
                isScanning ? statusBannerStyles.active : statusBannerStyles.complete,
              )}
            >
              {isScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              <span>{isScanning ? scanNotice ?? "Scanning audio sources..." : scanNotice}</span>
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

            {displayScanResults.filter(r => newSourceFilter === "all" || r.provider === newSourceFilter).map((result) => {
              // Get unfiltered total for MEGA
              const megaUnfilteredTotal = result.provider === "mega-drive"
                ? (matchedScanResults.find(r => r.provider === "mega-drive")?.items.length ?? 0)
                : 0;

              return (
              <div
                key={result.provider}
                id={`source-results-${result.provider}`}
                className={cn("rounded-2xl bg-secondary/20 p-4", GLASS_BORDER)}
              >
                {/* Unified header — icon + title + badges left, total number right */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={cn("rounded-xl p-2.5", 
                      result.provider === "mega-drive" ? "bg-blue-700/15" :
                      result.provider === "masjid-site" ? "bg-green-700/15" :
                      result.provider === "livemasjid" ? "bg-violet-600/15" :
                      "bg-orange-600/15"
                    )}>
                      {result.provider === "mega-drive" && <Cloud className="h-5 w-5 text-blue-800" />}
                      {result.provider === "masjid-site" && <Globe className="h-5 w-5 text-green-800" />}
                      {result.provider === "livemasjid" && <Wifi className="h-5 w-5 text-violet-700" />}
                      {result.provider === "mixlr" && <Radio className="h-5 w-5 text-orange-700" />}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-base font-semibold text-foreground">{result.sourceName}</h3>
                        <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", scanStatusStyles[result.status])}>
                          {scanStatusLabels[result.status]}
                        </span>
                        <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide", transportStyles[result.transport])}>
                          {result.transport}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="rounded-full bg-slate-200/80 border border-slate-300/60 px-2.5 py-0.5 text-[10px] font-medium text-slate-500">
                          {formatScanTimestamp(result.scannedAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-2xl sm:text-3xl font-bold text-primary tabular-nums">
                      {result.provider === "mega-drive" ? megaUnfilteredTotal : result.items.length}
                    </p>
                    <p className="text-[11px] text-muted-foreground">items</p>
                  </div>
                </div>

                {result.provider === "masjid-site" && (
                  <div className="mt-4 rounded-2xl border border-border/40 bg-background/50 p-3">
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-green-800">
                            Masjid Site Section
                          </span>
                          {MASJID_SITE_SECTION_LABELS.map((label) => (
                            <button
                              key={label}
                              type="button"
                              onClick={() => {
                                setSelectedMasjidSiteSection(label);
                                setSelectedMasjidSiteDate("all");
                              }}
                              className={cn(
                                "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                                selectedMasjidSiteSection === label
                                  ? "border-green-700/35 bg-green-700/15 text-green-800"
                                  : "border-slate-300/70 bg-slate-100/80 text-slate-700 hover:bg-slate-200/80",
                              )}
                            >
                              {label} ({masjidSiteSectionCounts.get(label) ?? 0})
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-blue-700/25 bg-blue-700/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-blue-800">
                            Lookback
                          </span>
                          <Select value={masjidSiteLookbackDays} onValueChange={setMasjidSiteLookbackDays}>
                            <SelectTrigger className="h-9 w-[138px] rounded-xl border-slate-400/50 bg-slate-200/80 text-sm font-semibold text-slate-700 shadow-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                              {MASJID_SITE_DAY_OPTIONS.map((value) => (
                                <SelectItem key={value} value={value}>
                                  Last {value}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {result.provider === "mega-drive" && (
                  <div className="mt-4 rounded-2xl border border-border/40 bg-background/50 p-3">
                    <div className="flex justify-center">
                      <div className="inline-flex flex-wrap justify-center items-center gap-1 rounded-2xl border border-border/50 bg-background/85 p-1.5 shadow-sm backdrop-blur-md">
                        <span className="rounded-xl px-3 py-1.5 text-[11px] font-medium uppercase tracking-wide text-blue-800 bg-blue-700/10 border border-blue-700/25">
                          MEGA Sections
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedMegaSection("all")}
                          className={cn(
                            "rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
                            selectedMegaSection === "all"
                              ? "bg-green-700 text-white shadow-sm"
                              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                          )}
                        >
                          All
                        </button>
                        {MEGA_SECTION_PRIORITY.map((section) => {
                          const count = megaSectionCounts.get(section) ?? 0;
                          return (
                            <button
                              key={section}
                              type="button"
                              onClick={() => setSelectedMegaSection(section)}
                              className={cn(
                                "rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
                                selectedMegaSection === section
                                  ? "bg-green-700 text-white shadow-sm"
                                  : count === 0
                                    ? "text-muted-foreground/40 hover:bg-accent/50"
                                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                              )}
                            >
                              {section}{count > 0 ? ` (${count})` : ""}
                            </button>
                          );
                        })}
                        {/* Show any extra sections not in priority list */}
                        {[...megaSectionCounts.entries()]
                          .filter(([section]) => !MEGA_SECTION_PRIORITY.includes(section as typeof MEGA_SECTION_PRIORITY[number]))
                          .map(([section, count]) => (
                            <button
                              key={section}
                              type="button"
                              onClick={() => setSelectedMegaSection(section)}
                              className={cn(
                                "rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
                                selectedMegaSection === section
                                  ? "bg-green-700 text-white shadow-sm"
                                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                              )}
                            >
                              {section} ({count})
                            </button>
                          ))}
                      </div>
                    </div>
                    {/* Lookback controls — only for Morning, Jumuah, Shubguzari */}
                    {!["Special", "Jalsa", "all"].includes(selectedMegaSection) && (
                      <div className="flex flex-wrap justify-center items-center gap-2 mt-2">
                        {/* Items / Days toggle */}
                        <div className="inline-flex rounded-lg border border-border/50 bg-background/85 p-0.5">
                          <button
                            type="button"
                            onClick={() => setMegaLimitMode("items")}
                            className={cn(
                              "rounded-md px-3 py-1 text-xs font-medium transition-all",
                              megaLimitMode === "items"
                                ? "bg-slate-700 text-white shadow-sm"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            Items
                          </button>
                          <button
                            type="button"
                            onClick={() => setMegaLimitMode("days")}
                            className={cn(
                              "rounded-md px-3 py-1 text-xs font-medium transition-all",
                              megaLimitMode === "days"
                                ? "bg-slate-700 text-white shadow-sm"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {["Jumuah", "Shubguzari"].includes(selectedMegaSection) ? "Weeks" : "Days"}
                          </button>
                        </div>

                        {megaLimitMode === "items" ? (
                          <Select value={megaItemLimit} onValueChange={setMegaItemLimit}>
                            <SelectTrigger className="h-8 w-[140px] rounded-xl border-slate-400/50 bg-slate-200/80 text-sm font-semibold text-slate-700 shadow-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                              {["5", "10", "20", "50"].map((v) => (
                                <SelectItem key={v} value={v}>Last {v} items</SelectItem>
                              ))}
                              <SelectItem value="all">All items</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : ["Jumuah", "Shubguzari"].includes(selectedMegaSection) ? (
                          <Select value={megaLookbackWeeks} onValueChange={setMegaLookbackWeeks}>
                            <SelectTrigger className="h-8 w-[150px] rounded-xl border-slate-400/50 bg-slate-200/80 text-sm font-semibold text-slate-700 shadow-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                              {["1", "2", "4", "8", "12"].map((v) => (
                                <SelectItem key={v} value={v}>Last {v} week{v === "1" ? "" : "s"}</SelectItem>
                              ))}
                              <SelectItem value="all">All time</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <Select value={megaLookbackDays} onValueChange={setMegaLookbackDays}>
                            <SelectTrigger className="h-8 w-[140px] rounded-xl border-slate-400/50 bg-slate-200/80 text-sm font-semibold text-slate-700 shadow-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                              {["3", "7", "14", "30"].map((v) => (
                                <SelectItem key={v} value={v}>Last {v} days</SelectItem>
                              ))}
                              <SelectItem value="all">All time</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* MEGA folder links */}
                {result.provider === "mega-drive" && megaFolderLinks.length > 0 && (
                  <div className="mt-3 space-y-2 border-t border-border/30 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-muted-foreground">MEGA folder links</p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className={cn("h-7 rounded-lg gap-1.5 text-xs", neutralSlateButtonClass)}
                        onClick={() => setEditingMegaLinks((current) => !current)}
                      >
                        <Pencil className="h-3 w-3" />
                        {editingMegaLinks ? "Done" : "Edit links"}
                      </Button>
                    </div>

                    {editingMegaLinks ? (
                      <div className="space-y-2">
                        {megaFolderLinks.map((folder) => (
                          <div key={folder.section} className="rounded-xl border border-border/50 bg-background/70 p-2.5">
                            <p className="mb-1.5 text-xs font-semibold text-primary">{folder.section}</p>
                            <Input
                              value={folder.shareUrl}
                              onChange={(event) => updateMegaFolderLink(folder.section, event.target.value)}
                              className="h-9 rounded-lg border-border/60 bg-background text-xs"
                              placeholder="https://mega.nz/folder/..."
                            />
                          </div>
                        ))}
                        <p className="text-[11px] text-muted-foreground">
                          Links are saved automatically. Run Scan Now to pick up updated folders.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {megaFolderLinks.map((folder) => (
                          <a
                            key={folder.section}
                            href={folder.shareUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary transition-colors"
                          >
                            <span className="text-primary font-medium shrink-0">{folder.section}</span>
                            <span className="truncate">{folder.shareUrl.replace(/^https?:\/\//, "")}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 ml-auto" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {result.provider === "livemasjid" && liveMasjidAvailableDates.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-border/40 bg-background/50 p-3">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-violet-600">
                          Live Masjid Lookback
                        </span>
                        <Select value={liveMasjidLookbackDays} onValueChange={setLiveMasjidLookbackDays}>
                          <SelectTrigger className="h-9 w-[138px] rounded-xl border-slate-300/80 bg-slate-100 text-sm text-slate-800 shadow-none">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                            {LIVE_MASJID_DAY_OPTIONS.map((value) => (
                              <SelectItem key={value} value={value}>
                                Last {value} Day{value === "1" ? "" : "s"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedLiveMasjidDate("all")}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                            selectedLiveMasjidDate === "all"
                              ? liveMasjidFilterButtonStyles.active
                              : liveMasjidFilterButtonStyles.inactive,
                          )}
                        >
                          All Dates
                        </button>
                        {scopedLiveMasjidDates.map((date) => (
                          <button
                            key={date}
                            type="button"
                            onClick={() => setSelectedLiveMasjidDate(date)}
                            className={cn(
                              "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                              selectedLiveMasjidDate === date
                                ? liveMasjidFilterButtonStyles.active
                                : liveMasjidFilterButtonStyles.inactive,
                            )}
                          >
                            {formatDateBadge(date)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {result.items.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    {result.items.map((item) => {
                      const likelyLiveMasjidType = result.provider === "livemasjid" ? getLikelyLiveMasjidType(item) : undefined;
                      const queueId = `${result.provider}:${item.id}`;
                      const isQueuedInPending = queuedPipelineItemIds.has(queueId);
                      const isQueueSelectable = isQueueSelectableItem(result.provider, item);
                      const isSelected = selectedQueueIdSet.has(queueId);
                      const isRerun = item.state === "duplicate" && isQueueSelectable;

                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "rounded-2xl border px-3 py-3 transition-colors sm:px-4",
                            isSelected
                              ? "border-green-700/25 bg-green-700/10 shadow-sm"
                              : "border-transparent bg-background/70",
                          )}
                        >
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {isQueueSelectable && (
                                  <Checkbox
                                    checked={selectedQueueIdSet.has(queueId)}
                                    onCheckedChange={(checked) => toggleQueueSelection(queueId, checked === true)}
                                    className="mt-0.5 border-slate-400 data-[state=checked]:bg-green-700 data-[state=checked]:border-green-700"
                                  />
                                )}
                                <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                                {item.state && (
                                  <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", sourceItemStateStyles[item.state])}>
                                    {sourceItemStateLabels[item.state]}
                                  </span>
                                )}
                                {item.state === "duplicate" && item.matchReason && (
                                  <span className="rounded-full border border-slate-300/70 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                    {sourceMatchReasonLabels[item.matchReason]}
                                  </span>
                                )}
                                {isRerun && (
                                  <span className="rounded-full border border-amber-600/30 bg-amber-600/10 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                                    Rerun available
                                  </span>
                                )}
                                {isQueuedInPending && (
                                  <span className="rounded-full border border-slate-300/80 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                    In pipeline
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                {item.recordedAt && (
                                  <span className={mutedMetadataBadgeClass}>
                                    {formatDateBadge(item.recordedAt)}
                                  </span>
                                )}
                                {item.duration && <span>{item.duration}</span>}
                                {item.size && <span className={blueMetadataBadgeClass}>{item.size}</span>}
                              </div>
                              {likelyLiveMasjidType && (
                                <div className="mt-2">
                                  <span
                                    className={cn(
                                      "inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium",
                                      likelyLiveMasjidTypeStyles[likelyLiveMasjidType] ?? likelyLiveMasjidTypeStyles["Likely Program"],
                                    )}
                                  >
                                    {likelyLiveMasjidType}
                                  </span>
                                </div>
                              )}
                            </div>
                            {item.audioUrl && (
                              <div className="flex flex-wrap items-center gap-2 lg:self-center">
                                {isQueueSelectable && (
                                  <>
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
                                    {isRerun && (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="rounded-lg gap-1.5 border-amber-600/30 bg-amber-600/10 text-amber-800 hover:bg-amber-600/15"
                                        onClick={() => sendSingleToReview(queueId)}
                                      >
                                        <RefreshCw className="h-3.5 w-3.5" />
                                        Rerun
                                      </Button>
                                    )}
                                  </>
                                )}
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
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl bg-background/70 px-3 py-3 text-sm text-muted-foreground">
                    {totalScanItems === 0
                      ? "No audio URLs are currently available from the latest source scans."
                      : "No audio URLs are currently available from this source scan."}
                  </div>
                )}
              </div>
            )})}

            {/* Sticky bottom action bar */}
            {totalScanItems > 0 && (
              <div className={cn(
                "mt-4 rounded-2xl border border-border/50 bg-background/95 p-4 shadow-lg backdrop-blur-md",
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
                        : "bg-slate-200 text-slate-400 cursor-not-allowed",
                    )}
                    onClick={() => sendSelectedToReview(selectedQueueIds)}
                    disabled={!hasSelectedQueueItems}
                  >
                    Send to process →
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
    </TabsContent>
  );
};
