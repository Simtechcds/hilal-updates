import type { ExistingAudioScanResult } from "@/components/dashboard/source-monitor/types";
import { apiFetch, readApiJson } from "@/lib/api-client";

export type RssCatalogueItem = ExistingAudioScanResult["items"][number] & {
  feedId?: string;
};

export type RssCatalogueFile = {
  savedAt: string;
  results: ExistingAudioScanResult[];
};

const rssItemKey = (item: RssCatalogueItem) => {
  const episodeId = item.episodeId?.trim().toLowerCase();
  if (episodeId) {
    return `ep:${episodeId}`;
  }

  const audioUrl = item.audioUrl?.trim().toLowerCase().replace(/\/+$/, "");
  if (audioUrl) {
    return `url:${audioUrl}`;
  }

  const title = item.title?.trim().toLowerCase().replace(/\s+/g, " ");
  const date = item.date?.trim().toLowerCase() ?? "";
  if (title) {
    return `title:${date}|${title}`;
  }

  return "";
};

export const mergeRssCatalogueItems = (
  previous: RssCatalogueItem[] = [],
  incoming: RssCatalogueItem[] = [],
): RssCatalogueItem[] => {
  const merged = new Map<string, RssCatalogueItem>();

  for (const item of [...previous, ...incoming]) {
    const key = rssItemKey(item);
    if (!key) {
      continue;
    }
    merged.set(key, item);
  }

  return [...merged.values()];
};

export const mergeRssScanResults = (
  previousResults: ExistingAudioScanResult[] = [],
  incomingResults: ExistingAudioScanResult[] = [],
): ExistingAudioScanResult[] => {
  const previousById = new Map(previousResults.map((result) => [result.id, result]));
  const incomingIds = new Set(incomingResults.map((result) => result.id));

  const mergedIncoming = incomingResults.map((result) => {
    if (result.type !== "rss") {
      return result;
    }

    const previous = previousById.get(result.id);
    const items = mergeRssCatalogueItems(previous?.items ?? [], result.items);
    const failed = result.status === "error";

    return {
      ...result,
      items: items.length > 0 ? items : previous?.items ?? [],
      status: failed && items.length === 0 && (previous?.items.length ?? 0) === 0 ? "error" : result.status,
      message: failed
        ? `${result.message} Kept ${items.length || previous?.items.length || 0} previously saved RSS episode(s).`
        : `Catalogue has ${items.length} RSS episode${items.length === 1 ? "" : "s"} for this feed (saved to JSON).`,
    };
  });

  const keptPrevious = previousResults.filter(
    (result) => result.type === "rss" && !incomingIds.has(result.id) && result.items.length > 0,
  );

  const csvResults = incomingResults.filter((result) => result.type === "csv");
  const previousCsv = previousResults.filter((result) => result.type === "csv");

  return [...(csvResults.length > 0 ? csvResults : previousCsv), ...mergedIncoming.filter((r) => r.type === "rss"), ...keptPrevious];
};

export const persistRssCatalogueToDisk = (results: ExistingAudioScanResult[]) => {
  if (typeof window === "undefined") {
    return;
  }

  const rssResults = results.filter((result) => result.type === "rss");
  void apiFetch("/api/rss-catalogue", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      savedAt: new Date().toISOString(),
      results: rssResults,
    } satisfies RssCatalogueFile),
  }).catch(() => undefined);
};

/** Load data/rss-catalogue.json into memory if the RSS cache is empty or thinner. */
export const hydrateRssCatalogueFromDisk = async (): Promise<boolean> => {
  try {
    const response = await apiFetch("/api/rss-catalogue");
    const payload = await readApiJson<{ ok?: boolean; catalogue?: RssCatalogueFile }>(response);
    if (!response.ok || !payload?.ok || !Array.isArray(payload.catalogue?.results)) {
      return false;
    }

    const diskResults = payload.catalogue.results.filter(
      (result): result is ExistingAudioScanResult =>
        Boolean(result) &&
        typeof result === "object" &&
        result.type === "rss" &&
        Array.isArray(result.items),
    );

    if (diskResults.length === 0) {
      return false;
    }

    const { persistExistingAudioScanCache, readCachedExistingAudioFeeds, readCachedExistingAudioResults } =
      await import("@/lib/source-scan-cache");
    const current = readCachedExistingAudioResults();
    const merged = mergeRssScanResults(diskResults, current);
    persistExistingAudioScanCache({
      results: merged,
      feeds: readCachedExistingAudioFeeds(),
    });
    return true;
  } catch {
    return false;
  }
};
