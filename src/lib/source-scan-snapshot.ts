import type { SourceScanSummary } from "@/lib/audio-sources/index";
import { sourceLectureKey } from "@/lib/audio-sources/shared";
import {
  REVIEW_READY_PROVIDERS,
  createPendingAudioItem,
} from "@/components/dashboard/source-monitor/queue-helpers";
import type {
  ExistingAudioFeed,
  ExistingAudioScanResult,
  PipelineAudioRef,
} from "@/components/dashboard/source-monitor/types";
import {
  buildExistingAudioReference,
  getExistingAudioMatch,
} from "@/components/dashboard/source-monitor/utils-existing-match";
import {
  persistNewSourceItems,
  readCachedExistingAudioFeeds,
  readCachedExistingAudioResults,
  readCachedSourceScanMeta,
  readCachedSourceScanResults,
  type CachedNewSourceItem,
} from "@/lib/source-scan-cache";
import type { AudioItem } from "@/types/dashboard";

export type SourceScanSnapshot = {
  scanResults: SourceScanSummary[];
  lastScanLabel: string | null;
  existingMatchCounts: Record<string, number>;
  newSourceCount: number;
  reviewSourceCount: number;
  csvItemCount: number;
  rssItemCount: number;
  enabledRssFeedCount: number;
  catalogueWarning: string | null;
  isScanning: boolean;
  lastScanError: string | null;
};

export const emptySourceScanSnapshot = (): SourceScanSnapshot => ({
  scanResults: [],
  lastScanLabel: null,
  existingMatchCounts: {},
  newSourceCount: 0,
  reviewSourceCount: 0,
  csvItemCount: 0,
  rssItemCount: 0,
  enabledRssFeedCount: 0,
  catalogueWarning: null,
  isScanning: false,
  lastScanError: null,
});

/** Short constructive warning when CSV/RSS failed — New badges would otherwise go quiet. */
export const getCatalogueLoadWarning = (
  existingAudioResults: ExistingAudioScanResult[],
): string | null => {
  const failed = existingAudioResults.filter((result) => result.status === "error");
  if (failed.length === 0) {
    return null;
  }

  const csvFailed = failed.some((result) => result.type === "csv");
  const rssFailed = failed.filter((result) => result.type === "rss");
  const parts: string[] = [];

  if (csvFailed) {
    parts.push("CSV sheet");
  }
  if (rssFailed.length === 1) {
    parts.push(`RSS (${rssFailed[0].label})`);
  } else if (rssFailed.length > 1) {
    parts.push(`${rssFailed.length} RSS feeds`);
  }

  return `${parts.join(" and ")} couldn't load — refresh Existing sources so New badges stay accurate.`;
};

const buildMatchedScanResults = (
  scanResults: SourceScanSummary[],
  existingAudioResults: ExistingAudioScanResult[],
  queuedItemIds: Set<string> = new Set(),
): SourceScanSummary[] => {
  // "New" is strictly a catalogue status: absent from both CSV and RSS.
  // Pipeline/queue state is handled separately and must not change the badge.
  const { matchRecords } = buildExistingAudioReference(existingAudioResults);

  // Deduplicate items across ALL scan results by normalized title.
  // The same file can appear from multiple MEGA locations (different node IDs
  // but identical filename), so ID-based dedup alone is not enough.
  const seenLectures = new Set<string>();

  // Empty CSV/RSS results still count as "not loaded" — a scan with no catalogue
  // rows would otherwise mark every file new.
  const hasExistingData = matchRecords.length > 0;

  return scanResults.map((result) => ({
    ...result,
    items: result.items
      .map((item) => {
        const queueId = `${result.provider}:${item.id}`;
        const matchOutcome = getExistingAudioMatch(item, matchRecords);
        const inPipeline = queuedItemIds.has(queueId) || queuedItemIds.has(String(item.id));
        // If CSV existing audio data has not loaded into memory yet, do NOT mark as "new"
        // to prevent autoProcess from queueing repeats. Only mark "new" after CSV matching runs.
        const state = !hasExistingData ? ("duplicate" as const) : matchOutcome.matched ? ("duplicate" as const) : ("new" as const);
        return {
          ...item,
          state,
          matchReason: matchOutcome.reason ?? (inPipeline ? ("pipeline" as const) : undefined),
        };
      })
      .filter((item) => {
        // Always keep already-matched (duplicate) items — they're not shown to the user anyway.
        // For new items, deduplicate by title across all providers.
        if (item.state === "duplicate") return true;
        const key = sourceLectureKey(item);
        if (!key) return true;
        if (seenLectures.has(key)) return false;
        seenLectures.add(key);
        return true;
      }),
  }));
};

const computeExistingAudioCounts = (
  existingAudioResults: ExistingAudioScanResult[],
  existingAudioFeeds: ExistingAudioFeed[],
) => {
  const resultsById = new Map(existingAudioResults.map((result) => [result.id, result]));
  const csvExistingAudioResult = resultsById.get("csv-source");
  const enabledFeeds = existingAudioFeeds.filter((feed) => feed.enabled);
  const existingRssPreviewCount = enabledFeeds.reduce(
    (total, feed) => total + (resultsById.get(feed.id)?.items.length ?? 0),
    0,
  );

  return {
    csvItemCount: csvExistingAudioResult?.items.length ?? 0,
    rssItemCount: existingRssPreviewCount,
    enabledRssFeedCount: enabledFeeds.length,
  };
};

const computeReviewSourceCount = (
  matchedScanResults: SourceScanSummary[],
  queuedItemIds: Set<string>,
) =>
  matchedScanResults
    .filter((result) => REVIEW_READY_PROVIDERS.has(result.provider))
    .reduce((total, result) => {
      const newItems = result.items.filter(
        (item) => item.state === "new" && !queuedItemIds.has(`${result.provider}:${item.id}`),
      );
      return total + newItems.length;
    }, 0);

export const buildSourceScanSnapshot = ({
  scanResults,
  existingAudioResults,
  existingAudioFeeds,
  lastScanLabel,
  isScanning = false,
  lastScanError = null,
  queuedItemIds = [],
}: {
  scanResults: SourceScanSummary[];
  existingAudioResults: ExistingAudioScanResult[];
  existingAudioFeeds: ExistingAudioFeed[];
  lastScanLabel: string | null;
  isScanning?: boolean;
  lastScanError?: string | null;
  queuedItemIds?: string[];
  /** @deprecated Ignored — New badges are CSV/RSS catalogue-only. */
  pipelineItems?: PipelineAudioRef[];
}): SourceScanSnapshot => {
  const queuedSet = new Set(queuedItemIds.map(String));
  const matchedScanResults = buildMatchedScanResults(
    scanResults,
    existingAudioResults,
    queuedSet,
  );
  const existingMatchCounts: Record<string, number> = {};
  let newSourceCount = 0;

  matchedScanResults.forEach((result) => {
    const duplicateCount = result.items.filter((item) => item.state === "duplicate").length;
    const newCount = result.items.filter((item) => item.state === "new").length;
    existingMatchCounts[result.provider] = duplicateCount;
    // Count every provider using the same rule as Imports: absent from CSV and RSS.
    newSourceCount += newCount;
  });

  const { csvItemCount, rssItemCount, enabledRssFeedCount } = computeExistingAudioCounts(
    existingAudioResults,
    existingAudioFeeds,
  );

  return {
    scanResults: matchedScanResults,
    lastScanLabel,
    existingMatchCounts,
    newSourceCount,
    reviewSourceCount: computeReviewSourceCount(matchedScanResults, queuedSet),
    csvItemCount,
    rssItemCount,
    enabledRssFeedCount,
    catalogueWarning: getCatalogueLoadWarning(existingAudioResults),
    isScanning,
    lastScanError,
  };
};

/** Flatten matched "new" items that have a playable URL — saved for instant Import/New hydrate. */
export const collectNewSourceItems = (
  matchedScanResults: SourceScanSummary[],
  scannedAt = new Date().toISOString(),
): CachedNewSourceItem[] => {
  const items: CachedNewSourceItem[] = [];
  for (const result of matchedScanResults) {
    for (const item of result.items) {
      if (item.state !== "new" || !item.audioUrl) continue;
      items.push({
        id: item.id,
        provider: result.provider,
        title: item.title,
        audioUrl: item.audioUrl,
        section: item.section,
        recordedAt: item.recordedAt,
        size: item.size,
        duration: item.duration,
        scannedAt: result.scannedAt || scannedAt,
      });
    }
  }
  return items;
};

/**
 * Auto-Process queue: only unmatched New items (not on CSV / existing sheet).
 * Never dumps the full scan — CSV must be loaded and each item must stay `state === "new"`
 * after a CSV-only rematch.
 */
export const collectAutoProcessAudioItems = (
  snapshot: SourceScanSnapshot,
  existingAudioResults: ExistingAudioScanResult[] = readCachedExistingAudioResults(),
): AudioItem[] => {
  if (!snapshot.csvItemCount || snapshot.csvItemCount <= 0) {
    return [];
  }

  const csvOnlyResults = existingAudioResults.filter(
    (result) => result.id === "csv-source" || result.type === "csv",
  );
  if (csvOnlyResults.length === 0 || csvOnlyResults.every((result) => result.items.length === 0)) {
    return [];
  }

  const { matchRecords: csvMatchRecords } = buildExistingAudioReference(csvOnlyResults, []);
  const queued: AudioItem[] = [];

  for (const result of snapshot.scanResults) {
    for (const item of result.items) {
      if (item.state !== "new" || !item.audioUrl) {
        continue;
      }
      // Auto-process follows the New/Import processable set — skip Exists/CSV hits.
      if (getExistingAudioMatch(item, csvMatchRecords).matched) {
        continue;
      }
      queued.push(createPendingAudioItem(result, item));
    }
  }

  return queued;
};

/** Titles / URLs already present on the CSV sheet — used to prune Process cards. */
export const collectCsvExistingKeys = (
  existingAudioResults: ExistingAudioScanResult[] = readCachedExistingAudioResults(),
): Set<string> => {
  const keys = new Set<string>();
  for (const result of existingAudioResults) {
    if (result.id !== "csv-source" && result.type !== "csv") {
      continue;
    }
    for (const item of result.items) {
      const title = item.title?.trim().toLowerCase();
      const topic = item.topic?.trim().toLowerCase();
      const url = item.audioUrl?.trim().toLowerCase();
      if (title) keys.add(title);
      if (topic) keys.add(topic);
      if (url) keys.add(url);
    }
  }
  return keys;
};

type QueueDedupeItem = {
  title?: string;
  speaker?: string;
  artist?: string;
  category?: string;
  album?: string;
  audioUrl?: string;
};

/**
 * True when a Process/Pending card is already on CSV/RSS or in publish history.
 * Uses the same date/speaker/category matcher as Import "New" badges — not exact
 * title equality — so dashed titles still match sheet rows.
 */
export const isQueueItemAlreadyPublished = (
  item: QueueDedupeItem,
  options?: {
    existingAudioResults?: ExistingAudioScanResult[];
    publishedRefs?: PipelineAudioRef[];
  },
): boolean => {
  const existingAudioResults = options?.existingAudioResults ?? readCachedExistingAudioResults();
  const publishedRefs = options?.publishedRefs ?? [];
  const { matchRecords } = buildExistingAudioReference(existingAudioResults, publishedRefs);

  if (matchRecords.length === 0) {
    return false;
  }

  const title = item.title?.trim() ?? "";
  const speaker = item.speaker?.trim() || item.artist?.trim() || "";
  const category = item.category?.trim() || item.album?.trim() || "";

  return getExistingAudioMatch(
    {
      id: title || item.audioUrl || "queue-item",
      title: title || [category, speaker].filter(Boolean).join(" - "),
      audioUrl: item.audioUrl,
      section: category || undefined,
    },
    matchRecords,
  ).matched;
};

/** Persist the current new-files JSON so cold loads show the same processable list. */
export const syncPersistedNewSourceItems = (matchedScanResults: SourceScanSummary[]) => {
  persistNewSourceItems(collectNewSourceItems(matchedScanResults));
};

export const readCachedSourceScanSnapshot = (): SourceScanSnapshot => {
  const scanResults = readCachedSourceScanResults();
  const { lastScanLabel } = readCachedSourceScanMeta();
  const existingAudioResults = readCachedExistingAudioResults();
  const existingAudioFeeds = readCachedExistingAudioFeeds();

  if (scanResults.length === 0 && existingAudioResults.length === 0) {
    return emptySourceScanSnapshot();
  }

  return buildSourceScanSnapshot({
    scanResults,
    existingAudioResults,
    existingAudioFeeds,
    lastScanLabel,
  });
};
