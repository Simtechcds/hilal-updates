import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@/components/ui/sonner";
import {
  persistExistingAudioScanCache,
  readCachedExistingAudioFeeds,
  readCachedExistingAudioResults,
} from "@/lib/source-scan-cache";
import { EXISTING_AUDIO_CSV_DEFAULT_URL, type CsvCategoryTabId, type RssFeedTabId } from "../constants";
import type { ExistingAudioScanResult, ExistingSummaryCard } from "../types";
import { formatScanTimestamp } from "../utils";
import { scanExistingAudioSources } from "../scan-actions";
import { runWhenIdle } from "@/lib/run-when-idle";
import { useCsvMonitorState } from "./use-csv-monitor-state";
import { useRssMonitorState } from "./use-rss-monitor-state";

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
  const skipInitialCatalogueWriteRef = useRef(true);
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

      const formattedCompletedAt = formatScanTimestamp(new Date().toISOString());
      startTransition(() => {
        setExistingAudioResults(results);
        setExistingAudioLastScanLabel(formattedCompletedAt);
      });
      const failed = results.filter((result) => result.status === "error");
      if (failed.length > 0) {
        const labels = failed.map((result) =>
          result.type === "csv" ? "CSV sheet" : result.label,
        );
        const summary =
          labels.length === 1
            ? `${labels[0]} couldn't load`
            : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)} couldn't load`;
        setExistingAudioScanNotice(
          `${summary}. Retry so New badges stay accurate. Checked at ${formattedCompletedAt}.`,
        );
        if (showToast) {
          toast.error("Catalogue source failed", {
            description: "Refresh Existing sources before trusting New badges.",
          });
        }
      } else {
        setExistingAudioScanNotice(`Existing sources checked at ${formattedCompletedAt}`);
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
    if (skipInitialCatalogueWriteRef.current) {
      skipInitialCatalogueWriteRef.current = false;
      return;
    }
    return runWhenIdle(() => {
      persistExistingAudioScanCache({
        results: existingAudioResults,
        feeds: existingAudioFeeds,
      });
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

  const existingAudioResultsById = useMemo(
    () => new Map(existingAudioResults.map((result) => [result.id, result])),
    [existingAudioResults],
  );

  const {
    csvExistingAudioResult,
    csvCategoryTabCounts,
    getCsvCategoryTabCount,
    visibleCsvItemsForTab,
    clearCsvExistingAudioResult,
  } = useCsvMonitorState({
    existingAudioResultsById,
    selectedCsvCategoryTab,
    setSelectedCsvCategoryTab,
    existingCsvLookback,
    setExistingAudioResults,
  });

  const {
    toggleExistingAudioFeed,
    updateExistingAudioFeed,
    addExistingAudioFeed,
    removeExistingAudioFeed,
    clearRssExistingAudioResult,
    enabledExistingFeeds,
    existingRssPreviewCount,
    existingRssResultCount,
    rssFeedTabCounts,
    getRssFeedTabCounts,
    visibleRssFeedsForTab,
  } = useRssMonitorState({
    existingAudioFeeds,
    setExistingAudioFeeds,
    existingAudioResultsById,
    selectedRssFeedTab,
    setSelectedRssFeedTab,
    setEditingExistingSources,
    setExistingAudioResults,
  });

  const hasVisibleExistingCsvBlock = existingSourceFilter === "all" || existingSourceFilter === "csv";
  const hasVisibleExistingRssBlock = existingSourceFilter === "all" || existingSourceFilter === "rss";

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
