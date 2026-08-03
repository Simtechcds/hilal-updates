import { CheckCircle, Loader2, Plus, RefreshCw, Settings2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import {
  CSV_CATEGORY_TABS,
  RSS_FEED_TABS,
  clearPreviewButtonClass,
  existingAudioResultStyles,
  existingFilterTabs,
  neutralSlateButtonClass,
  statusBannerStyles,
} from "./constants";
import { CsvCategoryTabBar } from "./CsvCategoryTabBar";
import { ExistingRssFeedRow } from "./ExistingRssFeedRow";
import { FilterTabs } from "./FilterTabs";
import { LookbackControl } from "./LookbackControl";
import { RssFeedTabBar } from "./RssFeedTabBar";
import type { ExistingAudioFeed } from "./types";
import type { SourceMonitorViewModel } from "./use-source-monitor";
import { formatDateBadge, isCustomExistingAudioFeed } from "./utils";

type ExistingSourcesTabProps = {
  vm: SourceMonitorViewModel;
};

type ManageFeedRowProps = {
  feed: ExistingAudioFeed;
  onUpdateFeed: (id: string, key: "category" | "url", value: string) => void;
  onToggleFeed: (id: string, enabled: boolean) => void;
  onRemoveFeed: (id: string) => void;
};

const ManageFeedRow = ({ feed, onUpdateFeed, onToggleFeed, onRemoveFeed }: ManageFeedRowProps) => (
  <div
    className={cn(
      "space-y-2 rounded-xl border p-3",
      feed.enabled ? "border-border/60 bg-background/60" : "border-slate-300/60 bg-slate-100/50",
    )}
  >
    <div className="flex items-center gap-2">
      <Input
        value={feed.category}
        onChange={(event) => onUpdateFeed(feed.id, "category", event.target.value)}
        className="h-9 flex-1 rounded-lg text-sm"
        placeholder="Category name"
      />
      <Switch
        checked={feed.enabled}
        onCheckedChange={(enabled) => onToggleFeed(feed.id, enabled)}
        className="shrink-0 data-[state=checked]:bg-primary"
      />
      {isCustomExistingAudioFeed(feed.id) && (
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn("h-9 w-9 shrink-0 rounded-lg", neutralSlateButtonClass)}
          onClick={() => onRemoveFeed(feed.id)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
    </div>
    <Input
      value={feed.url}
      onChange={(event) => onUpdateFeed(feed.id, "url", event.target.value)}
      className="h-9 rounded-lg text-xs"
      placeholder="https://feeds.example.com/..."
    />
  </div>
);

export const ExistingSourcesTab = ({ vm }: ExistingSourcesTabProps) => {
  const {
    isExistingAudioScanning,
    existingAudioScanNotice,
    existingAudioLastScanLabel,
    existingSourceFilter,
    setExistingSourceFilter,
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
    existingCsvLookback,
    setExistingCsvLookback,
    existingAudioFeeds,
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
                  Reference catalog used to check what has already been published.
                  {existingAudioLastScanLabel ? ` Last scan: ${existingAudioLastScanLabel}.` : ""}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Sheet>
                  <SheetTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className={cn("rounded-xl gap-2", neutralSlateButtonClass)}
                    >
                      <Settings2 className="h-4 w-4" />
                      Manage sources
                    </Button>
                  </SheetTrigger>
                  <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
                    <SheetHeader>
                      <SheetTitle>Manage existing sources</SheetTitle>
                      <SheetDescription>
                        Configure the RSS feeds and CSV sheet used to detect audio that&apos;s already published.
                      </SheetDescription>
                    </SheetHeader>

                    <div className="mt-6 space-y-6">
                      <div className="space-y-3 rounded-2xl border border-border/60 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-foreground">CSV sheet</p>
                            <p className="text-xs text-muted-foreground">Published Google Sheet, exported as CSV.</p>
                          </div>
                          <Switch
                            checked={existingAudioCsvEnabled}
                            onCheckedChange={setExistingAudioCsvEnabled}
                            className="data-[state=checked]:bg-primary"
                          />
                        </div>
                        {existingAudioCsvEnabled && (
                          <Input
                            value={existingAudioCsvUrl}
                            onChange={(event) => setExistingAudioCsvUrl(event.target.value)}
                            className="h-10 rounded-xl"
                            placeholder="Paste CSV URL"
                          />
                        )}
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-foreground">
                            RSS feeds <span className="text-muted-foreground">({existingAudioFeeds.length})</span>
                          </p>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className={cn("rounded-lg gap-1.5", neutralSlateButtonClass)}
                            onClick={addExistingAudioFeed}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Add feed
                          </Button>
                        </div>
                        <div className="space-y-2">
                          {existingAudioFeeds.map((feed) => (
                            <ManageFeedRow
                              key={feed.id}
                              feed={feed}
                              onUpdateFeed={updateExistingAudioFeed}
                              onToggleFeed={toggleExistingAudioFeed}
                              onRemoveFeed={removeExistingAudioFeed}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </SheetContent>
                </Sheet>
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
                      ? "Published sheet used as an existing-audio check source."
                      : "CSV source is off. Turn it on in Manage sources."}
                  </p>
                </div>
                {existingAudioCsvEnabled && (
                  <div className="flex flex-col gap-2 self-start sm:flex-row sm:items-center sm:self-auto">
                    <LookbackControl
                      value={existingCsvLookback}
                      onValueChange={setExistingCsvLookback}
                    />
                    {csvExistingAudioResult && (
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
                  </div>
                )}
              </div>

                {existingAudioCsvEnabled ? (
                  csvExistingAudioResult ? (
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
                              Showing latest {visibleCsvItemsForTab.length} of {getCsvCategoryTabCount(selectedCsvCategoryTab)} rows in this category (lookback {existingCsvLookback}).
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
                  )
                ) : (
                  <div className="mt-3 rounded-2xl border border-slate-400/40 bg-slate-100/80 px-3 py-3 text-sm text-slate-600">
                    CSV preview is frozen while this source is off.
                  </div>
                )}
              </div>
            )}

            {hasVisibleExistingRssBlock && (
              <div id="existing-source-rss" className="mt-4 rounded-2xl bg-background/70 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">RSS Feeds Podcasts</p>
                  <p className="text-xs text-muted-foreground">
                    Switch tabs to view Morning, Jumuah, Shubguzari, Ramadaan, and other podcast feeds.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                  <LookbackControl
                    value={existingAudioLookback}
                    onValueChange={setExistingAudioLookback}
                  />
                  {existingRssPreviewCount > 0 && (
                    <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium text-green-800">
                      {existingRssPreviewCount} item{existingRssPreviewCount === 1 ? "" : "s"}
                    </span>
                  )}
                </div>
                </div>

                <div className="mt-4">
                  <RssFeedTabBar
                    tabs={RSS_FEED_TABS}
                    activeTab={selectedRssFeedTab}
                    onChange={setSelectedRssFeedTab}
                    getCounts={getRssFeedTabCounts}
                  />
                  <p className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-green-700/70" />
                      Green = category has feeds turned on
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-orange-600/70" />
                      Orange = all feeds in category are off
                    </span>
                  </p>
                </div>

                <div className="mt-3 space-y-2">
                {visibleRssFeedsForTab.map((feed) => (
                  <ExistingRssFeedRow
                    key={feed.id}
                    feed={feed}
                    result={existingAudioResultsById.get(feed.id)}
                    editingExistingSources={false}
                    onUpdateFeed={updateExistingAudioFeed}
                    onToggleFeed={toggleExistingAudioFeed}
                    onRemoveFeed={removeExistingAudioFeed}
                    onClearResult={clearRssExistingAudioResult}
                  />
                ))}
                {visibleRssFeedsForTab.length === 0 && (
                  <div className="rounded-2xl border border-border/50 bg-background/60 px-3 py-3 text-sm text-muted-foreground">
                    No RSS feeds in this tab yet. Use Manage sources to add one.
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
