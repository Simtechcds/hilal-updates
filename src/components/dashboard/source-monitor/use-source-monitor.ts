import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@/components/ui/sonner";
import { DASHBOARD_SOURCES, scanConfiguredAudioSources } from "@/lib/audio-sources";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources";
import type { MegaFolderLink } from "@/lib/mega-folder-links";
import { persistMegaFolderLinks, readMegaFolderLinks } from "@/lib/mega-folder-links";
import type { AudioItem, Source } from "@/types/dashboard";
import {
  CSV_CATEGORY_TABS,
  DEFAULT_RSS_FEEDS,
  EXISTING_AUDIO_CSV_DEFAULT_URL,
  MASJID_SITE_SECTION_LABELS,
  MEGA_SECTION_PRIORITY,
  RSS_FEED_TABS,
  type CsvCategoryTabId,
  type RssFeedTabId,
} from "./constants";
import type {
  ExistingAudioScanResult,
  ExistingSummaryCard,
  MasjidSiteSectionLabel,
  SourceMonitorProps,
  SourcePreviewItem,
} from "./types";
import {
  buildExistingAudioReference,
  formatDateBadge,
  formatScanTimestamp,
  getCsvCategoryTab,
  getCsvPreviewItems,
  getMasjidSiteRecordedDate,
  getMasjidSiteSection,
  getMegaSection,
  getRssFeedTab,
  getExistingAudioMatch,
  getRssPreviewItems,
  getSourceScanItemDateToken,
  isValidHttpUrl,
  normalizeDateForMatch,
  sortItemsByRecordedDateDesc,
} from "./utils";

const REVIEW_READY_PROVIDERS = new Set<Source["provider"]>(["masjid-site", "mega-drive", "mixlr"]);
const RERUNABLE_PROVIDERS = REVIEW_READY_PROVIDERS;

const canQueueScanItem = (
  provider: Source["provider"],
  item: SourceScanItem,
  queuedIds: Set<string>,
) => {
  const queueId = `${provider}:${item.id}`;

  if (queuedIds.has(queueId)) {
    return false;
  }

  if (item.state === "new") {
    return true;
  }

  return item.state === "duplicate" && RERUNABLE_PROVIDERS.has(provider);
};

const resolveSourceTab = (sourceView: SourceMonitorProps["sourceView"]) => {
  if (sourceView === "existing") {
    return "existing";
  }

  if (sourceView === "new") {
    return "new";
  }

  return "review";
};

export function useSourceMonitor({
  onSendToReview,
  queuedItemIds = [],
  sourceView = "review",
  onScanSnapshotChange,
  onRegisterRunScan,
}: SourceMonitorProps) {
  const hasAutoScannedExistingRef = useRef(false);
  const [scanResults, setScanResults] = useState<SourceScanSummary[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [lastScanLabel, setLastScanLabel] = useState<string | null>(null);
  const [activeSourceTab, setActiveSourceTab] = useState(resolveSourceTab(sourceView));

  useEffect(() => {
    setActiveSourceTab(resolveSourceTab(sourceView));
  }, [sourceView]);
  const [editingExistingSources, setEditingExistingSources] = useState(false);
  const [isExistingAudioScanning, setIsExistingAudioScanning] = useState(false);
  const [existingAudioResults, setExistingAudioResults] = useState<ExistingAudioScanResult[]>([]);
  const [existingAudioScanNotice, setExistingAudioScanNotice] = useState<string | null>(null);
  const [existingAudioLastScanLabel, setExistingAudioLastScanLabel] = useState<string | null>(null);
  const [existingAudioCsvEnabled, setExistingAudioCsvEnabled] = useState(true);
  const [existingAudioCsvUrl, setExistingAudioCsvUrl] = useState(EXISTING_AUDIO_CSV_DEFAULT_URL);
  const [existingAudioLookback, setExistingAudioLookback] = useState("15");
  const [existingAudioFeeds, setExistingAudioFeeds] = useState(DEFAULT_RSS_FEEDS);
  const [selectedRssFeedTab, setSelectedRssFeedTab] = useState<RssFeedTabId>("morning");
  const [selectedCsvCategoryTab, setSelectedCsvCategoryTab] = useState<CsvCategoryTabId>("morning");
  const [selectedMasjidSiteSection, setSelectedMasjidSiteSection] = useState<MasjidSiteSectionLabel>("Fajr");
  const [masjidSiteLookbackDays, setMasjidSiteLookbackDays] = useState("5");
  const [selectedMasjidSiteDate, setSelectedMasjidSiteDate] = useState<string>("all");
  const [liveMasjidLookbackDays, setLiveMasjidLookbackDays] = useState("7");
  const [selectedLiveMasjidDate, setSelectedLiveMasjidDate] = useState<string>("all");
  const [selectedMegaSection, setSelectedMegaSection] = useState<string>("all");
  const [megaLookbackDays, setMegaLookbackDays] = useState("7");
  const [megaLookbackWeeks, setMegaLookbackWeeks] = useState("4");
  const [megaLimitMode, setMegaLimitMode] = useState<"items" | "days">("items");
  const [megaItemLimit, setMegaItemLimit] = useState("5");
  const [megaFolderLinks, setMegaFolderLinks] = useState<MegaFolderLink[]>(() => readMegaFolderLinks());
  const [editingMegaLinks, setEditingMegaLinks] = useState(false);
  const [newSourceFilter, setNewSourceFilter] = useState<string>("all");
  const [existingSourceFilter, setExistingSourceFilter] = useState<string>("all");
  const existingAudioReference = useMemo(
    () => buildExistingAudioReference(existingAudioResults),
    [existingAudioResults],
  );
  const existingMatchRecords = existingAudioReference.matchRecords;
  const existingCsvLatestDate = existingAudioReference.latestCsvDate;
  const matchedScanResults = useMemo(
    () =>
      scanResults.map((result) => ({
        ...result,
        items: result.items.map((item) => {
          const matchOutcome = getExistingAudioMatch(item, existingMatchRecords);

          return {
            ...item,
            state: matchOutcome.matched ? "duplicate" as const : "new" as const,
            matchReason: matchOutcome.reason,
          };
        }),
      })),
    [existingMatchRecords, scanResults],
  );
  const liveMasjidAvailableDates = useMemo(() => {
    const liveMasjidResult = matchedScanResults.find(result => result.provider === "livemasjid");

    if (!liveMasjidResult) {
      return [];
    }

    return Array.from(
      new Set(
        liveMasjidResult.items
          .map(item => normalizeDateForMatch(item.recordedAt))
          .filter((value): value is string => Boolean(value)),
      ),
    ).sort((left, right) => right.localeCompare(left));
  }, [matchedScanResults]);
  const masjidSiteAvailableDates = useMemo(() => {
    const masjidSiteResult = matchedScanResults.find((result) => result.provider === "masjid-site");

    if (!masjidSiteResult) {
      return [];
    }

    return Array.from(
      new Set(
        masjidSiteResult.items
          .filter((item) => getMasjidSiteSection(item) === selectedMasjidSiteSection)
          .map((item) => getMasjidSiteRecordedDate(item))
          .filter((value): value is string => Boolean(value)),
      ),
    ).sort((left, right) => right.localeCompare(left));
  }, [matchedScanResults, selectedMasjidSiteSection]);
  const scopedMasjidSiteDates = useMemo(
    () => masjidSiteAvailableDates.slice(0, Number(masjidSiteLookbackDays)),
    [masjidSiteAvailableDates, masjidSiteLookbackDays],
  );
  const masjidSiteSectionCounts = useMemo(() => {
    const masjidSiteResult = matchedScanResults.find((result) => result.provider === "masjid-site");

    return new Map(
      MASJID_SITE_SECTION_LABELS.map((label) => [
        label,
        masjidSiteResult?.items.filter((item) => getMasjidSiteSection(item) === label).length ?? 0,
      ]),
    );
  }, [matchedScanResults]);
  const scopedLiveMasjidDates = useMemo(
    () => liveMasjidAvailableDates.slice(0, Number(liveMasjidLookbackDays)),
    [liveMasjidAvailableDates, liveMasjidLookbackDays],
  );
  const megaSectionCounts = useMemo(() => {
    const megaResult = matchedScanResults.find((result) => result.provider === "mega-drive");
    const counts = new Map<string, number>();

    megaResult?.items.forEach((item) => {
      const section = getMegaSection(item);
      counts.set(section, (counts.get(section) ?? 0) + 1);
    });

    return new Map(
      [...counts.entries()].sort(([leftLabel], [rightLabel]) => {
        const leftPriority = MEGA_SECTION_PRIORITY.indexOf(leftLabel as (typeof MEGA_SECTION_PRIORITY)[number]);
        const rightPriority = MEGA_SECTION_PRIORITY.indexOf(rightLabel as (typeof MEGA_SECTION_PRIORITY)[number]);

        return (leftPriority === -1 ? 999 : leftPriority) - (rightPriority === -1 ? 999 : rightPriority)
          || leftLabel.localeCompare(rightLabel);
      }),
    );
  }, [matchedScanResults]);
  const displayScanResults = useMemo(
    () =>
      matchedScanResults.map((result) => {
        if (result.provider === "masjid-site") {
          const itemsWithinSection = result.items.filter(
            (item) => getMasjidSiteSection(item) === selectedMasjidSiteSection,
          );
          const itemsWithinLookback = sortItemsByRecordedDateDesc(itemsWithinSection.filter((item) => {
            const recordedDate = getMasjidSiteRecordedDate(item);
            return recordedDate ? scopedMasjidSiteDates.includes(recordedDate) : true;
          }), getMasjidSiteRecordedDate);
          const items = selectedMasjidSiteDate === "all"
            ? itemsWithinLookback
            : sortItemsByRecordedDateDesc(
                itemsWithinLookback.filter(
                  (item) => getMasjidSiteRecordedDate(item) === selectedMasjidSiteDate,
                ),
                getMasjidSiteRecordedDate,
              );

          return {
            ...result,
            items,
            message:
              items.length > 0
                ? `Showing ${items.length} ${selectedMasjidSiteSection} item${items.length === 1 ? "" : "s"} from the selected lookback${selectedMasjidSiteDate !== "all" ? ` for Last ${scopedMasjidSiteDates.indexOf(selectedMasjidSiteDate) + 1}` : ""}.`
                : `No ${selectedMasjidSiteSection} items were found for the selected lookback window.`,
          };
        }

        if (result.provider === "mega-drive") {
          const sectionFiltered = selectedMegaSection === "all"
            ? result.items
            : result.items.filter((item) => getMegaSection(item) === selectedMegaSection);

          const noLookbackSections = ["Special", "Jalsa", "all"];
          const skipLookback = noLookbackSections.includes(selectedMegaSection);
          const isWeeklySection = ["Jumuah", "Shubguzari"].includes(selectedMegaSection);

          let items = sectionFiltered;

          if (megaLimitMode === "days" && !skipLookback) {
            if (isWeeklySection && megaLookbackWeeks !== "all") {
              const cutoff = new Date();
              cutoff.setDate(cutoff.getDate() - (Number(megaLookbackWeeks) * 7));
              const cutoffStr = cutoff.toISOString().slice(0, 10);
              items = sectionFiltered.filter((item) => {
                const date = normalizeDateForMatch(item.recordedAt) ?? normalizeDateForMatch(item.title);
                return date ? date >= cutoffStr : true;
              });
            } else if (!isWeeklySection && megaLookbackDays !== "all") {
              const cutoff = new Date();
              cutoff.setDate(cutoff.getDate() - Number(megaLookbackDays));
              const cutoffStr = cutoff.toISOString().slice(0, 10);
              items = sectionFiltered.filter((item) => {
                const date = normalizeDateForMatch(item.recordedAt) ?? normalizeDateForMatch(item.title);
                return date ? date >= cutoffStr : true;
              });
            }
          } else if (megaLimitMode === "items" && !skipLookback && megaItemLimit !== "all") {
            items = sectionFiltered.slice(0, Number(megaItemLimit));
          }

          const sectionLabel = selectedMegaSection === "all" ? "All sections" : selectedMegaSection;
          const filterLabel = skipLookback
            ? ""
            : megaLimitMode === "items" && megaItemLimit !== "all"
              ? ` (last ${megaItemLimit})`
              : megaLimitMode === "days" && isWeeklySection && megaLookbackWeeks !== "all"
                ? ` (last ${megaLookbackWeeks} week${megaLookbackWeeks === "1" ? "" : "s"})`
                : megaLimitMode === "days" && !isWeeklySection && megaLookbackDays !== "all"
                  ? ` (last ${megaLookbackDays} day${megaLookbackDays === "1" ? "" : "s"})`
                  : "";

          return {
            ...result,
            items,
            message:
              items.length > 0
                ? `${sectionLabel} — ${items.length} item${items.length === 1 ? "" : "s"}${filterLabel}`
                : `No items found for ${sectionLabel}${filterLabel}.`,
          };
        }

        if (result.provider !== "livemasjid") {
          return result;
        }

        const itemsWithinLookback = result.items.filter((item) => {
          const recordedDate = normalizeDateForMatch(item.recordedAt);

          return recordedDate ? scopedLiveMasjidDates.includes(recordedDate) : false;
        });
        const items = selectedLiveMasjidDate === "all"
          ? itemsWithinLookback
          : itemsWithinLookback.filter(item => normalizeDateForMatch(item.recordedAt) === selectedLiveMasjidDate);

        return {
          ...result,
          items,
          message:
            items.length > 0
              ? `Showing ${items.length} Live Masjid item${items.length === 1 ? "" : "s"} from the latest ${liveMasjidLookbackDays} day${liveMasjidLookbackDays === "1" ? "" : "s"}${selectedLiveMasjidDate !== "all" ? ` for ${formatDateBadge(selectedLiveMasjidDate)}` : ""}.`
              : `No Live Masjid items were found for the selected ${selectedLiveMasjidDate === "all" ? "day range" : "date filter"}.`,
        };
      }),
    [
      liveMasjidLookbackDays,
      matchedScanResults,
      selectedMegaSection,
      megaLookbackDays,
      megaLookbackWeeks,
      megaLimitMode,
      megaItemLimit,
      scopedLiveMasjidDates,
      scopedMasjidSiteDates,
      selectedLiveMasjidDate,
      selectedMasjidSiteDate,
      selectedMasjidSiteSection,
    ],
  );
  const visibleNewSources = useMemo(
    () =>
      DASHBOARD_SOURCES.filter(
        (source) => newSourceFilter === "all" || source.provider === newSourceFilter,
      ),
    [newSourceFilter],
  );
  const scanResultsByProvider = useMemo(
    () => new Map(displayScanResults.map(result => [result.provider, result])),
    [displayScanResults],
  );
  const totalScanItems = useMemo(
    () => displayScanResults.reduce((total, result) => total + result.items.length, 0),
    [displayScanResults],
  );
  const queuedPipelineItemIds = useMemo(
    () => new Set(queuedItemIds.map(id => String(id))),
    [queuedItemIds],
  );
  const reviewScanResults = useMemo(
    () =>
      matchedScanResults
        .filter((result) => REVIEW_READY_PROVIDERS.has(result.provider))
        .map((result) => ({
          ...result,
          items: result.items.filter((item) => {
            const queueId = `${result.provider}:${item.id}`;
            return item.state === "new" && !queuedPipelineItemIds.has(queueId);
          }),
        }))
        .filter((result) => result.items.length > 0),
    [matchedScanResults, queuedPipelineItemIds],
  );
  const getReviewDateReference = useCallback(
    (item: SourceScanItem) => {
      const itemDate = getSourceScanItemDateToken(item);

      if (!itemDate || !existingCsvLatestDate) {
        return undefined;
      }

      return itemDate <= existingCsvLatestDate ? "before-csv-ref" as const : "after-csv-ref" as const;
    },
    [existingCsvLatestDate],
  );
  const reviewTotalItems = useMemo(
    () => reviewScanResults.reduce((total, result) => total + result.items.length, 0),
    [reviewScanResults],
  );
  const selectableQueueItems = useMemo(
    () =>
      displayScanResults.flatMap((result) =>
        result.items
          .filter((item) => canQueueScanItem(result.provider, item, queuedPipelineItemIds))
          .map((item) => ({
            queueId: `${result.provider}:${item.id}`,
            result,
            item,
          })),
      ),
    [displayScanResults, queuedPipelineItemIds],
  );
  const [selectedQueueIds, setSelectedQueueIds] = useState<string[]>([]);
  const [sourcePreviewItem, setSourcePreviewItem] = useState<SourcePreviewItem | null>(null);
  const selectedQueueIdSet = useMemo(
    () => new Set(selectedQueueIds),
    [selectedQueueIds],
  );
  const hasSelectedQueueItems = selectedQueueIds.length > 0;
  const queueableItems = useMemo(
    () => selectableQueueItems.filter((entry) => !queuedPipelineItemIds.has(entry.queueId)),
    [queuedPipelineItemIds, selectableQueueItems],
  );
  const reviewQueueableItems = useMemo(
    () =>
      reviewScanResults.flatMap((result) =>
        result.items.map((item) => ({
          queueId: `${result.provider}:${item.id}`,
          result,
          item,
        })),
      ),
    [reviewScanResults],
  );

  useEffect(() => {
    persistMegaFolderLinks(megaFolderLinks);
  }, [megaFolderLinks]);

  const updateMegaFolderLink = useCallback((section: string, shareUrl: string) => {
    setMegaFolderLinks((current) =>
      current.map((folder) => (folder.section === section ? { ...folder, shareUrl } : folder)),
    );
  }, []);

  const runScan = useCallback(async () => {
    try {
      setIsScanning(true);
      setScanError(null);
      setScanNotice("Scanning Masjid Site, Mega Drive, Mixlr, and Live Masjid...");
      const results = await scanConfiguredAudioSources({
        limit: 30,
        liveMasjidLimit: 80,
        megaFolderLinks,
      });
      setScanResults(results);
      const completedAt = new Date();
      const formattedCompletedAt = formatScanTimestamp(completedAt.toISOString());
      const loadedItems = results.reduce((total, result) => total + result.items.length, 0);

      setLastScanLabel(formattedCompletedAt);
      setScanNotice(`Scan completed at ${formattedCompletedAt}`);
      toast.success("Audio sources scan completed", {
        description: `${loadedItems} result${loadedItems === 1 ? "" : "s"} loaded across ${results.length} sources.`,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to scan audio sources.";
      setScanError(message);
      setScanNotice("Scan failed. Please try again.");
      toast.error("Audio sources scan failed", {
        description: message,
      });
    } finally {
      setIsScanning(false);
    }
  }, [megaFolderLinks]);

  const scrollToSourceResults = (provider?: Source["provider"]) => {
    if (!provider) {
      return;
    }

    document.getElementById(`source-results-${provider}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const openSourceLink = (url?: string) => {
    if (!url) {
      return;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  };

  const createPendingAudioItem = (result: SourceScanSummary, item: SourceScanItem): AudioItem => ({
    id: `${result.provider}:${item.id}`,
    title: item.title,
    source: result.sourceName,
    duration: item.duration ?? "—",
    size: item.size ?? "—",
    detectedTime: item.recordedAt ? `Recorded ${item.recordedAt}` : `Scanned ${formatScanTimestamp(result.scannedAt)}`,
    status: "pending",
    audioUrl: item.audioUrl,
  });
  const toggleQueueSelection = (queueId: string, checked: boolean) => {
    setSelectedQueueIds((current) => {
      if (checked) {
        return current.includes(queueId) ? current : [...current, queueId];
      }

      return current.filter(id => id !== queueId);
    });
  };
  const selectAllNewItems = () => {
    setSelectedQueueIds(queueableItems.map((entry) => entry.queueId));
  };
  const selectAllReviewItems = () => {
    setSelectedQueueIds(reviewQueueableItems.map(entry => entry.queueId));
  };
  const clearSelectedNewItems = () => {
    setSelectedQueueIds([]);
  };
  const openSourcePreview = (result: SourceScanSummary, item: SourceScanItem) => {
    setSourcePreviewItem({
      title: item.title,
      audioUrl: item.audioUrl,
      source: result.sourceName,
      duration: item.duration,
    });
  };
  const sendSelectedToReview = (queueIds: string[]) => {
    if (!onSendToReview || queueIds.length === 0) {
      return;
    }

    const selectedEntries = selectableQueueItems.filter(
      (entry) => queueIds.includes(entry.queueId) && !queuedPipelineItemIds.has(entry.queueId),
    );
    const itemsToQueue = selectedEntries.map((entry) => createPendingAudioItem(entry.result, entry.item));
    const rerunCount = selectedEntries.filter((entry) => entry.item.state === "duplicate").length;

    if (itemsToQueue.length === 0) {
      toast.info("No audio selected", {
        description: "Choose at least one item that is not already in the pipeline.",
      });
      return;
    }

    void onSendToReview(itemsToQueue);
    setSelectedQueueIds((current) => current.filter((id) => !queueIds.includes(id)));

    if (rerunCount > 0) {
      toast.info("Rerun queued", {
        description: `${rerunCount} matched item${rerunCount === 1 ? "" : "s"} sent for reprocessing.`,
      });
    }
  };

  const sendSingleToReview = (queueId: string) => {
    sendSelectedToReview([queueId]);
  };

  const isQueueSelectableItem = useCallback(
    (provider: Source["provider"], item: SourceScanItem) =>
      canQueueScanItem(provider, item, queuedPipelineItemIds),
    [queuedPipelineItemIds],
  );

  const toggleExistingAudioFeed = (id: string, enabled: boolean) => {
    setExistingAudioFeeds(current =>
      current.map(feed => (feed.id === id ? { ...feed, enabled } : feed)),
    );
  };

  const updateExistingAudioFeed = (id: string, key: "category" | "url", value: string) => {
    setExistingAudioFeeds(current =>
      current.map(feed => (feed.id === id ? { ...feed, [key]: value } : feed)),
    );
  };

  const addExistingAudioFeed = () => {
    const nextNumber = existingAudioFeeds.length + 1;

    setExistingAudioFeeds(current => [
      ...current,
      {
        id: `custom-feed-${Date.now()}`,
        category: `Custom Feed ${nextNumber}`,
        url: "",
        enabled: true,
      },
    ]);
    setSelectedRssFeedTab("other");
    setEditingExistingSources(true);
  };

  const removeExistingAudioFeed = (id: string) => {
    setExistingAudioFeeds(current => current.filter(feed => feed.id !== id));
    setExistingAudioResults(current => current.filter(result => result.id !== id));
  };

  const scanExistingAudios = useCallback(async ({ showToast = true }: { showToast?: boolean } = {}) => {
    const lookbackCount = Number(existingAudioLookback);
    const results: ExistingAudioScanResult[] = [];

    try {
      setIsExistingAudioScanning(true);
      setExistingAudioScanNotice("Scanning configured CSV and RSS sources...");

      if (existingAudioCsvEnabled) {
        if (!isValidHttpUrl(existingAudioCsvUrl)) {
          results.push({
            id: "csv-source",
            label: "CSV Source",
            type: "csv",
            url: existingAudioCsvUrl,
            status: "error",
            message: "Enter a valid CSV URL before scanning.",
            items: [],
          });
        } else {
          try {
            const response = await fetch(existingAudioCsvUrl);

            if (!response.ok) {
              throw new Error(`Request failed with status ${response.status}`);
            }

            const csvContent = await response.text();
            const items = getCsvPreviewItems(csvContent);

            results.push({
              id: "csv-source",
              label: "CSV Source",
              type: "csv",
              url: existingAudioCsvUrl,
              status: "success",
              message: `Loaded ${items.length} CSV row${items.length === 1 ? "" : "s"} across the published category list.`,
              items,
            });
          } catch (error) {
            const message = error instanceof Error ? error.message : "CSV scan failed";

            results.push({
              id: "csv-source",
              label: "CSV Source",
              type: "csv",
              url: existingAudioCsvUrl,
              status: "configured",
              message: `CSV source is configured, but the browser could not fetch it directly (${message}).`,
              items: [],
            });
          }
        }
      }

      const enabledFeeds = existingAudioFeeds.filter(feed => feed.enabled);

      for (const feed of enabledFeeds) {
        if (!isValidHttpUrl(feed.url)) {
          results.push({
            id: feed.id,
            label: feed.category,
            type: "rss",
            url: feed.url,
            status: "error",
            message: "Enter a valid RSS URL before scanning.",
            items: [],
          });
          continue;
        }

        try {
          const response = await fetch(feed.url);

          if (!response.ok) {
            throw new Error(`Request failed with status ${response.status}`);
          }

          const rssContent = await response.text();
          const items = getRssPreviewItems(rssContent, lookbackCount).map(item => ({
            ...item,
            category: feed.category,
          }));

          results.push({
            id: feed.id,
            label: feed.category,
            type: "rss",
            url: feed.url,
            status: items.length > 0 ? "success" : "configured",
            message:
              items.length > 0
                ? `Loaded ${items.length} feed item${items.length === 1 ? "" : "s"} from the latest ${lookbackCount} entries.`
                : `Feed is configured, but no RSS items were parsed from the latest ${lookbackCount} entries.`,
            items,
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "RSS scan failed";

          results.push({
            id: feed.id,
            label: feed.category,
            type: "rss",
            url: feed.url,
            status: "configured",
            message: `Feed is configured for the last ${lookbackCount} entries, but the browser could not fetch it directly (${message}).`,
            items: [],
          });
        }
      }

      setExistingAudioResults(results);
      const completedAt = new Date();
      const formattedCompletedAt = formatScanTimestamp(completedAt.toISOString());

      setExistingAudioLastScanLabel(formattedCompletedAt);
      setExistingAudioScanNotice(`Existing sources checked at ${formattedCompletedAt}`);

      if (showToast) {
        toast.success("Existing audio sources checked", {
          description: `${results.length} source${results.length === 1 ? "" : "s"} processed and compared against the latest scan.`,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to scan existing audio sources.";
      setExistingAudioScanNotice("Existing audio scan failed. Please try again.");

      if (showToast) {
        toast.error("Existing audio scan failed", {
          description: message,
        });
      }
    } finally {
      setIsExistingAudioScanning(false);
    }
  }, [existingAudioCsvEnabled, existingAudioCsvUrl, existingAudioFeeds, existingAudioLookback]);

  const existingAudioResultsById = useMemo(
    () => new Map(existingAudioResults.map(result => [result.id, result])),
    [existingAudioResults],
  );

  useEffect(() => {
    void runScan();
  }, [runScan]);

  useEffect(() => {
    if (hasAutoScannedExistingRef.current) {
      return;
    }

    hasAutoScannedExistingRef.current = true;
    void scanExistingAudios({ showToast: false });
  }, [scanExistingAudios]);

  useEffect(() => {
    if (selectedLiveMasjidDate === "all") {
      return;
    }

    if (!scopedLiveMasjidDates.includes(selectedLiveMasjidDate)) {
      setSelectedLiveMasjidDate("all");
    }
  }, [scopedLiveMasjidDates, selectedLiveMasjidDate]);

  useEffect(() => {
    if ((masjidSiteSectionCounts.get(selectedMasjidSiteSection) ?? 0) > 0) {
      return;
    }

    const nextSection = MASJID_SITE_SECTION_LABELS.find(
      (label) => (masjidSiteSectionCounts.get(label) ?? 0) > 0,
    );

    if (nextSection) {
      setSelectedMasjidSiteSection(nextSection);
    }
  }, [masjidSiteSectionCounts, selectedMasjidSiteSection]);

  useEffect(() => {
    if (selectedMasjidSiteDate === "all") {
      return;
    }

    if (!scopedMasjidSiteDates.includes(selectedMasjidSiteDate)) {
      setSelectedMasjidSiteDate("all");
    }
  }, [scopedMasjidSiteDates, selectedMasjidSiteDate]);

  useEffect(() => {
    if (selectedMegaSection === "all") {
      return;
    }

    if (!megaSectionCounts.has(selectedMegaSection)) {
      setSelectedMegaSection("all");
    }
  }, [megaSectionCounts, selectedMegaSection]);

  useEffect(() => {
    const validQueueIds = new Set(
      selectableQueueItems
        .map((entry) => entry.queueId)
        .filter((queueId) => !queuedPipelineItemIds.has(queueId)),
    );

    setSelectedQueueIds((current) => current.filter((queueId) => validQueueIds.has(queueId)));
  }, [queuedPipelineItemIds, selectableQueueItems]);

  const csvExistingAudioResult = existingAudioResultsById.get("csv-source");
  const hasVisibleExistingCsvBlock = existingSourceFilter === "all" || existingSourceFilter === "csv";
  const hasVisibleExistingRssBlock = existingSourceFilter === "all" || existingSourceFilter === "rss";
  const enabledExistingFeeds = existingAudioFeeds.filter((feed) => feed.enabled);
  const existingRssPreviewCount = enabledExistingFeeds.reduce(
    (total, feed) => total + (existingAudioResultsById.get(feed.id)?.items.length ?? 0),
    0,
  );
  const existingRssResultCount = enabledExistingFeeds.filter((feed) => existingAudioResultsById.has(feed.id)).length;

  const rssFeedTabCounts = useMemo(() => {
    const counts = new Map<RssFeedTabId, { total: number; enabled: number }>();

    RSS_FEED_TABS.forEach((tab) => counts.set(tab.id, { total: 0, enabled: 0 }));
    existingAudioFeeds.forEach((feed) => {
      const tabId = getRssFeedTab(feed);
      const current = counts.get(tabId) ?? { total: 0, enabled: 0 };
      counts.set(tabId, {
        total: current.total + 1,
        enabled: current.enabled + (feed.enabled ? 1 : 0),
      });
    });

    return counts;
  }, [existingAudioFeeds]);

  const getRssFeedTabCounts = (tabId: RssFeedTabId) =>
    rssFeedTabCounts.get(tabId) ?? { total: 0, enabled: 0 };

  const visibleRssFeedsForTab = useMemo(
    () => existingAudioFeeds.filter((feed) => getRssFeedTab(feed) === selectedRssFeedTab),
    [existingAudioFeeds, selectedRssFeedTab],
  );

  useEffect(() => {
    if ((rssFeedTabCounts.get(selectedRssFeedTab)?.total ?? 0) > 0) {
      return;
    }

    const nextTab = RSS_FEED_TABS.find((tab) => (rssFeedTabCounts.get(tab.id)?.total ?? 0) > 0);

    if (nextTab) {
      setSelectedRssFeedTab(nextTab.id);
    }
  }, [rssFeedTabCounts, selectedRssFeedTab]);

  const csvCategoryTabCounts = useMemo(() => {
    const counts = new Map<CsvCategoryTabId, number>();

    CSV_CATEGORY_TABS.forEach((tab) => counts.set(tab.id, 0));
    (csvExistingAudioResult?.items ?? []).forEach((item) => {
      const tabId = getCsvCategoryTab(item.category);
      counts.set(tabId, (counts.get(tabId) ?? 0) + 1);
    });

    return counts;
  }, [csvExistingAudioResult?.items]);

  const getCsvCategoryTabCount = (tabId: CsvCategoryTabId) => csvCategoryTabCounts.get(tabId) ?? 0;

  const visibleCsvItemsForTab = useMemo(
    () =>
      (csvExistingAudioResult?.items ?? [])
        .filter((item) => getCsvCategoryTab(item.category) === selectedCsvCategoryTab)
        .sort((left, right) => (right.date ?? "").localeCompare(left.date ?? ""))
        .slice(0, 60),
    [csvExistingAudioResult?.items, selectedCsvCategoryTab],
  );

  useEffect(() => {
    if ((csvCategoryTabCounts.get(selectedCsvCategoryTab) ?? 0) > 0) {
      return;
    }

    const nextTab = CSV_CATEGORY_TABS.find((tab) => (csvCategoryTabCounts.get(tab.id) ?? 0) > 0);

    if (nextTab) {
      setSelectedCsvCategoryTab(nextTab.id);
    }
  }, [csvCategoryTabCounts, selectedCsvCategoryTab]);

  useEffect(() => {
    if (!onScanSnapshotChange) {
      return;
    }

    const existingMatchCounts: Record<string, number> = {};
    let newSourceCount = 0;

    matchedScanResults.forEach((result) => {
      const duplicateCount = result.items.filter((item) => item.state === "duplicate").length;
      const newCount = result.items.filter((item) => item.state === "new").length;
      existingMatchCounts[result.provider] = duplicateCount;
      newSourceCount += newCount;
    });

    onScanSnapshotChange({
      scanResults: matchedScanResults,
      lastScanLabel,
      existingMatchCounts,
      newSourceCount,
      reviewSourceCount: reviewTotalItems,
      csvItemCount: csvExistingAudioResult?.items.length ?? 0,
      rssItemCount: existingRssPreviewCount,
      enabledRssFeedCount: enabledExistingFeeds.length,
      isScanning,
      lastScanError: scanError,
    });
  }, [
    csvExistingAudioResult?.items.length,
    enabledExistingFeeds.length,
    existingRssPreviewCount,
    isScanning,
    lastScanLabel,
    matchedScanResults,
    onScanSnapshotChange,
    reviewTotalItems,
    scanError,
  ]);

  useEffect(() => {
    onRegisterRunScan?.(runScan);
  }, [onRegisterRunScan, runScan]);

  const existingSummaryCards = useMemo<ExistingSummaryCard[]>(
    () => [
      {
        id: "csv" as const,
        visible: existingSourceFilter === "all" || existingSourceFilter === "csv",
        name: "Sheets (CSV)",
        detail: existingAudioCsvUrl.replace(/^https?:\/\//, ""),
        icon: "globe" as const,
        enabled: existingAudioCsvEnabled,
        resultCount: csvExistingAudioResult?.items.length ?? 0,
        statusLabel: csvExistingAudioResult ? "Scan ready" : "Ready to scan",
        resultMessage:
          csvExistingAudioResult?.message ??
          (existingAudioCsvEnabled
            ? "Use the published sheet as an existing-audio check source."
            : "CSV source is off. Turn it on to expand and scan this section."),
        metaLabel: "Published sheet",
      },
      {
        id: "rss" as const,
        visible: existingSourceFilter === "all" || existingSourceFilter === "rss",
        name: "Podcast (RSS)",
        detail: `${enabledExistingFeeds.length} enabled feed${enabledExistingFeeds.length === 1 ? "" : "s"}`,
        icon: "radio" as const,
        enabled: enabledExistingFeeds.length > 0,
        resultCount: existingRssPreviewCount,
        statusLabel: existingRssResultCount > 0 ? "Scan ready" : "Ready to scan",
        resultMessage:
          existingRssResultCount > 0
            ? `Preview loaded across ${existingRssResultCount} feed${existingRssResultCount === 1 ? "" : "s"}.`
            : "Turn feed categories on or off for existing-audio checks.",
        metaLabel: `Lookback ${existingAudioLookback}`,
      },
    ],
    [
      csvExistingAudioResult,
      enabledExistingFeeds.length,
      existingAudioCsvEnabled,
      existingAudioCsvUrl,
      existingAudioLookback,
      existingRssPreviewCount,
      existingRssResultCount,
      existingSourceFilter,
    ],
  );
  const clearCsvExistingAudioResult = () => {
    setExistingAudioResults(current => current.filter(result => result.id !== "csv-source"));
    toast.success("CSV preview cleared");
  };
  const clearRssExistingAudioResult = (feedId: string) => {
    setExistingAudioResults(current => current.filter(result => result.id !== feedId));
    toast.success("RSS preview cleared");
  };

  const scrollToExistingBlock = (blockId: "csv" | "rss") => {
    document.getElementById(`existing-source-${blockId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return {
    activeSourceTab,
    setActiveSourceTab,
    lastScanLabel,
    runScan,
    isScanning,
    scanNotice,
    scanError,
    newSourceFilter,
    setNewSourceFilter,
    displayScanResults,
    reviewScanResults,
    existingCsvLatestDate,
    getReviewDateReference,
    matchedScanResults,
    visibleNewSources,
    scanResultsByProvider,
    totalScanItems,
    reviewTotalItems,
    selectedQueueIds,
    selectedQueueIdSet,
    hasSelectedQueueItems,
    queueableItems,
    reviewQueueableItems,
    queuedPipelineItemIds,
    isQueueSelectableItem,
    toggleQueueSelection,
    selectAllNewItems,
    selectAllReviewItems,
    clearSelectedNewItems,
    sendSelectedToReview,
    sendSingleToReview,
    openSourcePreview,
    sourcePreviewItem,
    setSourcePreviewItem,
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
    existingAudioFeeds,
    existingAudioResultsById,
    toggleExistingAudioFeed,
    updateExistingAudioFeed,
    removeExistingAudioFeed,
    clearRssExistingAudioResult,
    selectedRssFeedTab,
    setSelectedRssFeedTab,
    rssFeedTabCounts,
    getRssFeedTabCounts,
    visibleRssFeedsForTab,
    selectedCsvCategoryTab,
    setSelectedCsvCategoryTab,
    getCsvCategoryTabCount,
    visibleCsvItemsForTab,
  };
}

export type SourceMonitorViewModel = ReturnType<typeof useSourceMonitor>;
