import type { LiveMasjidSourceConfig, MasjidSiteSourceConfig } from "./types";

export const MIXLR_RECORDINGS_URL = "https://ihilal.mixlr.com/recordings";
export const MEGA_FOLDER_LINKS: Array<{ section: string; shareUrl: string }> = [
  { section: "Morning", shareUrl: "https://mega.nz/folder/0w8DyCyT#nW5-_7b4jkEXXireUdWcKQ" },
  { section: "Jumuah", shareUrl: "https://mega.nz/folder/IgMihZDL#TwkEzJiz6yd-qxPyHn2jJg" },
  { section: "Shubguzari", shareUrl: "https://mega.nz/folder/Y4EHCD6B#NFTyCOtH0syyY1oISL7GGA" },
  { section: "Special", shareUrl: "https://mega.nz/folder/I0NHgajK#JHGoiVMW63egFSQ2i9uwzA" },
  { section: "Jalsa", shareUrl: "https://mega.nz/folder/dtlnGapY#Gd4EnWxoV3XTN32waoMp6w" },
];

/** First folder link — used as the default scan URL for the MEGA Drive source card. */
export const MEGA_DRIVE_SHARE_URL = MEGA_FOLDER_LINKS[0].shareUrl;

export const MASJID_SITE_SCAN_URL = "https://alhilal.co.za/2026.html";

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
    { label: "Nikah", slug: "nikahs", pattern: "{year}{slug}.html" },
    { label: "Special", slug: "special", pattern: "{year}{slug}.html" },
  ],
};

export const MIXLR_EMPTY_PAGE_CONTENT = "ihilal does not have any recordings.";

export const DEFAULT_SCAN_LIMIT = 5;

export const LIVE_MASJID_RSS_FEED_ITEMS = 80;

export const LIVE_MASJID_RSS_URL = `https://www.livemasjid.com/api/get_mountrecordings.php?mountname=${LIVE_MASJID_SOURCE_CONFIG.slug}&feeditems=${LIVE_MASJID_RSS_FEED_ITEMS}`;
