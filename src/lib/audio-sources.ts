import type { Source } from "@/types/dashboard";

export interface LiveMasjidSourceConfig {
  name: string;
  slug: string;
  recordingsUrl: string;
  cdnBaseUrl: string;
  scanIntervalMinutes: number;
}

export interface LiveMasjidRecording {
  recordedAt: string;
  size: string;
  duration: string;
  audioUrl: string;
  dedupeKey: string;
}

export interface LiveMasjidScanResult {
  items: LiveMasjidRecording[];
  stoppedOnKnownItem: boolean;
}

interface MasjidSitePageConfig {
  label: string;
  slug: string;
  pattern: "{year}{slug}.html" | "{year}_{slug}.html";
}

interface MasjidSiteSourceConfig {
  name: string;
  baseUrl: string;
  year: number;
  pages: MasjidSitePageConfig[];
}

export interface SourceScanItem {
  id: string;
  title: string;
  recordedAt?: string;
  size?: string;
  duration?: string;
  audioUrl?: string;
  state?: "new" | "duplicate";
}

export interface SourceScanSummary {
  sourceName: string;
  provider: NonNullable<Source["provider"]>;
  scanUrl: string;
  scannedAt: string;
  transport: "live" | "snapshot";
  status: "success" | "empty" | "error";
  message: string;
  items: SourceScanItem[];
}

interface ScanSourceOptions {
  fetcher?: SourceFetcher;
}

interface ScanLiveMasjidSourceOptions extends ScanSourceOptions {
  source?: LiveMasjidSourceConfig;
  knownAudioUrls?: Iterable<string>;
  limit?: number;
}

interface SourceFetchResponse {
  ok: boolean;
  status: number;
  text: () => Promise<string>;
}

type SourceFetcher = (input: string) => Promise<SourceFetchResponse>;

const isBrowserRuntime = typeof window !== "undefined";
const DEFAULT_SCAN_LIMIT = 5;

const LIVE_MASJID_ROW_PATTERN =
  /(?<recordedAt>\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})\s*(?<size>\d+(?:\.\d+)?\s*(?:KB|MB|GB))\s*(?<duration>\d{2}:\d{2}:\d{2})/g;

const weekdayFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  timeZone: "UTC",
});

export const MIXLR_RECORDINGS_URL = "https://ihilal.mixlr.com/recordings";
export const MEGA_DRIVE_SHARE_URL = "https://mega.nz/folder/pgdylAqC#rDkFm-2q47L3LZujtOkw1w";
const MASJID_SITE_SCAN_URL = "https://alhilal.co.za/2026.html";
export const MIXLR_SOURCE_CONFIG = {
  name: "Mixlr",
  recordingsUrl: MIXLR_RECORDINGS_URL,
  scanIntervalMinutes: 10,
} as const;

export const LIVE_MASJID_SOURCE_CONFIG: LiveMasjidSourceConfig = {
  name: "Live Masjid",
  slug: "ihilal",
  recordingsUrl: "https://www.livemasjid.com/ihilal",
  cdnBaseUrl: "https://cdn.livemasjid.com/ihilal",
  scanIntervalMinutes: 10,
};

export const MASJID_SITE_SOURCE_CONFIG: MasjidSiteSourceConfig = {
  name: "Masjid Site",
  baseUrl: "https://alhilal.co.za",
  year: 2026,
  pages: [
    { label: "Fajr", slug: "fajr", pattern: "{year}{slug}.html" },
    { label: "Jumuah", slug: "jumuah", pattern: "{year}{slug}.html" },
    { label: "Special", slug: "special", pattern: "{year}{slug}.html" },
    { label: "Nikah", slug: "nikahs", pattern: "{year}{slug}.html" },
    { label: "Ramadaan Special", slug: "ramadaan_special_programmes", pattern: "{year}_{slug}.html" },
    { label: "Ramadaan Last 10", slug: "ramadaan_last_10_days", pattern: "{year}_{slug}.html" },
    { label: "Ramadaan Morning", slug: "ramadaan_morning_discourses", pattern: "{year}_{slug}.html" },
  ],
};

const MIXLR_EMPTY_PAGE_CONTENT = "ihilal does not have any recordings.";

const LIVE_MASJID_FALLBACK_PAGE_CONTENT = `
Date (Africa/Johannesburg)SizeDurationGet
2026-04-04 19:20:543.69 MB00:10:46
2026-04-04 19:10:271.24 MB00:04:20
2026-04-04 17:53:203.43 MB00:11:59
2026-04-04 17:00:358.54 MB00:29:51
2026-04-04 16:45:101.37 MB00:03:59
2026-04-04 12:30:412.61 MB00:09:06
`;

const MASJID_SITE_FALLBACK_ITEMS: SourceScanItem[] = [
  {
    id: "masjid-site-fajr-2026-04-03",
    title: "Fajr • 03-April-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/03-April-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-fajr-2026-04-02",
    title: "Fajr • 02-April-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/02-April-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-jumuah-2026-04-03",
    title: "Jumuah • 03-April-2026-Jummuah-Moulana-Ilyas-Patel.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/03-April-2026-Jummuah-Moulana-Ilyas-Patel.mp3",
  },
  {
    id: "masjid-site-special-2026-03-21",
    title: "Special • 21-March-2026-Eid-Ul-Fitr-Gah-Moulana-A.S-Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/03/21-March-2026-Eid-Ul-Fitr-Gah-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-special-2026-02-03",
    title: "Special • 03-February-2026-Laylatul-Baraah-Moulana-A.S-Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/02/03-February-2026-Laylatul-Baraah-Moulana-A.S-Khatani.mp3",
  },
];

const defaultSourceFetcher: SourceFetcher = async (input: string) => {
  const response = await fetch(input);

  return {
    ok: response.ok,
    status: response.status,
    text: () => response.text(),
  };
};

const getUniqueMatches = (pageContent: string, pattern: RegExp) =>
  Array.from(pageContent.matchAll(pattern))
    .map(match => match[0].trim())
    .map(value => value.replace(/\s+/g, ""))
    .filter((value, index, values) => values.indexOf(value) === index);

const createSourceScanSummary = ({
  sourceName,
  provider,
  scanUrl,
  scannedAt,
  transport,
  status,
  message,
  items,
}: SourceScanSummary) => ({
  sourceName,
  provider,
  scanUrl,
  scannedAt,
  transport,
  status,
  message,
  items,
});

export const DASHBOARD_SOURCES: Source[] = [
  {
    name: MASJID_SITE_SOURCE_CONFIG.name,
    type: "edited",
    icon: "globe",
    status: "active",
    provider: "masjid-site",
    lastSync: "15 min ago",
    newFiles: 3,
    scanUrl: MASJID_SITE_SCAN_URL,
    scannerMode: "recordings-page",
  },
  {
    name: "Mega Drive",
    type: "edited",
    icon: "cloud",
    status: "active",
    provider: "mega-drive",
    lastSync: "1 hour ago",
    newFiles: 0,
    scanUrl: MEGA_DRIVE_SHARE_URL,
    scannerMode: "manual",
  },
  {
    name: "Mixlr",
    type: "live",
    icon: "radio",
    status: "active",
    provider: "mixlr",
    scanUrl: MIXLR_RECORDINGS_URL,
    scannerMode: "recordings-page",
  },
  {
    name: LIVE_MASJID_SOURCE_CONFIG.name,
    type: "live",
    icon: "wifi",
    status: "active",
    provider: "livemasjid",
    scanUrl: LIVE_MASJID_SOURCE_CONFIG.recordingsUrl,
    scannerMode: "generated-cdn",
    audioUrlPattern: `${LIVE_MASJID_SOURCE_CONFIG.cdnBaseUrl}/${LIVE_MASJID_SOURCE_CONFIG.slug}-{YYYYMMDD}-{Weekday}-{HHMMSS}.mp3`,
  },
];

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
  const compactDate = datePart.replaceAll("-", "");
  const compactTime = timePart.replaceAll(":", "");
  const cdnBaseUrl = source.cdnBaseUrl.replace(/\/$/, "");

  return `${cdnBaseUrl}/${source.slug}-${compactDate}-${weekday}-${compactTime}.mp3`;
}

export function parseLiveMasjidRecordings(
  pageContent: string,
  source: LiveMasjidSourceConfig = LIVE_MASJID_SOURCE_CONFIG,
) {
  const items: LiveMasjidRecording[] = [];
  const seenAudioUrls = new Set<string>();

  for (const match of pageContent.matchAll(LIVE_MASJID_ROW_PATTERN)) {
    const recordedAt = match.groups?.recordedAt?.trim();
    const size = match.groups?.size?.replace(/\s+/g, " ").trim();
    const duration = match.groups?.duration?.trim();

    if (!recordedAt || !size || !duration) {
      continue;
    }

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

async function fetchSourcePage(
  url: string,
  fallbackPageContent: string,
  fetcher: SourceFetcher = defaultSourceFetcher,
) {
  if (isBrowserRuntime) {
    return {
      pageContent: fallbackPageContent,
      transport: "snapshot" as const,
      errorMessage: "Browser runtime uses a local snapshot because direct cross-site fetches are blocked.",
    };
  }

  try {
    const response = await fetcher(url);

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    return {
      pageContent: await response.text(),
      transport: "live" as const,
      errorMessage: undefined,
    };
  } catch (error) {
    return {
      pageContent: fallbackPageContent,
      transport: "snapshot" as const,
      errorMessage: error instanceof Error ? error.message : "Source fetch failed",
    };
  }
}

export async function scanLiveMasjidSource({
  source = LIVE_MASJID_SOURCE_CONFIG,
  knownAudioUrls,
  limit,
  fetcher,
}: ScanLiveMasjidSourceOptions = {}) {
  const { pageContent, transport, errorMessage } = await fetchSourcePage(
    source.recordingsUrl,
    LIVE_MASJID_FALLBACK_PAGE_CONTENT,
    fetcher,
  );
  const result = findNewLiveMasjidRecordings(pageContent, {
    knownAudioUrls,
    limit,
    source,
  });

  return {
    pageContent,
    scannedAt: new Date().toISOString(),
    transport,
    errorMessage,
    ...result,
  };
}

export async function scanMixlrSource({ fetcher }: ScanSourceOptions = {}): Promise<SourceScanSummary> {
  const { pageContent, transport, errorMessage } = await fetchSourcePage(
    MIXLR_SOURCE_CONFIG.recordingsUrl,
    MIXLR_EMPTY_PAGE_CONTENT,
    fetcher,
  );
  const hasNoRecordings = /does not have any recordings/i.test(pageContent);

  if (hasNoRecordings) {
    return createSourceScanSummary({
      sourceName: MIXLR_SOURCE_CONFIG.name,
      provider: "mixlr",
      scanUrl: MIXLR_SOURCE_CONFIG.recordingsUrl,
      scannedAt: new Date().toISOString(),
      transport,
      status: "empty",
      message:
        transport === "live"
          ? "No archived recordings found on Mixlr."
          : `Showing browser-safe Mixlr snapshot${errorMessage ? ` (${errorMessage})` : ""}.`,
      items: [],
    });
  }

  const items = getUniqueMatches(pageContent, /https?:\/\/[^\s"'`]+\.mp3/gi)
    .slice(0, 5)
    .map(audioUrl => ({
      id: audioUrl,
      title: audioUrl.split("/").pop() ?? audioUrl,
      audioUrl,
    }));

  return createSourceScanSummary({
    sourceName: MIXLR_SOURCE_CONFIG.name,
    provider: "mixlr",
    scanUrl: MIXLR_SOURCE_CONFIG.recordingsUrl,
    scannedAt: new Date().toISOString(),
    transport,
    status: items.length > 0 ? "success" : "empty",
    message:
      items.length > 0
        ? `${transport === "live" ? "Found" : "Loaded"} ${items.length} Mixlr recording URL${items.length === 1 ? "" : "s"}.`
        : transport === "live"
          ? "Recordings page responded, but no downloadable URLs were detected."
          : `Showing browser-safe Mixlr snapshot${errorMessage ? ` (${errorMessage})` : ""}.`,
    items,
  });
}

export async function scanMasjidSiteSource({
  fetcher,
  limit = DEFAULT_SCAN_LIMIT,
}: ScanSourceOptions & { limit?: number } = {}): Promise<SourceScanSummary> {
  if (isBrowserRuntime) {
    return createSourceScanSummary({
      sourceName: MASJID_SITE_SOURCE_CONFIG.name,
      provider: "masjid-site",
      scanUrl: MASJID_SITE_SCAN_URL,
      scannedAt: new Date().toISOString(),
      transport: "snapshot",
      status: "success",
      message: "Loaded browser-safe Masjid Site snapshot from the embedded iframe audio pages.",
      items: MASJID_SITE_FALLBACK_ITEMS.slice(0, limit),
    });
  }

  const sourceFetcher: SourceFetcher = fetcher ?? defaultSourceFetcher;

  const items: SourceScanItem[] = [];
  const seenAudioUrls = new Set<string>();

  for (const page of MASJID_SITE_SOURCE_CONFIG.pages) {
    if (items.length >= limit) {
      break;
    }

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

    for (const audioUrl of audioUrls) {
      if (items.length >= limit) {
        break;
      }

      if (seenAudioUrls.has(audioUrl)) {
        continue;
      }

      seenAudioUrls.add(audioUrl);
      items.push({
        id: audioUrl,
        title: `${page.label} • ${audioUrl.split("/").pop() ?? audioUrl}`,
        audioUrl,
      });
    }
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
    items,
  });
}

export async function scanConfiguredAudioSources(limit = DEFAULT_SCAN_LIMIT): Promise<SourceScanSummary[]> {
  const [masjidSiteResult, mixlrResult, liveMasjidResult] = await Promise.all([
    scanMasjidSiteSource({ limit }),
    scanMixlrSource(),
    scanLiveMasjidSource({ limit }),
  ]);

  return [
    masjidSiteResult,
    mixlrResult,
    {
      sourceName: LIVE_MASJID_SOURCE_CONFIG.name,
      provider: "livemasjid",
      scanUrl: LIVE_MASJID_SOURCE_CONFIG.recordingsUrl,
      scannedAt: liveMasjidResult.scannedAt,
      transport: liveMasjidResult.transport,
      status: liveMasjidResult.items.length > 0 ? "success" : "empty",
      message:
        liveMasjidResult.items.length > 0
          ? `${liveMasjidResult.transport === "live" ? "Generated" : "Loaded"} ${liveMasjidResult.items.length} audio URL${liveMasjidResult.items.length === 1 ? "" : "s"} from the latest Live Masjid rows${liveMasjidResult.errorMessage ? ` (${liveMasjidResult.errorMessage})` : ""}.`
          : `No new Live Masjid recordings were detected${liveMasjidResult.errorMessage ? ` (${liveMasjidResult.errorMessage})` : ""}.`,
      items: liveMasjidResult.items.map(item => ({
        id: item.dedupeKey,
        title: `${LIVE_MASJID_SOURCE_CONFIG.slug}-${item.recordedAt.replace(/[-:\s]/g, "")}.mp3`,
        recordedAt: item.recordedAt,
        size: item.size,
        duration: item.duration,
        audioUrl: item.audioUrl,
      })),
    },
  ];
}
