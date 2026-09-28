import { apiFetch, readApiJson } from "../api-client";
import { DEFAULT_SCAN_LIMIT, MASJID_SITE_SCAN_URL, MASJID_SITE_SOURCE_CONFIG } from "./config";
import {
  createSourceScanSummary,
  defaultSourceFetcher,
  getUniqueMatches,
  isBrowserRuntime,
  sortSourceScanItemsByNewest,
} from "./shared";
import type {
  MasjidSitePageConfig,
  MasjidSiteSourceConfig,
  ScanSourceOptions,
  SourceFetcher,
  SourceScanItem,
  SourceScanSummary,
} from "./types";

function buildMasjidSitePageUrl(
  page: MasjidSitePageConfig,
  source: MasjidSiteSourceConfig = MASJID_SITE_SOURCE_CONFIG,
) {
  const fileName = page.pattern
    .replace("{year}", String(source.year))
    .replace("{slug}", page.slug);

  return `${source.baseUrl}/${fileName}`;
}

function extractIframeUrl(pageContent: string) {
  const match = pageContent.match(/<iframe[^>]+src="([^"]+)"/i);
  return match?.[1];
}

function extractMp3Urls(pageContent: string) {
  return getUniqueMatches(pageContent, /https?:\/\/[^\s"'`]+\.mp3/gi);
}

function extractMasjidSiteRecordedAt(audioUrl: string) {
  const fileName = audioUrl.split("/").pop() ?? audioUrl;
  const match = fileName.match(/(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](\d{4})/);

  if (!match) {
    return undefined;
  }

  const [, day, monthValue, year] = match;
  const monthIndex = {
    january: 0,
    jan: 0,
    february: 1,
    feb: 1,
    march: 2,
    mar: 2,
    april: 3,
    apr: 3,
    may: 4,
    june: 5,
    jun: 5,
    july: 6,
    jul: 6,
    august: 7,
    aug: 7,
    september: 8,
    septembert: 8,
    sep: 8,
    october: 9,
    oct: 9,
    november: 10,
    nov: 10,
    december: 11,
    dec: 11,
  }[monthValue.toLowerCase()];

  if (monthIndex === undefined) {
    return undefined;
  }

  return new Date(Date.UTC(Number(year), monthIndex, Number(day))).toISOString().slice(0, 10);
}

function createMasjidSiteItem(page: MasjidSitePageConfig, audioUrl: string): SourceScanItem {
  const fileName = audioUrl.split("/").pop() ?? audioUrl;

  return {
    id: audioUrl,
    title: `${page.label} • ${fileName}`,
    audioUrl,
    section: page.label,
    recordedAt: extractMasjidSiteRecordedAt(fileName),
  };
}

export async function scanMasjidSiteSource({
  fetcher,
  limit = DEFAULT_SCAN_LIMIT,
}: ScanSourceOptions & { limit?: number } = {}): Promise<SourceScanSummary> {
  if (isBrowserRuntime) {
    try {
      const response = await apiFetch(`/api/scan-masjid-site?limit=${limit}`);
      const payload = await readApiJson<{
        ok: boolean;
        error?: string;
        summary?: SourceScanSummary;
      }>(response);

      if (response.ok && payload.ok && payload.summary) {
        return payload.summary;
      }

      const apiError = payload.error?.trim();
      if (apiError) {
        throw new Error(apiError);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Live Masjid Site scan is unavailable because the server scan proxy could not be reached.";

      return createSourceScanSummary({
        sourceName: MASJID_SITE_SOURCE_CONFIG.name,
        provider: "masjid-site",
        scanUrl: MASJID_SITE_SCAN_URL,
        scannedAt: new Date().toISOString(),
        transport: "live",
        status: "error",
        message,
        items: [],
      });
    }

    return createSourceScanSummary({
      sourceName: MASJID_SITE_SOURCE_CONFIG.name,
      provider: "masjid-site",
      scanUrl: MASJID_SITE_SCAN_URL,
      scannedAt: new Date().toISOString(),
      transport: "live",
      status: "error",
      message: "Masjid Site scan returned no data. Run npm run dev so /api/scan-masjid-site is available.",
      items: [],
    });
  }

  const sourceFetcher: SourceFetcher = fetcher ?? defaultSourceFetcher;

  const items: SourceScanItem[] = [];
  const seenAudioUrls = new Set<string>();

  for (const page of MASJID_SITE_SOURCE_CONFIG.pages) {
    const pageUrl = buildMasjidSitePageUrl(page, MASJID_SITE_SOURCE_CONFIG);
    const pageResponse = await sourceFetcher(pageUrl);

    if (!pageResponse.ok) {
      continue;
    }

    const pageContent = await pageResponse.text();
    const iframeUrl = extractIframeUrl(pageContent);

    if (!iframeUrl) {
      continue;
    }

    const iframeResponse = await sourceFetcher(iframeUrl);

    if (!iframeResponse.ok) {
      continue;
    }

    const iframeContent = await iframeResponse.text();
    const audioUrls = extractMp3Urls(iframeContent);

    // Soundupload pages are NOT date-sorted (newest can sit mid-list).
    // Collect the section fully, then keep only the newest `limit` items.
    const sectionItems: SourceScanItem[] = [];
    for (const audioUrl of audioUrls) {
      if (seenAudioUrls.has(audioUrl)) {
        continue;
      }
      seenAudioUrls.add(audioUrl);
      sectionItems.push(createMasjidSiteItem(page, audioUrl));
    }

    items.push(...sortSourceScanItemsByNewest(sectionItems).slice(0, limit));
  }

  return createSourceScanSummary({
    sourceName: MASJID_SITE_SOURCE_CONFIG.name,
    provider: "masjid-site",
    scanUrl: MASJID_SITE_SCAN_URL,
    scannedAt: new Date().toISOString(),
    transport: "live",
    status: items.length > 0 ? "success" : "empty",
    message:
      items.length > 0
        ? `Found ${items.length} audio link${items.length === 1 ? "" : "s"} by scanning Masjid Site pages and their iframe embeds.`
        : "Masjid Site pages responded, but no iframe audio links were detected.",
    items: sortSourceScanItemsByNewest(items),
  });
}
