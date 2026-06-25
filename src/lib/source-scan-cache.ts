import type { SourceScanSummary } from "@/lib/audio-sources/index";
import type {
  ExistingAudioFeed,
  ExistingAudioScanResult,
} from "@/components/dashboard/source-monitor/types";
import { DEFAULT_RSS_FEEDS } from "@/components/dashboard/source-monitor/constants";
import { safeStorage } from "@/lib/safe-storage";

const SCAN_RESULTS_KEY = "ihilal.source-scan.results";
const SCAN_META_KEY = "ihilal.source-scan.meta";
const EXISTING_AUDIO_RESULTS_KEY = "ihilal.existing-audio.results";
const EXISTING_AUDIO_FEEDS_KEY = "ihilal.existing-audio.feeds";

type CachedSourceScanMeta = {
  lastScanLabel: string | null;
  scanNotice: string | null;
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
