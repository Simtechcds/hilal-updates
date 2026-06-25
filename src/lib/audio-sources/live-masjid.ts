import {
  DEFAULT_SCAN_LIMIT,
  LIVE_MASJID_RSS_URL,
  LIVE_MASJID_SOURCE_CONFIG,
} from "./config";
import { apiFetch, readApiJson } from "../api-client";
import { defaultSourceFetcher, isBrowserRuntime } from "./shared";
import type {
  LiveMasjidRecording,
  LiveMasjidScanResult,
  LiveMasjidSourceConfig,
  ScanLiveMasjidSourceOptions,
} from "./types";

const LIVE_MASJID_ROW_PATTERN =
  /(?<recordedAt>\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})\s*(?<size>\d+(?:\.\d+)?\s*(?:KB|MB|GB))\s*(?<duration>\d{2}:\d{2}:\d{2})/g;

const weekdayFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  timeZone: "UTC",
});

const buildLiveMasjidRssUrl = (limit: number) =>
  `https://www.livemasjid.com/api/get_mountrecordings.php?mountname=${LIVE_MASJID_SOURCE_CONFIG.slug}&feeditems=${limit}`;

export function buildLiveMasjidAudioUrl(
  recordedAt: string,
  source: LiveMasjidSourceConfig = LIVE_MASJID_SOURCE_CONFIG,
) {
  const [datePart, timePart] = recordedAt.trim().split(/\s+/);

  if (!datePart || !timePart) {
    throw new Error(`Invalid Live Masjid timestamp: ${recordedAt}`);
  }

  const [year, month, day] = datePart.split("-").map(Number);
  const weekday = weekdayFormatter.format(new Date(Date.UTC(year, month - 1, day)));
  const compactDate = datePart.split("-").join("");
  const compactTime = timePart.split(":").join("");
  const cdnBaseUrl = source.cdnBaseUrl.replace(/\/$/, "");

  return `${cdnBaseUrl}/${source.slug}-${compactDate}-${weekday}-${compactTime}.mp3`;
}

function parseLiveMasjidRecordedAt(recordedAt: string) {
  const normalizedRecordedAt = recordedAt.trim().replace(/\s+/, " ");
  const timestamp = Date.parse(`${normalizedRecordedAt.replace(" ", "T")}+02:00`);

  return {
    normalizedRecordedAt,
    timestamp: Number.isNaN(timestamp) ? 0 : timestamp,
  };
}

function formatBytesToHumanReadable(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "Unknown";
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(2)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function convertRssPubDateToRecordedAt(pubDate: string) {
  const match = pubDate.match(
    /(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s+(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})\s+(\d{2}:\d{2}:\d{2})(?:\s+[A-Z]{2,5})?/,
  );

  if (!match) {
    return undefined;
  }

  const [, day, monthValue, year, time] = match;
  const monthIndex = {
    jan: 0,
    feb: 1,
    mar: 2,
    apr: 3,
    may: 4,
    jun: 5,
    jul: 6,
    aug: 7,
    sep: 8,
    oct: 9,
    nov: 10,
    dec: 11,
  }[monthValue.toLowerCase()];

  if (monthIndex === undefined) {
    return undefined;
  }

  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")} ${time}`;
}

function parseLiveMasjidRecordingsFromRss(
  feedContent: string,
  source: LiveMasjidSourceConfig = LIVE_MASJID_SOURCE_CONFIG,
) {
  const itemPattern = /<item\b[\s\S]*?<\/item>/g;
  const items: LiveMasjidRecording[] = [];
  const seenAudioUrls = new Set<string>();

  for (const itemMatch of feedContent.matchAll(itemPattern)) {
    const itemContent = itemMatch[0];
    const enclosureUrl = itemContent.match(/<enclosure[^>]+url=['"]([^'"]+\.mp3)['"]/i)?.[1];
    const enclosureLength = Number(itemContent.match(/<enclosure[^>]+length=['"](\d+)['"]/i)?.[1] ?? "0");
    const pubDate = itemContent.match(/<pubDate>([^<]+)<\/pubDate>/i)?.[1]?.trim();

    if (!enclosureUrl || !pubDate) {
      continue;
    }

    const recordedAt = convertRssPubDateToRecordedAt(pubDate);

    if (!recordedAt || seenAudioUrls.has(enclosureUrl)) {
      continue;
    }

    seenAudioUrls.add(enclosureUrl);
    items.push({
      recordedAt,
      size: formatBytesToHumanReadable(enclosureLength),
      duration: "Unknown",
      audioUrl: enclosureUrl,
      dedupeKey: enclosureUrl,
    });
  }

  return items.sort(
    (left, right) => parseLiveMasjidRecordedAt(right.recordedAt).timestamp - parseLiveMasjidRecordedAt(left.recordedAt).timestamp,
  );
}

export function parseLiveMasjidRecordings(
  pageContent: string,
  source: LiveMasjidSourceConfig = LIVE_MASJID_SOURCE_CONFIG,
) {
  const parsedRows: Array<{
    recordedAt: string;
    timestamp: number;
    size: string;
    duration: string;
  }> = [];
  const seenAudioUrls = new Set<string>();

  for (const match of pageContent.matchAll(LIVE_MASJID_ROW_PATTERN)) {
    const recordedAt = match.groups?.recordedAt?.trim();
    const size = match.groups?.size?.replace(/\s+/g, " ").trim();
    const duration = match.groups?.duration?.trim();

    if (!recordedAt || !size || !duration) {
      continue;
    }

    const { normalizedRecordedAt, timestamp } = parseLiveMasjidRecordedAt(recordedAt);

    parsedRows.push({
      recordedAt: normalizedRecordedAt,
      timestamp,
      size,
      duration,
    });
  }

  const items: LiveMasjidRecording[] = [];

  for (const { recordedAt, size, duration } of parsedRows.sort((left, right) => right.timestamp - left.timestamp)) {
    const audioUrl = buildLiveMasjidAudioUrl(recordedAt, source);

    if (seenAudioUrls.has(audioUrl)) {
      continue;
    }

    seenAudioUrls.add(audioUrl);
    items.push({
      recordedAt,
      size,
      duration,
      audioUrl,
      dedupeKey: audioUrl,
    });
  }

  return items;
}

export function findNewLiveMasjidRecordings(
  pageContent: string,
  { knownAudioUrls, limit, source = LIVE_MASJID_SOURCE_CONFIG }: Omit<ScanLiveMasjidSourceOptions, "fetcher"> = {},
): LiveMasjidScanResult {
  const knownAudioUrlSet = new Set(knownAudioUrls ?? []);
  const items = parseLiveMasjidRecordings(pageContent, source);
  const newItems: LiveMasjidRecording[] = [];

  for (const item of items) {
    if (knownAudioUrlSet.has(item.audioUrl)) {
      return {
        items: newItems,
        stoppedOnKnownItem: true,
      };
    }

    newItems.push(item);

    if (limit && newItems.length >= limit) {
      break;
    }
  }

  return {
    items: newItems,
    stoppedOnKnownItem: false,
  };
}

const createScanFailure = (error: unknown) => {
  const errorMessage = error instanceof Error ? error.message : "Live Masjid scan failed";

  return {
    pageContent: "",
    scannedAt: new Date().toISOString(),
    transport: "snapshot" as const,
    errorMessage,
    items: [] as LiveMasjidRecording[],
    stoppedOnKnownItem: false,
  };
};

async function fetchLiveMasjidFromRss(
  limit: number,
  source: LiveMasjidSourceConfig,
  knownAudioUrls?: Iterable<string>,
  fetcher = defaultSourceFetcher,
) {
  const feedLimit = Math.max(limit, 25);
  const response = await fetcher(buildLiveMasjidRssUrl(feedLimit));

  if (!response.ok) {
    throw new Error(`Live Masjid RSS request failed with status ${response.status}`);
  }

  const pageContent = await response.text();
  const knownAudioUrlSet = new Set(knownAudioUrls ?? []);
  const latestItems = parseLiveMasjidRecordingsFromRss(pageContent, source);
  const newItems = latestItems
    .filter((item) => !knownAudioUrlSet.has(item.audioUrl))
    .slice(0, limit);

  return {
    pageContent,
    scannedAt: new Date().toISOString(),
    transport: "live" as const,
    errorMessage: undefined,
    items: newItems,
    stoppedOnKnownItem: newItems.length < latestItems.length,
  };
}

export async function scanLiveMasjidSource({
  source = LIVE_MASJID_SOURCE_CONFIG,
  knownAudioUrls,
  limit,
  fetcher,
}: ScanLiveMasjidSourceOptions = {}) {
  const resolvedLimit = limit ?? DEFAULT_SCAN_LIMIT;

  if (isBrowserRuntime) {
    try {
      const response = await apiFetch(`/api/scan-live-masjid?limit=${resolvedLimit}`);
      const payload = await readApiJson<{
        ok: boolean;
        error?: string;
        result?: Awaited<ReturnType<typeof fetchLiveMasjidFromRss>>;
      }>(response);

      if (!response.ok || !payload.ok || !payload.result) {
        throw new Error(payload.error || "Unable to scan Live Masjid. Run npm run dev so /api/scan-live-masjid is available.");
      }

      return payload.result;
    } catch (error) {
      return createScanFailure(error);
    }
  }

  try {
    return await fetchLiveMasjidFromRss(resolvedLimit, source, knownAudioUrls, fetcher);
  } catch (error) {
    return createScanFailure(error);
  }
}

// Kept for backwards compatibility — prefer buildLiveMasjidRssUrl(limit).
export { LIVE_MASJID_RSS_URL };
