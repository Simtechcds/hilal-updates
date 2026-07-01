import { useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { Cloud, ExternalLink, Eye, Globe, Loader2, Pencil, Radio, RefreshCw, ShieldCheck, Wifi, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/index";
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
  sourceItemStateLabels,
  sourceItemStateStyles,
  sourceMatchReasonLabels,
  transportStyles,
} from "./constants";
import { LookbackControl } from "./LookbackControl";
import type { SourceMonitorViewModel } from "./use-source-monitor";
import { formatDateBadge, formatScanTimestamp, getLikelyLiveMasjidType } from "./utils";
import { isMegaItemNeedsRepair } from "@/lib/mega-health";

type NewSourceResultSectionProps = {
  result: SourceScanSummary;
  totalScanItems: number;
  matchedScanResults: SourceScanSummary[];
  vm: SourceMonitorViewModel;
};

export const NewSourceResultSection = ({
  result,
  totalScanItems,
  matchedScanResults,
  vm,
}: NewSourceResultSectionProps) => {
  const {
    selectedMasjidSiteSection,
    setSelectedMasjidSiteSection,
    setSelectedMasjidSiteDate,
    masjidSiteSectionCounts,
    masjidSiteLookbackDays,
    setMasjidSiteLookbackDays,
    selectedMegaSection,
    setSelectedMegaSection,
    megaSectionCounts,
    megaLookback,
    setMegaLookback,
    megaFolderLinks,
    editingMegaLinks,
    setEditingMegaLinks,
    updateMegaFolderLink,
    megaVerifyReport,
    isMegaVerifying,
    repairingMegaItemIds,
    repairMegaScanItem,
    verifyMegaSharedLinks,
    mixlrLookback,
    setMixlrLookback,
    liveMasjidAvailableDates,
    liveMasjidLookbackDays,
    setLiveMasjidLookbackDays,
    selectedLiveMasjidDate,
    setSelectedLiveMasjidDate,
    scopedLiveMasjidDates,
    queuedPipelineItemIds,
    isQueueSelectableItem,
    selectedQueueIdSet,
    toggleQueueSelection,
    sendSingleToReview,
    openSourcePreview,
  } = vm;

  const megaUnfilteredTotal = result.provider === "mega-drive"
    ? (matchedScanResults.find((entry) => entry.provider === "mega-drive")?.items.length ?? 0)
    : 0;

  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: result.items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 110,
    overscan: 5,
  });

  return (
    <div
      key={result.provider}
      id={`source-results-${result.provider}`}
      className={cn("rounded-2xl bg-secondary/20 p-4", GLASS_BORDER)}
    >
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
              <LookbackControl
                value={masjidSiteLookbackDays}
                onValueChange={setMasjidSiteLookbackDays}
                options={MASJID_SITE_DAY_OPTIONS}
              />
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
          <div className="flex justify-center mt-2">
            <LookbackControl value={megaLookback} onValueChange={setMegaLookback} />
          </div>
        </div>
      )}

      {/* Partial error warning — shown when some folders failed but others loaded OK */}
      {result.provider === "mega-drive" && result.partialErrors && result.partialErrors.length > 0 && (
        <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/8 px-3 py-2.5">
          <p className="text-xs font-semibold text-amber-700 mb-1.5">
            ⚠ {result.partialErrors.length} folder{result.partialErrors.length === 1 ? "" : "s"} could not be read — check shared links below
          </p>
          <ul className="space-y-0.5">
            {result.partialErrors.map((err, i) => (
              <li key={i} className="text-[11px] text-amber-700/80 font-mono truncate">· {err}</li>
            ))}
          </ul>
        </div>
      )}

      {result.provider === "mega-drive" && megaFolderLinks.length > 0 && (        <div className="mt-3 space-y-2 border-t border-border/30 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-muted-foreground">MEGA folder links</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={cn("h-7 rounded-lg gap-1.5 text-xs", neutralSlateButtonClass)}
                disabled={isMegaVerifying}
                onClick={() => void verifyMegaSharedLinks()}
              >
                {isMegaVerifying ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3 w-3" />
                )}
                {isMegaVerifying ? "Verifying…" : "Verify shares"}
              </Button>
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
          </div>

          {megaVerifyReport && (
            <div className="rounded-xl border border-border/50 bg-background/70 px-3 py-2 text-xs text-muted-foreground">
              <p className="font-medium text-foreground">{megaVerifyReport.message}</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {megaVerifyReport.sections.map((section) => (
                  <span
                    key={section.section}
                    className={cn(
                      "rounded-full border px-2 py-0.5",
                      section.status === "ok"
                        ? "border-green-700/30 bg-green-700/10 text-green-800"
                        : section.status === "needs_repair"
                          ? "border-amber-600/30 bg-amber-600/10 text-amber-800"
                          : "border-orange-600/30 bg-orange-600/10 text-orange-800",
                    )}
                  >
                    {section.section}: {section.sharedCount}
                    {section.sharedNeedsRepair > 0 ? ` (${section.sharedNeedsRepair} repair)` : ""}
                  </span>
                ))}
              </div>
            </div>
          )}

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

      {result.provider === "mixlr" && (
        <div className="mt-4 flex justify-center">
          <LookbackControl value={mixlrLookback} onValueChange={setMixlrLookback} />
        </div>
      )}

      {result.provider === "livemasjid" && liveMasjidAvailableDates.length > 0 && (
        <div className="mt-4 rounded-2xl border border-border/40 bg-background/50 p-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <LookbackControl
              value={liveMasjidLookbackDays}
              onValueChange={setLiveMasjidLookbackDays}
              options={LIVE_MASJID_DAY_OPTIONS}
              formatOption={(value) => `Last ${value} day${value === "1" ? "" : "s"}`}
            />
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
        <div ref={parentRef} className="mt-4 max-h-[65vh] overflow-y-auto pr-2">
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: '100%',
              position: 'relative',
            }}
          >
            {virtualizer.getVirtualItems().map((virtualItem) => {
              const item = result.items[virtualItem.index];
              const likelyLiveMasjidType = result.provider === "livemasjid" ? getLikelyLiveMasjidType(item) : undefined;
              const queueId = `${result.provider}:${item.id}`;
              const isQueuedInPending = queuedPipelineItemIds.has(queueId);
              const isQueueSelectable = isQueueSelectableItem(result.provider, item);
              const isSelected = selectedQueueIdSet.has(queueId);
              const isRerun = item.state === "duplicate" && isQueueSelectable;
              const needsMegaRepair = result.provider === "mega-drive" && isMegaItemNeedsRepair(item);
              const isRepairingMega = repairingMegaItemIds.has(item.id);

              return (
                <div
                  key={virtualItem.key}
                  data-index={virtualItem.index}
                  ref={virtualizer.measureElement}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${virtualItem.start}px)`,
                    paddingBottom: '8px',
                  }}
                >
                  <div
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
                      {needsMegaRepair && (
                        <span className="rounded-full border border-amber-600/30 bg-amber-600/10 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                          Undisclosed — repair available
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
                  <div className="flex flex-wrap items-center gap-2 lg:self-center">
                    {needsMegaRepair && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-lg gap-1.5 border-amber-600/30 bg-amber-600/10 text-amber-800 hover:bg-amber-600/15"
                        disabled={isRepairingMega}
                        onClick={() => void repairMegaScanItem(item)}
                      >
                        {isRepairingMega ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Wrench className="h-3.5 w-3.5" />
                        )}
                        {isRepairingMega ? "Repairing…" : "Repair"}
                      </Button>
                    )}
                    {item.audioUrl && (
                      <>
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
                      </>
                    )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-background/70 px-3 py-3 text-sm text-muted-foreground">
          {totalScanItems === 0
            ? "No audio URLs are currently available from the latest source scans."
            : "No audio URLs are currently available from this source scan."}
        </div>
      )}
    </div>
  );
};
