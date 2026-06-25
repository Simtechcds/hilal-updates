import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@/components/ui/sonner";
import {
  persistExistingAudioScanCache,
  readCachedExistingAudioFeeds,
  readCachedExistingAudioResults,
} from "@/lib/source-scan-cache";
import {
  CSV_CATEGORY_TABS,
  EXISTING_AUDIO_CSV_DEFAULT_URL,
  RSS_FEED_TABS,
  type CsvCategoryTabId,
  type RssFeedTabId,
} from "../constants";
import type { ExistingAudioScanResult, ExistingSummaryCard } from "../types";
import { formatScanTimestamp, getCsvCategoryTab, getRssFeedTab } from "../utils";
import { scanExistingAudioSources } from "../scan-actions";
import type { SourceFilterState } from "./use-source-filter-state";

type UseExistingAudioMonitorOptions = {
  existingSourceFilter: string;
  selectedRssFeedTab: RssFeedTabId;
  setSelectedRssFeedTab: (tab: RssFeedTabId) => void;
  selectedCsvCategoryTab: CsvCategoryTabId;
  setSelectedCsvCategoryTab: (tab: CsvCategoryTabId) => void;
  existingCsvLookback: string;
};

export const useExistingAudioMonitor = ({
  existingSourceFilter,
  selectedRssFeedTab,
  setSelectedRssFeedTab,
  selectedCsvCategoryTab,
  setSelectedCsvCategoryTab,
  existingCsvLookback,
}: UseExistingAudioMonitorOptions) => {
  const hasAutoScannedExistingRef = useRef(false);
  const existingScanInFlightRef = useRef(false);
  const [editingExistingSources, setEditingExistingSources] = useState(false);
  const [isExistingAudioScanning, setIsExistingAudioScanning] = useState(false);
  const [existingAudioResults, setExistingAudioResults] = useState<ExistingAudioScanResult[]>(
    () => readCachedExistingAudioResults(),
  );
  const [existingAudioScanNotice, setExistingAudioScanNotice] = useState<string | null>(null);
  const [existingAudioLastScanLabel, setExistingAudioLastScanLabel] = useState<string | null>(null);
  const [existingAudioCsvEnabled, setExistingAudioCsvEnabled] = useState(true);
  const [existingAudioCsvUrl, setExistingAudioCsvUrl] = useState(EXISTING_AUDIO_CSV_DEFAULT_URL);
  const [existingAudioLookback, setExistingAudioLookback] = useState("15");
  const [existingAudioFeeds, setExistingAudioFeeds] = useState(() => readCachedExistingAudioFeeds());

  const scanExistingAudios = useCallback(async ({ showToast = true }: { showToast?: boolean } = {}) => {
    if (existingScanInFlightRef.current) {
      return;
    }

    const lookbackCount = Number(existingAudioLookback);
    existingScanInFlightRef.current = true;

    try {
      setIsExistingAudioScanning(true);
      setExistingAudioScanNotice("Refreshing CSV and RSS — previous results stay visible until complete...");
      const results = await scanExistingAudioSources({
        existingAudioCsvEnabled,
        existingAudioCsvUrl,
        existingAudioFeeds,
        lookbackCount,
      });

      setExistingAudioResults(results);
      const formattedCompletedAt = formatScanTimestamp(new Date().toISOString());
      setExistingAudioLastScanLabel(formattedCompletedAt);
      setExistingAudioScanNotice(`Existing sources checked at ${formattedCompletedAt}`);
      persistExistingAudioScanCache({ results, feeds: existingAudioFeeds });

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
      existingScanInFlightRef.current = false;
      setIsExistingAudioScanning(false);
    }
  }, [existingAudioCsvEnabled, existingAudioCsvUrl, existingAudioFeeds, existingAudioLookback]);

  useEffect(() => {
    persistExistingAudioScanCache({
      results: existingAudioResults,
      feeds: existingAudioFeeds,
    });
  }, [existingAudioFeeds, existingAudioResults]);

  useEffect(() => {
    if (hasAutoScannedExistingRef.current) {
      return;
    }

    hasAutoScannedExistingRef.current = true;

    if (existingAudioResults.length > 0) {
      return;
    }

    void scanExistingAudios({ showToast: false });
  }, [existingAudioResults.length, scanExistingAudios]);

  const toggleExistingAudioFeed = (id: string, enabled: boolean) => {
    setExistingAudioFeeds((current) =>
      current.map((feed) => (feed.id === id ? { ...feed, enabled } : feed)),
    );
  };

  const updateExistingAudioFeed = (id: string, key: "category" | "url", value: string) => {
    setExistingAudioFeeds((current) =>
      current.map((feed) => (feed.id === id ? { ...feed, [key]: value } : feed)),
    );
  };

  const addExistingAudioFeed = () => {
    const nextNumber = existingAudioFeeds.length + 1;

    setExistingAudioFeeds((current) => [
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
    setExistingAudioFeeds((current) => current.filter((feed) => feed.id !== id));
    setExistingAudioResults((current) => current.filter((result) => result.id !== id));
  };

  const existingAudioResultsById = useMemo(
    () => new Map(existingAudioResults.map((result) => [result.id, result])),
    [existingAudioResults],
  );

  const csvExistingAudioResult = existingAudioResultsById.get("csv-source");
  const hasVisibleExistingCsvBlock = existingSourceFilter === "all" || existingSourceFilter === "csv";
  const hasVisibleExistingRssBlock = existingSourceFilter === "all" || existingSourceFilter === "rss";
  const enabledExistingFeeds = existingAudioFeeds.filter((feed) => feed.enabled);
  const existingRssPreviewCount = enabledExistingFeeds.reduce(
    (total, feed) => total + (existingAudioResultsById.get(feed.id)?.items.length ?? 0),
    0,
  );
  const existingRssResultCount = enabledExistingFeeds.filter((feed) =>
    existingAudioResultsById.has(feed.id),
  ).length;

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
  }, [rssFeedTabCounts, selectedRssFeedTab, setSelectedRssFeedTab]);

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
        .slice(0, Number(existingCsvLookback)),
    [csvExistingAudioResult?.items, existingCsvLookback, selectedCsvCategoryTab],
  );

  useEffect(() => {
    if ((csvCategoryTabCounts.get(selectedCsvCategoryTab) ?? 0) > 0) {
      return;
    }

    const nextTab = CSV_CATEGORY_TABS.find((tab) => (csvCategoryTabCounts.get(tab.id) ?? 0) > 0);
    if (nextTab) {
      setSelectedCsvCategoryTab(nextTab.id);
    }
  }, [csvCategoryTabCounts, selectedCsvCategoryTab, setSelectedCsvCategoryTab]);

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
    setExistingAudioResults((current) => current.filter((result) => result.id !== "csv-source"));
    toast.success("CSV preview cleared");
  };

  const clearRssExistingAudioResult = (feedId: string) => {
    setExistingAudioResults((current) => current.filter((result) => result.id !== feedId));
    toast.success("RSS preview cleared");
  };

  const scrollToExistingBlock = (blockId: "csv" | "rss") => {
    document.getElementById(`existing-source-${blockId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return {
    editingExistingSources,
    setEditingExistingSources,
    isExistingAudioScanning,
    existingAudioScanNotice,
    existingAudioLastScanLabel,
    existingAudioCsvEnabled,
    setExistingAudioCsvEnabled,
    existingAudioCsvUrl,
    setExistingAudioCsvUrl,
    existingAudioLookback,
    setExistingAudioLookback,
    existingAudioFeeds,
    existingAudioResultsById,
    csvExistingAudioResult,
    existingRssPreviewCount,
    enabledExistingFeeds,
    hasVisibleExistingCsvBlock,
    hasVisibleExistingRssBlock,
    existingSummaryCards,
    scanExistingAudios,
    toggleExistingAudioFeed,
    updateExistingAudioFeed,
    addExistingAudioFeed,
    removeExistingAudioFeed,
    clearCsvExistingAudioResult,
    clearRssExistingAudioResult,
    scrollToExistingBlock,
    rssFeedTabCounts,
    getRssFeedTabCounts,
    visibleRssFeedsForTab,
    getCsvCategoryTabCount,
    visibleCsvItemsForTab,
    existingAudioResults,
  };
};
