import { CheckCircle, Loader2, Pencil, Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import {
  CSV_CATEGORY_TABS,
  LOOKBACK_OPTIONS,
  RSS_FEED_TABS,
  clearPreviewButtonClass,
  existingAudioResultStyles,
  existingFilterTabs,
  neutralSlateButtonClass,
  statusBannerStyles,
} from "./constants";
import { CsvCategoryTabBar } from "./CsvCategoryTabBar";
import { ExistingRssFeedRow } from "./ExistingRssFeedRow";
import { ExistingSourceCard } from "./ExistingSourceCard";
import { FilterTabs } from "./FilterTabs";
import { RssFeedTabBar } from "./RssFeedTabBar";
import type { SourceMonitorViewModel } from "./use-source-monitor";
import { formatDateBadge } from "./utils";

type ExistingSourcesTabProps = {
  vm: SourceMonitorViewModel;
};

export const ExistingSourcesTab = ({ vm }: ExistingSourcesTabProps) => {
  const {
    editingExistingSources,
    setEditingExistingSources,
    isExistingAudioScanning,
    existingAudioScanNotice,
    existingAudioLastScanLabel,
    existingSourceFilter,
    setExistingSourceFilter,
    existingSummaryCards,
    scrollToExistingBlock,
    scanExistingAudios,
    addExistingAudioFeed,
    hasVisibleExistingCsvBlock,
    hasVisibleExistingRssBlock,
    existingAudioCsvEnabled,
    setExistingAudioCsvEnabled,
    csvExistingAudioResult,
    clearCsvExistingAudioResult,
    existingAudioCsvUrl,
    setExistingAudioCsvUrl,
    existingRssPreviewCount,
    existingAudioLookback,
    setExistingAudioLookback,
    existingAudioResultsById,
    toggleExistingAudioFeed,
    updateExistingAudioFeed,
    removeExistingAudioFeed,
    clearRssExistingAudioResult,
    selectedRssFeedTab,
    setSelectedRssFeedTab,
    getRssFeedTabCounts,
    visibleRssFeedsForTab,
    selectedCsvCategoryTab,
    setSelectedCsvCategoryTab,
    getCsvCategoryTabCount,
    visibleCsvItemsForTab,
  } = vm;

  return (
    <TabsContent value="existing" className="space-y-6">
        <div className="glass-card">
          <div className={cn("rounded-2xl bg-secondary/20 p-4", GLASS_BORDER)}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <h3 className="font-medium text-foreground">Existing Audios</h3>
                <p className="text-sm text-muted-foreground">
                  Configure existing-audio sources and scan them separately to see what has already been published.
                  {existingAudioLastScanLabel ? ` Last scan: ${existingAudioLastScanLabel}.` : ""}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="outline"
                  className={cn("rounded-xl gap-2", neutralSlateButtonClass)}
                  onClick={() => setEditingExistingSources(current => !current)}
                >
                  <Pencil className="h-4 w-4" />
                  {editingExistingSources ? "Done Editing" : "Edit URLs"}
                </Button>
                <Button
                  variant="outline"
                  className={cn("rounded-xl gap-2", neutralSlateButtonClass)}
                  onClick={addExistingAudioFeed}
                >
                  <Plus className="h-4 w-4" />
                  Add RSS Feed
                </Button>
                <Button
                  onClick={() => void scanExistingAudios({ showToast: true })}
                  disabled={isExistingAudioScanning}
                  className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground gap-2"
                >
                  {isExistingAudioScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  {isExistingAudioScanning ? "Scanning..." : "Scan Existing"}
                </Button>
              </div>
            </div>

            {(isExistingAudioScanning || existingAudioScanNotice) && (
              <div
                className={cn(
                  "mt-4 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm",
                  isExistingAudioScanning ? statusBannerStyles.active : statusBannerStyles.complete,
                )}
              >
                {isExistingAudioScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
                <span>{isExistingAudioScanning ? existingAudioScanNotice ?? "Scanning existing audio sources..." : existingAudioScanNotice}</span>
              </div>
            )}

            <div className="mt-4">
              <FilterTabs
                tabs={existingFilterTabs}
                activeTab={existingSourceFilter}
                onChange={setExistingSourceFilter}
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {existingSummaryCards
                .filter((card) => card.visible)
                .map((card) => (
                  <ExistingSourceCard key={card.id} {...card} existingAudioLastScanLabel={existingAudioLastScanLabel} onScrollToExistingBlock={scrollToExistingBlock} />
                ))}
            </div>

            {hasVisibleExistingCsvBlock && (
              <div
                id="existing-source-csv"
                className={cn("mt-4 rounded-2xl p-4 transition-all", existingAudioCsvEnabled ? "bg-background/70" : "border border-border/60 bg-slate-100/60")}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">CSV Source Latest</p>
                  <p className="text-xs text-muted-foreground">
                    {existingAudioCsvEnabled
                      ? "Use the published sheet as an existing-audio check source."
                      : "CSV source is off. Turn it on to expand and scan this section."}
                  </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  {existingAudioCsvEnabled && csvExistingAudioResult && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={cn("rounded-lg", clearPreviewButtonClass)}
                      onClick={clearCsvExistingAudioResult}
                    >
                      Clear
                    </Button>
                  )}
                  <Switch
                    checked={existingAudioCsvEnabled}
                    onCheckedChange={setExistingAudioCsvEnabled}
                    className="data-[state=checked]:bg-primary"
                  />
                </div>
              </div>

                {existingAudioCsvEnabled ? (
                  <>
                  <Input
                    value={existingAudioCsvUrl}
                    onChange={(event) => setExistingAudioCsvUrl(event.target.value)}
                    className="mt-3 h-10 rounded-xl border-border/60 bg-background"
                    placeholder="Paste CSV URL"
                    disabled={!editingExistingSources}
                  />

                  {csvExistingAudioResult ? (
                    <div className={cn("mt-3 rounded-2xl border p-3", existingAudioResultStyles[csvExistingAudioResult.status])}>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full border border-current/20 px-2 py-0.5 text-[11px] font-medium uppercase">
                              CSV
                            </span>
                          </div>
                          <p className="mt-1 text-sm">{csvExistingAudioResult.message}</p>
                        </div>
                        <span className="break-all text-xs opacity-80 sm:max-w-[55%]">{csvExistingAudioResult.url.replace(/^https?:\/\//, "")}</span>
                      </div>

                      {csvExistingAudioResult.items.length > 0 && (
                        <div className="mt-4">
                          <CsvCategoryTabBar
                            tabs={CSV_CATEGORY_TABS}
                            activeTab={selectedCsvCategoryTab}
                            onChange={setSelectedCsvCategoryTab}
                            getCount={getCsvCategoryTabCount}
                          />

                          {getCsvCategoryTabCount(selectedCsvCategoryTab) > visibleCsvItemsForTab.length && (
                            <p className="mt-3 text-xs text-muted-foreground">
                              Showing latest {visibleCsvItemsForTab.length} of {getCsvCategoryTabCount(selectedCsvCategoryTab)} rows in this category.
                            </p>
                          )}

                          <div className="mt-3 space-y-2">
                            {visibleCsvItemsForTab.map((item) => (
                              <div
                                key={`csv-${item.category ?? "item"}-${item.topic ?? "topic"}-${item.year ?? "year"}-${item.date ?? "date"}-${item.title}`}
                                className="rounded-xl border border-border/40 bg-background/80 px-3 py-2 text-sm text-foreground"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  {item.category && (
                                    <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium text-green-800">
                                      {item.category}
                                    </span>
                                  )}
                                  {item.year && (
                                    <span className="rounded-full border border-pink-500/30 bg-pink-500/10 px-2.5 py-1 text-[11px] font-medium text-pink-600">
                                      {item.year}
                                    </span>
                                  )}
                                  {item.date && (
                                    <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-600">
                                      {formatDateBadge(item.date) ?? item.date}
                                    </span>
                                  )}
                                  {(item.topic || item.title) && (
                                    <span className="rounded-full border border-blue-600/30 bg-blue-600/10 px-2.5 py-1 text-[11px] font-medium text-blue-700">
                                      {item.topic || item.title}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                            {visibleCsvItemsForTab.length === 0 && (
                              <div className="rounded-2xl border border-border/50 bg-background/60 px-3 py-3 text-sm text-muted-foreground">
                                No CSV rows in this category tab.
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 rounded-2xl border border-border/50 bg-background/60 px-3 py-3 text-sm text-muted-foreground">
                      Scan Existing to preview the latest CSV category rows.
                    </div>
                  )}
                  </>
                ) : (
                  <>
                  <div className="mt-3 rounded-xl border border-slate-400/50 bg-slate-100 px-3 py-2 text-sm text-slate-600 break-all">
                    {existingAudioCsvUrl}
                  </div>
                  <div className="mt-3 rounded-2xl border border-slate-400/40 bg-slate-100/80 px-3 py-3 text-sm text-slate-600">
                    CSV preview is frozen while this source is off.
                  </div>
                  </>
                )}
              </div>
            )}

            {hasVisibleExistingRssBlock && (
              <div id="existing-source-rss" className="mt-4 rounded-2xl bg-background/70 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">RSS Feeds Podcasts</p>
                  <p className="text-xs text-muted-foreground">
                    Switch tabs to manage Morning, Jumuah, Shubguzari, Ramadaan, and other podcast feeds.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                  <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-violet-600">
                    RSS Lookback
                  </span>
                  {existingRssPreviewCount > 0 && (
                    <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium text-green-800">
                      {existingRssPreviewCount} item{existingRssPreviewCount === 1 ? "" : "s"}
                    </span>
                  )}
                  <Select value={existingAudioLookback} onValueChange={setExistingAudioLookback}>
                    <SelectTrigger className="h-9 w-[132px] rounded-xl border-slate-400/50 bg-slate-100 text-sm text-slate-700">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                      {LOOKBACK_OPTIONS.map((value) => (
                        <SelectItem key={value} value={value}>
                          Last {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                </div>

                <div className="mt-4">
                  <RssFeedTabBar
                    tabs={RSS_FEED_TABS}
                    activeTab={selectedRssFeedTab}
                    onChange={setSelectedRssFeedTab}
                    getCounts={getRssFeedTabCounts}
                  />
                </div>

                <div className="mt-3 space-y-2">
                {visibleRssFeedsForTab.map((feed) => (
                  <ExistingRssFeedRow
                    key={feed.id}
                    feed={feed}
                    result={existingAudioResultsById.get(feed.id)}
                    editingExistingSources={editingExistingSources}
                    onUpdateFeed={updateExistingAudioFeed}
                    onToggleFeed={toggleExistingAudioFeed}
                    onRemoveFeed={removeExistingAudioFeed}
                    onClearResult={clearRssExistingAudioResult}
                  />
                ))}
                {visibleRssFeedsForTab.length === 0 && (
                  <div className="rounded-2xl border border-border/50 bg-background/60 px-3 py-3 text-sm text-muted-foreground">
                    No RSS feeds in this tab yet. Use Add RSS Feed or Edit URLs to configure one.
                  </div>
                )}
                {visibleRssFeedsForTab.some((feed) => feed.enabled) &&
                  !visibleRssFeedsForTab.some((feed) => existingAudioResultsById.get(feed.id)) && (
                  <div className="rounded-2xl border border-border/50 bg-background/60 px-3 py-3 text-sm text-muted-foreground">
                    Scan Existing to preview the latest RSS items for enabled feeds in this tab.
                  </div>
                )}
                </div>
              </div>
            )}
          </div>
        </div>
    </TabsContent>
  );
};
