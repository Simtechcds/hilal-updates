import { Cloud, Globe, Radio, Wifi } from "lucide-react";
import { MASJID_SITE_SOURCE_CONFIG } from "@/lib/audio-sources/index";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/index";
import type { ExistingAudioFeed, LikelyLiveMasjidType } from "./types";

export const iconMap = {
  globe: Globe,
  cloud: Cloud,
  radio: Radio,
  wifi: Wifi,
};

export const likelyLiveMasjidTypeStyles: Record<LikelyLiveMasjidType, string> = {
  "Likely Adhan": "border-yellow-700/30 bg-yellow-700/10 text-yellow-800",
  "Likely Salaah": "border-pink-700/30 bg-pink-700/10 text-pink-800",
  "Likely Program": "border-blue-700/30 bg-blue-700/10 text-blue-800",
};

export const scanStatusStyles: Record<SourceScanSummary["status"], string> = {
  success: "border-green-700/30 bg-green-700/10 text-green-800",
  empty: "border-destructive/30 bg-destructive/10 text-destructive",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
};

export const scanStatusLabels: Record<SourceScanSummary["status"], string> = {
  success: "Scan ready",
  empty: "No new audio",
  error: "Scan error",
};

export const transportStyles: Record<SourceScanSummary["transport"], string> = {
  live: "border-blue-700/30 bg-blue-700/10 text-blue-800",
  snapshot: "border-violet-500/30 bg-violet-500/10 text-violet-600",
};

export const statusBannerStyles = {
  active: "border-primary/30 bg-primary/10 text-primary",
  complete: "border-green-700/30 bg-green-700/10 text-green-800",
} as const;

export const sourceItemStateStyles: Record<NonNullable<SourceScanItem["state"]>, string> = {
  new: "border-green-700/30 bg-green-700/10 text-green-800",
  duplicate: "border-violet-500/30 bg-violet-500/10 text-violet-600",
};

export const sourceItemStateLabels: Record<NonNullable<SourceScanItem["state"]>, string> = {
  new: "New",
  duplicate: "Exists",
};

export const sourceMatchReasonLabels: Record<NonNullable<SourceScanItem["matchReason"]>, string> = {
  "episode-id": "matched by episode link",
  "date-speaker": "matched by date + speaker",
  "date-category-name": "matched by date + title",
  "date-size": "matched by date + file size",
  "date-duration": "matched by date + duration",
  "date-only": "matched by recording date",
  name: "matched by title",
  pipeline: "already in review / published",
};

export const sourceFilterTabs = [
  { id: "masjid-site", label: "Masjid Site" },
  { id: "mega-drive", label: "MEGA" },
  { id: "livemasjid", label: "Live Masjid" },
  { id: "mixlr", label: "Mixlr" },
  { id: "all", label: "All" },
] as const;

export const existingFilterTabs = [
  { id: "rss", label: "Podcast (RSS)" },
  { id: "csv", label: "Sheet (CSV)" },
  { id: "all", label: "All" },
] as const;

export const MEGA_SECTION_PRIORITY = ["Morning", "Jumuah", "Shubguzari", "Special", "Jalsa"] as const;

export const EXISTING_AUDIO_CSV_DEFAULT_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQR9ZV9N6lvadIblIT0i0-PE_p5NxEzggBmzmkEEpgjnHkh-9NfX2obhZ9hUMlATxybubAqzIPtoiTk/pub?gid=1613549424&single=true&output=csv";
export const LOOKBACK_OPTIONS = Array.from({ length: 15 }, (_, index) => String(index + 1));
export const LIVE_MASJID_DAY_OPTIONS = Array.from({ length: 7 }, (_, index) => String(index + 1));
export const MASJID_SITE_DAY_OPTIONS = Array.from({ length: 10 }, (_, index) => String(index + 1));
export const DATE_MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  septembert: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};
export const LIKELY_LIVE_MASJID_TYPES = ["Likely Adhan", "Likely Salaah", "Likely Program"] as const;
export const MASJID_SITE_SECTION_LABELS = MASJID_SITE_SOURCE_CONFIG.pages.map((page) => page.label);
export const RSS_FEED_TABS = [
  { id: "morning", label: "Morning" },
  { id: "jumuah", label: "Jumuah" },
  { id: "special", label: "Special" },
  { id: "nikah", label: "Nikah" },
  { id: "shubguzari", label: "Shubguzari" },
  { id: "ramadaan", label: "Ramadaan" },
  { id: "other", label: "Other" },
] as const;

export type RssFeedTabId = (typeof RSS_FEED_TABS)[number]["id"];

export const CSV_CATEGORY_TABS = [
  { id: "morning", label: "Morning" },
  { id: "jumuah", label: "Jumuah" },
  { id: "special", label: "Special" },
  { id: "nikah", label: "Nikah" },
  { id: "shubguzari", label: "Shubguzari" },
  { id: "ramadaan", label: "Ramadaan" },
  { id: "jalsa", label: "Jalsa" },
  { id: "other", label: "Other" },
] as const;

export type CsvCategoryTabId = (typeof CSV_CATEGORY_TABS)[number]["id"];

export const EXISTING_AUDIO_FEEDS_VERSION = 2;

export const DEFAULT_RSS_FEEDS = [
  { id: "morning-program", category: "Morning Program", url: "https://feeds.captivate.fm/morning-program/", enabled: true },
  { id: "jumuah", category: "Jumuah", url: "https://feeds.captivate.fm/jumuah/", enabled: true },
  { id: "special-program", category: "Special Program", url: "https://feeds.captivate.fm/special-program/", enabled: true },
  { id: "nikah-collection", category: "Nikah Collection", url: "https://feeds.captivate.fm/nikah-collection/", enabled: true },
  { id: "ramadaan-2026", category: "Ramadaan 2026", url: "https://feeds.captivate.fm/ramadaan-2026/", enabled: false },
  { id: "ramadaan-2025", category: "Ramadaan 2025", url: "https://feeds.captivate.fm/ramadaan-2025/", enabled: false },
  { id: "ramadaan-2024", category: "Ramadaan 2024", url: "https://feeds.captivate.fm/ramadaan-2024/", enabled: false },
  { id: "ramadaan-2023", category: "Ramadaan 2023", url: "https://feeds.captivate.fm/ramadaan-2023/", enabled: false },
  { id: "ramadaan-2022", category: "Ramadaan 2022", url: "https://feeds.captivate.fm/ramadaan-2022/", enabled: false },
  { id: "ramadaan-2021", category: "Ramadaan 2021", url: "https://feeds.captivate.fm/ramadaan-2021/", enabled: false },
  { id: "ramadaan-2020", category: "Ramadaan 2020", url: "https://feeds.captivate.fm/ramadaan-2020/", enabled: false },
  { id: "ramadaan-2019", category: "Ramadaan 2019", url: "https://feeds.captivate.fm/ramadaan-2019/", enabled: false },
  { id: "jalsa-collection", category: "Jalsa Collection", url: "https://feeds.captivate.fm/h-jalsa-collection/", enabled: false },
  { id: "miscellaneous", category: "Miscellaneous", url: "https://feeds.captivate.fm/miscellaneous/", enabled: false },
  { id: "shubguzari-after-asr", category: "Shubguzari After Asar", url: "https://feeds.captivate.fm/shubguzari-after-asr/", enabled: true },
  { id: "shubguzari-after-maghrib", category: "Shubguzari After Maghrib", url: "https://feeds.captivate.fm/shubguzari-after/", enabled: true },
  { id: "shubguzari-hayaatus-sahaba", category: "Shubguzari Hayaatus Sahaba", url: "https://feeds.captivate.fm/shubguzari-hayaatus/", enabled: true },
  { id: "shubguzari-saturday", category: "Shubguzari Saturday", url: "https://feeds.captivate.fm/shubguzari-saturday/", enabled: true },
] satisfies ExistingAudioFeed[];

export const existingAudioResultStyles: Record<import("./types").ExistingAudioScanResult["status"], string> = {
  success: "border-green-700/30 bg-green-700/10 text-green-800",
  configured: "border-blue-600/30 bg-blue-600/10 text-blue-700",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
};
export const neutralSlateButtonClass = "border-slate-400/50 bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-800";
export const clearPreviewButtonClass = "border-orange-600/30 bg-orange-600/10 text-orange-700 hover:bg-orange-600/15 hover:text-orange-800";
export const mutedMetadataBadgeClass = "rounded-full border border-slate-300/80 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700";
export const blueMetadataBadgeClass = "rounded-full border border-blue-300/80 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700";
export const cardMetaBadgeClass = "inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold leading-none";
export const cardNeutralBadgeClass = `${cardMetaBadgeClass} border-slate-300/80 bg-slate-100 text-slate-700`;
export const cardSummaryBadgeClass = `${cardMetaBadgeClass} border-border/60 bg-white/75 text-foreground`;
export const cardSubtextClass = "text-xs leading-relaxed text-muted-foreground";
export const cardTitleClass = "text-[15px] font-semibold leading-tight text-foreground";
export const cardSubtitleClass = "truncate text-xs text-muted-foreground";
export const cardActionButtonClass = "w-full rounded-xl border border-border/60 bg-white/75 px-3 py-2.5 text-center text-sm font-semibold text-foreground transition-colors hover:bg-white/75";
export const cardCountValueClass = "text-3xl font-semibold leading-none text-primary";
export const cardCountLabelClass = "mt-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground";

export const liveMasjidFilterButtonStyles = {
  active: "border-green-700/30 bg-green-700 text-white",
  inactive: "border-slate-300/80 bg-slate-100 text-slate-700 hover:bg-slate-200/80",
} as const;
export const masjidSiteFilterButtonStyles = {
  active: "border-violet-500/30 bg-violet-500/10 text-violet-700",
  inactive: "border-slate-300/80 bg-slate-100 text-slate-700 hover:bg-slate-200/80",
} as const;
