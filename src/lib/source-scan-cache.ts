import type { SourceScanSummary } from "@/lib/audio-sources/index";
import type {
  ExistingAudioFeed,
  ExistingAudioScanResult,
} from "@/components/dashboard/source-monitor/types";
import { DEFAULT_RSS_FEEDS, EXISTING_AUDIO_FEEDS_VERSION } from "@/components/dashboard/source-monitor/constants";
import { safeStorage } from "@/lib/safe-storage";
import { apiFetch, readApiJson } from "@/lib/api-client";

const SCAN_RESULTS_KEY = "ihilal.source-scan.results";
const SCAN_META_KEY = "ihilal.source-scan.meta";
const NEW_ITEMS_KEY = "ihilal.source-scan.new-items";
const EXISTING_AUDIO_RESULTS_KEY = "ihilal.existing-audio.results";
const EXISTING_AUDIO_FEEDS_KEY = "ihilal.existing-audio.feeds";
const EXISTING_AUDIO_FEEDS_VERSION_KEY = "ihilal.existing-audio.feeds-version";

type CachedSourceScanMeta = {
  lastScanLabel: string | null;
  scanNotice: string | null;
  savedAt?: string | null;
};

export type DiskSourceScanCache = {
  savedAt: string | null;
  lastScanLabel: string | null;
  scanNotice: string | null;
  results: SourceScanSummary[];
  newItems: CachedNewSourceItem[];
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
    savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : null,
  };
};

const buildDiskPayload = ({
  results,
  lastScanLabel,
  scanNotice,
  savedAt,
}: {
  results: SourceScanSummary[];
  lastScanLabel: string | null;
  scanNotice: string | null;
  savedAt?: string | null;
}): DiskSourceScanCache => ({
  savedAt: savedAt ?? new Date().toISOString(),
  lastScanLabel,
  scanNotice,
  results,
  newItems: readCachedNewSourceItems(),
});

/** Fire-and-forget write to data/source-scan-cache.json via the local API. */
const syncSourceScanCacheToDisk = (payload: DiskSourceScanCache) => {
  if (typeof window === "undefined") {
    return;
  }

  void apiFetch("/api/source-scan-cache", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => undefined);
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
  const savedAt = new Date().toISOString();
  safeStorage.setJSON(SCAN_RESULTS_KEY, results);
  safeStorage.setJSON(SCAN_META_KEY, { lastScanLabel, scanNotice, savedAt });
  syncSourceScanCacheToDisk(buildDiskPayload({ results, lastScanLabel, scanNotice, savedAt }));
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
  // Keep disk JSON in sync so Import can cold-load without a fresh scan.
  const meta = readCachedSourceScanMeta();
  const results = readCachedSourceScanResults();
  if (results.length > 0 || items.length > 0) {
    syncSourceScanCacheToDisk(
      buildDiskPayload({
        results,
        lastScanLabel: meta.lastScanLabel,
        scanNotice: meta.scanNotice,
        savedAt: meta.savedAt ?? new Date().toISOString(),
      }),
    );
  }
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

/**
 * If browser localStorage is empty, pull the last saved scan from
 * data/source-scan-cache.json (via API) so site load can show prior results
 * without scanning.
 */
export const hydrateSourceScanCacheFromDisk = async (): Promise<boolean> => {
  if (readCachedSourceScanResults().length > 0) {
    return false;
  }

  try {
    const response = await apiFetch("/api/source-scan-cache");
    const payload = await readApiJson<{ ok?: boolean; cache?: DiskSourceScanCache }>(response);
    if (!response.ok || !payload?.ok || !payload.cache) {
      return false;
    }

    const { results, lastScanLabel, scanNotice, savedAt, newItems } = payload.cache;
    if (!Array.isArray(results) || results.length === 0) {
      return false;
    }

    safeStorage.setJSON(SCAN_RESULTS_KEY, results);
    safeStorage.setJSON(SCAN_META_KEY, {
      lastScanLabel: lastScanLabel ?? null,
      scanNotice: scanNotice ?? null,
      savedAt: savedAt ?? null,
    });
    if (Array.isArray(newItems) && newItems.length > 0) {
      safeStorage.setJSON(NEW_ITEMS_KEY, newItems.filter(isCachedNewSourceItem));
    }
    return true;
  } catch {
    return false;
  }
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

let memoryCatalogue: { raw: string; results: ExistingAudioScanResult[] } | null = null;

/** Parsed once. Later reads reuse this until the saved catalogue string changes. */
export const readCachedExistingAudioResults = (): ExistingAudioScanResult[] => {
  const raw = safeStorage.get(EXISTING_AUDIO_RESULTS_KEY) ?? "";
  if (memoryCatalogue && memoryCatalogue.raw === raw) {
    return memoryCatalogue.results;
  }

  if (!raw) {
    memoryCatalogue = { raw: "", results: [] };
    return memoryCatalogue.results;
  }

  let parsed: unknown = [];
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = [];
  }
  const results = Array.isArray(parsed) ? parsed.filter(isExistingAudioScanResult) : [];
  memoryCatalogue = { raw, results };
  return results;
};

export const readCachedExistingAudioFeeds = (): ExistingAudioFeed[] => {
  const parsed = safeStorage.getJSON<unknown>(EXISTING_AUDIO_FEEDS_KEY, []);
  const storedVersion = Number(safeStorage.get(EXISTING_AUDIO_FEEDS_VERSION_KEY) ?? 0);
  const stored = Array.isArray(parsed) ? parsed.filter(isExistingAudioFeed) : [];

  const storedById = new Map(stored.map((feed) => [feed.id, feed]));
  const mergedDefaults = DEFAULT_RSS_FEEDS.map((feed) => {
    const existing = storedById.get(feed.id);
    if (!existing) {
      return feed;
    }
    if (storedVersion < EXISTING_AUDIO_FEEDS_VERSION) {
      return { ...existing, enabled: feed.enabled, url: feed.url, category: feed.category };
    }
    return existing;
  });
  const extras = stored.filter((feed) => !DEFAULT_RSS_FEEDS.some((def) => def.id === feed.id));
  return [...mergedDefaults, ...extras];
};

const catalogueEdge = (item?: ExistingAudioScanResult["items"][number]) =>
  item?.episodeId || item?.audioUrl || item?.title || "";

const catalogueSignature = (results: ExistingAudioScanResult[], feeds: ExistingAudioFeed[]) =>
  JSON.stringify({
    version: EXISTING_AUDIO_FEEDS_VERSION,
    feeds: feeds.map((feed) => [feed.id, feed.enabled, feed.url]),
    results: results.map((result) => [
      result.id,
      result.status,
      result.items.length,
      catalogueEdge(result.items[0]),
      catalogueEdge(result.items.at(-1)),
    ]),
  });

let lastPersistedCatalogue = "";

export const persistExistingAudioScanCache = ({
  results,
  feeds,
}: {
  results: ExistingAudioScanResult[];
  feeds: ExistingAudioFeed[];
}) => {
  const signature = catalogueSignature(results, feeds);
  if (signature === lastPersistedCatalogue) {
    return;
  }
  lastPersistedCatalogue = signature;
  safeStorage.setJSON(EXISTING_AUDIO_RESULTS_KEY, results);
  memoryCatalogue = {
    raw: safeStorage.get(EXISTING_AUDIO_RESULTS_KEY) ?? "",
    results,
  };
  safeStorage.setJSON(EXISTING_AUDIO_FEEDS_KEY, feeds);
  safeStorage.set(EXISTING_AUDIO_FEEDS_VERSION_KEY, String(EXISTING_AUDIO_FEEDS_VERSION));
  void import("@/lib/rss-catalogue").then(({ persistRssCatalogueToDisk }) => {
    persistRssCatalogueToDisk(results);
  });
};
