import type { SourceScanSummary } from "@/lib/audio-sources/index";
import type {
  ExistingAudioFeed,
  ExistingAudioScanResult,
} from "@/components/dashboard/source-monitor/types";
import { DEFAULT_RSS_FEEDS } from "@/components/dashboard/source-monitor/constants";
import { safeStorage } from "@/lib/safe-storage";

const SCAN_RESULTS_KEY = "ihilal.source-scan.results";
const SCAN_META_KEY = "ihilal.source-scan.meta";
const NEW_ITEMS_KEY = "ihilal.source-scan.new-items";
const EXISTING_AUDIO_RESULTS_KEY = "ihilal.existing-audio.results";
const EXISTING_AUDIO_FEEDS_KEY = "ihilal.existing-audio.feeds";

type CachedSourceScanMeta = {
  lastScanLabel: string | null;
  scanNotice: string | null;
};

/** Flat list of still-new audio files with URLs — hydrated on load for Import/New. */
export type CachedNewSourceItem = {
  id: string;
  provider: string;
  title: string;
  audioUrl: string;
  section?: string;
  recordedAt?: string;
  size?: string;
  duration?: string;
  scannedAt: string;
};

export const readCachedSourceScanResults = (): SourceScanSummary[] => {
  const parsed = safeStorage.getJSON<unknown>(SCAN_RESULTS_KEY, []);
  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed.filter(
    (entry): entry is SourceScanSummary =>
      Boolean(entry) &&
      typeof entry === "object" &&
      typeof (entry as SourceScanSummary).provider === "string" &&
      Array.isArray((entry as SourceScanSummary).items),
  );
};

export const readCachedSourceScanMeta = (): CachedSourceScanMeta => {
  const parsed = safeStorage.getJSON<Partial<CachedSourceScanMeta>>(SCAN_META_KEY, {});
  return {
    lastScanLabel: typeof parsed.lastScanLabel === "string" ? parsed.lastScanLabel : null,
    scanNotice: typeof parsed.scanNotice === "string" ? parsed.scanNotice : null,
  };
};

export const persistSourceScanCache = ({
  results,
  lastScanLabel,
  scanNotice,
}: {
  results: SourceScanSummary[];
  lastScanLabel: string | null;
  scanNotice: string | null;
}) => {
  safeStorage.setJSON(SCAN_RESULTS_KEY, results);
  safeStorage.setJSON(SCAN_META_KEY, { lastScanLabel, scanNotice });
};

export const clearSourceScanCache = () => {
  safeStorage.set(SCAN_RESULTS_KEY, "");
  safeStorage.set(SCAN_META_KEY, "");
  safeStorage.set(NEW_ITEMS_KEY, "");
};

const isCachedNewSourceItem = (entry: unknown): entry is CachedNewSourceItem =>
  Boolean(entry) &&
  typeof entry === "object" &&
  typeof (entry as CachedNewSourceItem).id === "string" &&
  typeof (entry as CachedNewSourceItem).provider === "string" &&
  typeof (entry as CachedNewSourceItem).title === "string" &&
  typeof (entry as CachedNewSourceItem).audioUrl === "string" &&
  typeof (entry as CachedNewSourceItem).scannedAt === "string";

export const readCachedNewSourceItems = (): CachedNewSourceItem[] => {
  const parsed = safeStorage.getJSON<unknown>(NEW_ITEMS_KEY, []);
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(isCachedNewSourceItem);
};

/** Replace the persisted new-files list (call after each matched snapshot). */
export const persistNewSourceItems = (items: CachedNewSourceItem[]) => {
  safeStorage.setJSON(NEW_ITEMS_KEY, items);
};

/** Drop items from the new-files list once they're queued or processed. */
export const pruneNewSourceItems = (idsToRemove: Iterable<string>) => {
  const remove = new Set(Array.from(idsToRemove, String));
  if (remove.size === 0) return readCachedNewSourceItems();
  const next = readCachedNewSourceItems().filter(
    (item) => !remove.has(item.id) && !remove.has(`${item.provider}:${item.id}`),
  );
  persistNewSourceItems(next);
  return next;
};

const isExistingAudioScanResult = (entry: unknown): entry is ExistingAudioScanResult =>
  Boolean(entry) &&
  typeof entry === "object" &&
  typeof (entry as ExistingAudioScanResult).id === "string" &&
  Array.isArray((entry as ExistingAudioScanResult).items);

const isExistingAudioFeed = (entry: unknown): entry is ExistingAudioFeed =>
  Boolean(entry) &&
  typeof entry === "object" &&
  typeof (entry as ExistingAudioFeed).id === "string" &&
  typeof (entry as ExistingAudioFeed).category === "string" &&
  typeof (entry as ExistingAudioFeed).url === "string" &&
  typeof (entry as ExistingAudioFeed).enabled === "boolean";

export const readCachedExistingAudioResults = (): ExistingAudioScanResult[] => {
  const parsed = safeStorage.getJSON<unknown>(EXISTING_AUDIO_RESULTS_KEY, []);
  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed.filter(isExistingAudioScanResult);
};

export const readCachedExistingAudioFeeds = (): ExistingAudioFeed[] => {
  const parsed = safeStorage.getJSON<unknown>(EXISTING_AUDIO_FEEDS_KEY, []);
  if (!Array.isArray(parsed)) {
    return DEFAULT_RSS_FEEDS;
  }

  const feeds = parsed.filter(isExistingAudioFeed);
  return feeds.length > 0 ? feeds : DEFAULT_RSS_FEEDS;
};

export const persistExistingAudioScanCache = ({
  results,
  feeds,
}: {
  results: ExistingAudioScanResult[];
  feeds: ExistingAudioFeed[];
}) => {
  safeStorage.setJSON(EXISTING_AUDIO_RESULTS_KEY, results);
  safeStorage.setJSON(EXISTING_AUDIO_FEEDS_KEY, feeds);
};
