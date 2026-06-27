import { scanConfiguredAudioSources } from "@/lib/audio-sources/index";
import type { SourceScanSummary } from "@/lib/audio-sources/index";
import type { MegaFolderLink } from "@/lib/mega-folder-links";
import type { ExistingAudioFeed, ExistingAudioScanResult } from "./types";
import { formatScanTimestamp, isValidHttpUrl } from "./utils";
import { getCsvPreviewItems, getRssPreviewItems } from "./utils-feed-preview";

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

export const scanExistingAudioSources = async ({
  existingAudioCsvEnabled,
  existingAudioCsvUrl,
  existingAudioFeeds,
  lookbackCount,
}: {
  existingAudioCsvEnabled: boolean;
  existingAudioCsvUrl: string;
  existingAudioFeeds: ExistingAudioFeed[];
  lookbackCount: number;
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
          status: "configured",
          message: `CSV source is configured, but the browser could not fetch it directly (${message}).`,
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
        const items = getRssPreviewItems(rssContent, lookbackCount).map((item) => ({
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
              ? `Loaded ${items.length} feed item${items.length === 1 ? "" : "s"} from the latest ${lookbackCount} entries.`
              : `Feed is configured, but no RSS items were parsed from the latest ${lookbackCount} entries.`,
          items,
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "RSS scan failed";
        return {
          id: feed.id,
          label: feed.category,
          type: "rss" as const,
          url: feed.url,
          status: "configured" as const,
          message: `Feed is configured for the last ${lookbackCount} entries, but the browser could not fetch it directly (${message}).`,
          items: [],
        };
      }
    }),
  );
  results.push(...rssResults);

  return results;
};
