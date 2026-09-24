import { scanConfiguredAudioSources } from "@/lib/audio-sources/index";
import type { SourceScanSummary } from "@/lib/audio-sources/index";
import type { MegaFolderLink } from "@/lib/mega-folder-links";
import type { ExistingAudioFeed, ExistingAudioScanResult } from "./types";
import { formatScanTimestamp, isValidHttpUrl } from "./utils";
import { getCsvPreviewItems, getRssPreviewItems } from "./utils-feed-preview";
import { mergeRssScanResults } from "@/lib/rss-catalogue";
import {
  persistExistingAudioScanCache,
  readCachedExistingAudioFeeds,
  readCachedExistingAudioResults,
} from "@/lib/source-scan-cache";
import { DEFAULT_RSS_FEEDS, EXISTING_AUDIO_CSV_DEFAULT_URL } from "./constants";

export const runConfiguredSourceScan = async ({
  megaFolderLinks,
  onSourceResult,
}: {
  megaFolderLinks: MegaFolderLink[];
  onSourceResult?: (result: SourceScanSummary) => void;
}) => {
  const results = await scanConfiguredAudioSources({
    limit: 30,
    liveMasjidLimit: 80,
    megaFolderLinks,
    onSourceResult,
  });
  const completedAt = formatScanTimestamp(new Date().toISOString());
  const loadedItems = results.reduce((total, result) => total + result.items.length, 0);
  return { results, completedAt, loadedItems };
};

/** Live-check CSV and RSS, then save the merged catalogue the New list reads. */
export const refreshCatalogueCache = async () => {
  const feeds = readCachedExistingAudioFeeds();
  const activeFeeds = feeds.length > 0 ? feeds : DEFAULT_RSS_FEEDS;
  const results = await scanExistingAudioSources({
    existingAudioCsvEnabled: true,
    existingAudioCsvUrl: EXISTING_AUDIO_CSV_DEFAULT_URL,
    existingAudioFeeds: activeFeeds,
    lookbackCount: 15,
  });

  if (results.length > 0) {
    persistExistingAudioScanCache({ results, feeds: activeFeeds });
  }

  return results;
};

export const scanExistingAudioSources = async ({
  existingAudioCsvEnabled,
  existingAudioCsvUrl,
  existingAudioFeeds,
  lookbackCount: _lookbackCount,
  previousResults = readCachedExistingAudioResults(),
}: {
  existingAudioCsvEnabled: boolean;
  existingAudioCsvUrl: string;
  existingAudioFeeds: ExistingAudioFeed[];
  lookbackCount: number;
  previousResults?: ExistingAudioScanResult[];
}): Promise<ExistingAudioScanResult[]> => {
  const results: ExistingAudioScanResult[] = [];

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
        const fetchUrl = new URL(existingAudioCsvUrl);
        fetchUrl.searchParams.set("_cb", Date.now().toString());
        const response = await fetch(fetchUrl.toString(), { cache: "no-store" });
        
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
          status: "error",
          message: `CSV sheet could not be loaded (${message}). New badges may hide real new files until this succeeds.`,
          items: [],
        });
      }
    }
  }

  const enabledFeeds = existingAudioFeeds.filter((feed) => feed.enabled);
  const rssResults = await Promise.all(
    enabledFeeds.map(async (feed) => {
      if (!isValidHttpUrl(feed.url)) {
        return {
          id: feed.id,
          label: feed.category,
          type: "rss" as const,
          url: feed.url,
          status: "error" as const,
          message: "Enter a valid RSS URL before scanning.",
          items: [],
        };
      }

      try {
        const fetchUrl = new URL(feed.url);
        fetchUrl.searchParams.set("_cb", Date.now().toString());
        const response = await fetch(fetchUrl.toString(), { cache: "no-store" });
        
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const rssContent = await response.text();
        // Matching uses the full feed, not the UI lookback. Lookback only previews Existing sources.
        const items = getRssPreviewItems(rssContent).map((item) => ({
          ...item,
          category: feed.category,
        }));

        return {
          id: feed.id,
          label: feed.category,
          type: "rss" as const,
          url: feed.url,
          status: items.length > 0 ? ("success" as const) : ("configured" as const),
          message:
            items.length > 0
              ? `Loaded ${items.length} RSS episode${items.length === 1 ? "" : "s"} into the catalogue.`
              : `Feed is configured, but no RSS items were parsed.`,
          items,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "RSS scan failed";
        return {
          id: feed.id,
          label: feed.category,
          type: "rss" as const,
          url: feed.url,
          status: "error" as const,
          message: `RSS feed could not be loaded (${message}). New badges may hide real new files until this succeeds.`,
          items: [],
        };
      }
    }),
  );
  results.push(...rssResults);

  return mergeRssScanResults(previousResults, results);
};
