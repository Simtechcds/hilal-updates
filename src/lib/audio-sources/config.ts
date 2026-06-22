import type { LiveMasjidSourceConfig, MasjidSiteSourceConfig } from "./types";

export const MIXLR_RECORDINGS_URL = "https://ihilal.mixlr.com/recordings";
export const MEGA_DRIVE_SHARE_URL = "https://mega.nz/folder/wwlimDBS#Ep4AuLoTpLyNel65CXYiYQ";

export const MEGA_FOLDER_LINKS: Array<{ section: string; shareUrl: string }> = [
  { section: "Morning", shareUrl: "https://mega.nz/folder/wwlimDBS#Ep4AuLoTpLyNel65CXYiYQ" },
  { section: "Jumuah", shareUrl: "https://mega.nz/folder/Np9HGAyB#tnlvytvggIZ3tlhwkrC_0A" },
  { section: "Shubguzari", shareUrl: "https://mega.nz/folder/t4NBlYaK#VkvQPOm3-EDfTULPI5sSQQ" },
  { section: "Shubguzari", shareUrl: "https://mega.nz/folder/lsMzRLgC#QTuBj5UzLncmxjxVXX8hUQ" },
  { section: "Shubguzari", shareUrl: "https://mega.nz/folder/09EBQD4Q#Q7-GQ0hh-ooWmj4xLAVEIw" },
  { section: "Special", shareUrl: "https://mega.nz/folder/ZgFhyYTZ#bLC6bt-OhTCEKOKtjHMO2Q" },
  { section: "Jalsa", shareUrl: "https://mega.nz/folder/o4N3WRSB#vmDqzUfRaEBSGoPnpQpd0g" },
];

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
