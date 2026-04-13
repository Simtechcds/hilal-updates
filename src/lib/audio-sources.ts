import type { Source, SourceProvider } from "@/types/dashboard";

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
  section?: string;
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

const isBrowserRuntime = typeof globalThis.window !== "undefined";
const DEFAULT_SCAN_LIMIT = 5;

const LIVE_MASJID_ROW_PATTERN =
  /(?<recordedAt>\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})\s*(?<size>\d+(?:\.\d+)?\s*(?:KB|MB|GB))\s*(?<duration>\d{2}:\d{2}:\d{2})/g;

const weekdayFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  timeZone: "UTC",
});

export const MIXLR_RECORDINGS_URL = "https://ihilal.mixlr.com/recordings";
export const MEGA_DRIVE_SHARE_URL = "https://mega.nz/folder/TA1UETxK#NfLn8Gpg7l3nNuFZE3S_Mw";

/**
 * MEGA has separate shared folder links per category.
 * Each folder may contain subfolders (e.g. months).
 * The scan service traverses all subfolders recursively.
 */
export const MEGA_FOLDER_LINKS: Array<{ section: string; shareUrl: string }> = [
  { section: "Morning",    shareUrl: "https://mega.nz/folder/TA1UETxK#NfLn8Gpg7l3nNuFZE3S_Mw" },
  { section: "Jumuah",     shareUrl: "https://mega.nz/folder/dtsDSIoa#Ep4AuLoTpLyNel65CXYiYQ" },
  { section: "Shubguzari", shareUrl: "https://mega.nz/folder/dwd0kJpD#VkvQPOm3-EDfTULPI5sSQQ" },
  { section: "Special",    shareUrl: "https://mega.nz/folder/Rk1mQQ6b#bLC6bt-OhTCEKOKtjHMO2Q" },
  { section: "Jalsa",      shareUrl: "https://mega.nz/folder/o4N3WRSB#vmDqzUfRaEBSGoPnpQpd0g" },
  // Ramadaan 2026 completed — re-enable for 2027
  // { section: "Ramadaan", shareUrl: "" },
];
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
const LIVE_MASJID_RSS_URL = `https://www.livemasjid.com/api/get_mountrecordings.php?mountname=${LIVE_MASJID_SOURCE_CONFIG.slug}&feeditems=25`;

export const MASJID_SITE_SOURCE_CONFIG: MasjidSiteSourceConfig = {
  name: "Masjid Site",
  baseUrl: "https://alhilal.co.za",
  year: 2026,
  pages: [
    { label: "Fajr", slug: "fajr", pattern: "{year}{slug}.html" },
    { label: "Jumuah", slug: "jumuah", pattern: "{year}{slug}.html" },
    { label: "Nikah", slug: "nikahs", pattern: "{year}{slug}.html" },
    { label: "Special", slug: "special", pattern: "{year}{slug}.html" },
    { label: "Ramadaan", slug: "ramadaan", pattern: "{year}{slug}.html" },
  ],
};

const MIXLR_EMPTY_PAGE_CONTENT = "ihilal does not have any recordings.";

const LIVE_MASJID_FALLBACK_PAGE_CONTENT = `
Date (Africa/Johannesburg)SizeDurationGet
2026-03-26 05:36:027.73 MB00:27:01
2026-03-26 12:15:281.27 MB00:04:26
2026-03-26 12:21:561015.07 KB00:03:28
2026-03-26 12:32:052.49 MB00:08:42
2026-03-26 16:59:501.72 MB00:05:01
2026-03-26 17:16:292.9 MB00:10:08
2026-03-26 18:04:044.61 MB00:13:25
2026-03-26 19:20:04865.54 KB00:02:57
2026-03-26 19:31:214.16 MB00:12:07
2026-03-27 05:36:344 MB00:14:00
2026-03-27 12:10:0615.83 MB00:46:06
2026-03-27 12:57:156.43 MB00:18:43
2026-03-27 13:18:323.33 MB00:11:37
2026-03-27 17:00:35998.81 KB00:02:50
2026-03-27 17:16:199.43 MB00:32:57
2026-03-27 18:03:1828.56 MB01:39:50
2026-03-27 19:45:133.07 MB00:08:56
2026-03-27 20:00:143.35 MB00:11:43
2026-03-27 20:22:096.03 MB00:21:05
2026-03-28 05:36:3212.85 MB00:44:54
2026-03-28 12:15:20927.54 KB00:03:10
2026-03-28 12:31:042.96 MB00:10:21
2026-03-28 16:31:199.75 MB00:34:05
2026-03-28 17:16:203.01 MB00:10:32
2026-03-28 18:01:185.07 MB00:14:46
2026-03-28 19:20:33911.36 KB00:03:07
2026-03-28 19:31:183.16 MB00:11:03
2026-03-29 05:36:348.53 MB00:29:49
2026-03-29 12:15:051.09 MB00:03:48
2026-03-29 12:31:232.79 MB00:09:45
2026-03-29 17:01:181.3 MB00:03:47
2026-03-29 17:05:29436.4 KB00:01:29
2026-03-29 17:16:162.74 MB00:09:35
2026-03-29 17:26:568.65 MB00:30:13
2026-03-29 18:00:025.25 MB00:15:18
2026-03-29 19:20:30934.45 KB00:03:11
2026-03-29 19:31:223.71 MB00:12:58
2026-03-30 05:35:457.99 MB00:27:56
2026-03-30 12:15:03911.01 KB00:03:07
2026-03-30 12:31:162.44 MB00:08:31
2026-03-30 17:00:441.26 MB00:03:39
2026-03-30 17:16:153.02 MB00:10:33
2026-03-30 17:59:294.91 MB00:14:17
2026-03-30 19:20:151.3 MB00:04:32
2026-03-30 19:30:544.03 MB00:11:45
2026-03-31 05:45:518.04 MB00:28:06
2026-03-31 12:15:421.19 MB00:04:09
2026-03-31 12:30:372.47 MB00:08:38
2026-03-31 16:46:361.41 MB00:04:06
2026-03-31 17:01:313.22 MB00:11:14
2026-03-31 17:58:294.82 MB00:14:03
2026-03-31 19:20:321.15 MB00:04:01
2026-03-31 19:30:584.11 MB00:11:58
2026-04-01 05:45:447.96 MB00:27:49
2026-04-01 12:16:271.16 MB00:04:03
2026-04-01 12:31:262.61 MB00:09:07
2026-04-01 16:46:072.11 MB00:06:08
2026-04-01 17:00:592.62 MB00:09:10
2026-04-01 17:57:264.79 MB00:13:57
2026-04-01 19:20:301.11 MB00:03:52
2026-04-01 19:30:553.88 MB00:11:18
2026-04-02 05:45:218.1 MB00:28:18
2026-04-02 12:17:191006.52 KB00:03:26
2026-04-02 12:30:502.52 MB00:08:48
2026-04-02 16:46:181.44 MB00:04:12
2026-04-02 17:00:592.91 MB00:10:10
2026-04-02 17:55:273.62 MB00:12:39
2026-04-02 19:21:361.23 MB00:04:18
2026-04-02 19:30:594.13 MB00:12:02
2026-04-03 05:45:548.07 MB00:28:13
2026-04-03 12:10:3913.01 MB00:37:53
2026-04-03 12:52:315.74 MB00:16:43
2026-04-03 16:45:071.29 MB00:03:45
2026-04-03 17:00:4010.94 MB00:38:15
2026-04-03 17:54:375.52 MB00:16:05
2026-04-03 18:15:3625.54 MB01:29:15
2026-04-03 19:49:261.24 MB00:04:20
2026-04-03 19:59:594.73 MB00:16:31
2026-04-03 20:20:358.79 MB00:30:44
2026-04-04 05:45:484.25 MB00:12:22
2026-04-04 06:01:037.29 MB00:25:29
2026-04-04 12:15:401.11 MB00:03:53
2026-04-04 12:30:412.61 MB00:09:06
2026-04-04 16:45:101.37 MB00:03:59
2026-04-04 17:00:358.54 MB00:29:51
2026-04-04 17:53:203.43 MB00:11:59
2026-04-04 19:10:271.24 MB00:04:20
2026-04-04 19:20:543.69 MB00:10:46
2026-04-05 05:21:46898.36 KB00:03:04
2026-04-05 05:45:308.69 MB00:30:23
2026-04-05 12:16:111.38 MB00:04:50
2026-04-05 12:30:472.39 MB00:08:21
2026-04-05 16:45:391.93 MB00:05:38
2026-04-05 17:00:422.84 MB00:09:56
2026-04-05 17:52:173.63 MB00:12:41
2026-04-05 19:10:201.13 MB00:03:58
2026-04-05 19:20:483.8 MB00:11:04
2026-04-06 05:45:248.58 MB00:29:58
2026-04-06 12:16:131.56 MB00:05:27
2026-04-06 12:30:223.27 MB00:09:32
2026-04-07 05:45:308.25 MB00:28:50
2026-04-07 12:16:201.42 MB00:04:58
2026-04-07 12:31:152.89 MB00:10:06
2026-04-07 16:46:151.68 MB00:04:54
2026-04-07 17:01:082.95 MB00:10:19
2026-04-07 17:54:284.12 MB00:12:01
2026-04-07 19:21:051.19 MB00:04:09
2026-04-07 19:31:183.94 MB00:11:29
`;

const MASJID_SITE_FALLBACK_ITEMS: SourceScanItem[] = [
  {
    id: "masjid-site-fajr-2026-04-08",
    title: "Fajr • 08 April 2026 - Morning Discourses - Moulana Zahir Karim.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/08-April-2026-Morning-Discourses-Moulana-Zahir-Karim.mp3",
  },
  {
    id: "masjid-site-fajr-2026-04-07",
    title: "Fajr • 07 April 2026 - Morning Discourses - Moulana A.S Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/07-April-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-fajr-2026-04-06",
    title: "Fajr • 06 April 2026 - Morning Discourses - Moulana A.S Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/06-April-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-fajr-2026-04-05",
    title: "Fajr • 05 April 2026 - Morning Discourses - Moulana A.S Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/05-April-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-fajr-2026-04-03",
    title: "Fajr • 03 April 2026 - Morning Discourses - Moulana A.S Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/03-April-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-fajr-2026-04-02",
    title: "Fajr • 02 April 2026 - Morning Discourses - Moulana A.S Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/02-April-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-fajr-2026-04-01",
    title: "Fajr • 01 April 2026 - Morning Discourses - Moulana A.S Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/01-April-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-fajr-2026-03-31",
    title: "Fajr • 31 March 2026 - Morning Discourses - Moulana A.S Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/03/31-March-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-jumuah-2026-04-03",
    title: "Jumuah • 03-April-2026-Jummuah-Moulana-Ilyas-Patel.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/03-April-2026-Jummuah-Moulana-Ilyas-Patel.mp3",
  },
  {
    id: "masjid-site-jumuah-2026-03-27",
    title: "Jumuah • 27-March-2026-Jummuah-Moulana-A.S-Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/03/27-March-2026-Jummuah-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-nikah-2026-04-05",
    title: "Nikah • 05-April-2026-Nikah-Khuthbah-Moulana-A.S-Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/04/05-April-2026-Nikah-Khuthbah-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-special-2026-03-21",
    title: "Special • 21-March-2026-Eid-Ul-Fitr-Gah-Moulana-A.S-Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/03/21-March-2026-Eid-Ul-Fitr-Gah-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-special-2026-03-20",
    title: "Special • 20-March-2026-Khatmul-Quran-Moulana-A.S-Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/03/20-March-2026-Khatmul-Quran-Moulana-A.S-Khatani.mp3",
  },
  {
    id: "masjid-site-ramadaan-2026-03-29",
    title: "Ramadaan • 29-March-2026-Ramadaan-Program-Moulana-A.S-Khatani.mp3",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/03/29-March-2026-Ramadaan-Program-Moulana-A.S-Khatani.mp3",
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
}: SourceScanSummary): SourceScanSummary => ({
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
    newFiles: 5,
    scanUrl: MEGA_DRIVE_SHARE_URL,
    scannerMode: "live-folder",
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
  const compactDate = datePart.split("-").join("");
  const compactTime = timePart.split(":").join("");
  const cdnBaseUrl = source.cdnBaseUrl.replace(/\/$/, "");

  return `${cdnBaseUrl}/${source.slug}-${compactDate}-${weekday}-${compactTime}.mp3`;
}

function parseLiveMasjidRecordedAt(recordedAt: string) {
  const normalizedRecordedAt = recordedAt.trim().replace(/\s+/, " ");
  const timestamp = Date.parse(normalizedRecordedAt.replace(" ", "T"));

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
  const match = pubDate.match(/(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s+(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})\s+(\d{2}:\d{2}:\d{2})/);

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
  if (isBrowserRuntime) {
    try {
      const response = await fetch(`/api/scan-live-masjid?limit=${limit ?? DEFAULT_SCAN_LIMIT}`);
      const payload = (await response.json()) as {
        ok: boolean;
        error?: string;
        result?: ReturnType<typeof findNewLiveMasjidRecordings> & {
          pageContent: string;
          scannedAt: string;
          transport: "live" | "snapshot";
          errorMessage?: string;
        };
      };

      if (!response.ok || !payload.ok || !payload.result) {
        throw new Error(payload.error || "Unable to scan Live Masjid.");
      }

      return payload.result;
    } catch (error) {
      const fallbackResult = findNewLiveMasjidRecordings(LIVE_MASJID_FALLBACK_PAGE_CONTENT, {
        knownAudioUrls,
        limit,
        source,
      });

      return {
        pageContent: LIVE_MASJID_FALLBACK_PAGE_CONTENT,
        scannedAt: new Date().toISOString(),
        transport: "snapshot" as const,
        errorMessage: error instanceof Error ? error.message : "Live Masjid scan failed",
        ...fallbackResult,
      };
    }
  }

  const { pageContent, transport, errorMessage } = await fetchSourcePage(
    LIVE_MASJID_RSS_URL,
    LIVE_MASJID_FALLBACK_PAGE_CONTENT,
    fetcher,
  );
  const knownAudioUrlSet = new Set(knownAudioUrls ?? []);
  const latestItems =
    transport === "live"
      ? parseLiveMasjidRecordingsFromRss(pageContent, source)
      : parseLiveMasjidRecordings(pageContent, source);
  const newItems = latestItems
    .filter((item) => !knownAudioUrlSet.has(item.audioUrl))
    .slice(0, limit ?? DEFAULT_SCAN_LIMIT);

  return {
    pageContent,
    scannedAt: new Date().toISOString(),
    transport,
    errorMessage,
    items: newItems,
    stoppedOnKnownItem: newItems.length < latestItems.length,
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
    // Try live server-side scan via proxy first
    try {
      const response = await fetch(`/api/scan-masjid-site?limit=${limit}`);
      const payload = (await response.json()) as {
        ok: boolean;
        error?: string;
        summary?: SourceScanSummary;
      };

      if (response.ok && payload.ok && payload.summary) {
        return payload.summary;
      }
    } catch {
      // Fall through to fallback
    }

    // Fallback to embedded snapshot if server proxy unavailable
    return createSourceScanSummary({
      sourceName: MASJID_SITE_SOURCE_CONFIG.name,
      provider: "masjid-site",
      scanUrl: MASJID_SITE_SCAN_URL,
      scannedAt: new Date().toISOString(),
      transport: "snapshot",
      status: "success",
      message: "Loaded browser-safe Masjid Site snapshot (server scan unavailable).",
      items: MASJID_SITE_FALLBACK_ITEMS.slice(0, Math.max(limit * MASJID_SITE_SOURCE_CONFIG.pages.length, 20)).map((item) => ({
        ...item,
        section: item.title.split("•")[0]?.trim(),
        recordedAt: item.recordedAt ?? extractMasjidSiteRecordedAt(item.audioUrl ?? item.title),
      })),
    });
  }

  const sourceFetcher: SourceFetcher = fetcher ?? defaultSourceFetcher;

  const items: SourceScanItem[] = [];
  const itemsBySection = new Map<string, number>();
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

    for (const audioUrl of audioUrls) {
      const currentSectionCount = itemsBySection.get(page.label) ?? 0;

      if (currentSectionCount >= limit) {
        break;
      }

      if (seenAudioUrls.has(audioUrl)) {
        continue;
      }

      seenAudioUrls.add(audioUrl);
      items.push(createMasjidSiteItem(page, audioUrl));
      itemsBySection.set(page.label, currentSectionCount + 1);
    }
  }

  const discoveredSections = new Set(items.map((item) => item.section));
  const fallbackItems = MASJID_SITE_FALLBACK_ITEMS.map((item) => ({
    ...item,
    section: item.title.split("•")[0]?.trim(),
    recordedAt: item.recordedAt ?? extractMasjidSiteRecordedAt(item.audioUrl ?? item.title),
  }));

  for (const fallbackItem of fallbackItems) {
    if (!fallbackItem.section || discoveredSections.has(fallbackItem.section)) {
      continue;
    }

    const currentSectionCount = itemsBySection.get(fallbackItem.section) ?? 0;

    if (currentSectionCount >= limit) {
      continue;
    }

    if (seenAudioUrls.has(fallbackItem.audioUrl ?? fallbackItem.id)) {
      continue;
    }

    seenAudioUrls.add(fallbackItem.audioUrl ?? fallbackItem.id);
    items.push(fallbackItem);
    itemsBySection.set(fallbackItem.section, currentSectionCount + 1);
    discoveredSections.add(fallbackItem.section);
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

export async function scanMegaDriveSource({
  limit = 100,
}: { limit?: number } = {}): Promise<SourceScanSummary> {
  const allItems: SourceScanItem[] = [];
  const errors: string[] = [];

  const scanSingleFolder = async (folderConfig: { section: string; shareUrl: string }) => {
    try {
      if (!isBrowserRuntime) {
        const { scanMegaSharedFolder } = await import("../../worker/mega-scan-service.js");
        const result = await scanMegaSharedFolder({ shareUrl: folderConfig.shareUrl, limit }) as SourceScanSummary;
        // Override section with the configured section name
        return result.items.map((item: SourceScanItem) => ({
          ...item,
          section: item.section || folderConfig.section,
        }));
      }

      const response = await fetch(
        `/api/scan-mega?shareUrl=${encodeURIComponent(folderConfig.shareUrl)}&limit=${limit}`,
      );
      const payload = (await response.json()) as {
        ok: boolean;
        error?: string;
        summary?: SourceScanSummary;
      };

      if (!response.ok || !payload.ok || !payload.summary) {
        throw new Error(payload.error || `Unable to scan MEGA folder: ${folderConfig.section}`);
      }

      return payload.summary.items.map((item: SourceScanItem) => ({
        ...item,
        section: item.section || folderConfig.section,
      }));
    } catch (error) {
      errors.push(`${folderConfig.section}: ${error instanceof Error ? error.message : "scan failed"}`);
      return [];
    }
  };

  // Scan all configured MEGA folders in parallel
  const results = await Promise.all(MEGA_FOLDER_LINKS.map(scanSingleFolder));
  results.forEach((items) => allItems.push(...items));

  // Deduplicate by title
  const seen = new Set<string>();
  const dedupedItems = allItems.filter((item) => {
    const key = item.title.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Sort by most recent first
  dedupedItems.sort((a, b) => {
    const ta = a.recordedAt ? new Date(a.recordedAt).getTime() : 0;
    const tb = b.recordedAt ? new Date(b.recordedAt).getTime() : 0;
    return tb - ta;
  });

  const status = dedupedItems.length > 0 ? "success" : errors.length > 0 ? "error" : "empty";
  const message = dedupedItems.length > 0
    ? `Loaded ${dedupedItems.length} audio file${dedupedItems.length === 1 ? "" : "s"} from ${MEGA_FOLDER_LINKS.length} MEGA folder${MEGA_FOLDER_LINKS.length === 1 ? "" : "s"}.${errors.length > 0 ? ` (${errors.length} folder${errors.length === 1 ? "" : "s"} failed)` : ""}`
    : errors.length > 0
      ? `MEGA scan failed: ${errors.join("; ")}`
      : "No audio files found in MEGA folders.";

  return createSourceScanSummary({
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl: MEGA_FOLDER_LINKS[0]?.shareUrl ?? "",
    scannedAt: new Date().toISOString(),
    transport: "live",
    status: status as SourceScanSummary["status"],
    message,
    items: dedupedItems,
  });
}

export async function scanConfiguredAudioSources(
  options: number | { limit?: number; megaLimit?: number; liveMasjidLimit?: number } = DEFAULT_SCAN_LIMIT,
): Promise<SourceScanSummary[]> {
  const limit = typeof options === "number" ? options : options.limit ?? DEFAULT_SCAN_LIMIT;
  const megaLimit = typeof options === "number" ? options : options.megaLimit ?? 100;
  const liveMasjidLimit = typeof options === "number" ? options : options.liveMasjidLimit ?? limit;
  const [masjidSiteResult, megaDriveResult, mixlrResult, liveMasjidResult] = await Promise.all([
    scanMasjidSiteSource({ limit }),
    scanMegaDriveSource({ limit: megaLimit }),
    scanMixlrSource(),
    scanLiveMasjidSource({ limit: liveMasjidLimit }),
  ]);

  return [
    masjidSiteResult,
    megaDriveResult,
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
