import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Globe, Cloud, Radio, Wifi, CheckCircle, ExternalLink, Loader2, RefreshCw, Pencil, Plus, Trash2, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/sonner";
import { DASHBOARD_SOURCES, MASJID_SITE_SOURCE_CONFIG, MEGA_FOLDER_LINKS, scanConfiguredAudioSources } from "@/lib/audio-sources";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import type { AudioItem, Source } from "@/types/dashboard";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources";
import { AudioPreviewDialog } from "./AudioPreviewDialog";

const iconMap = {
  globe: Globe,
  cloud: Cloud,
  radio: Radio,
  wifi: Wifi,
};

const formatSourceDetail = (source: Source) => {
  if (source.audioUrlPattern) {
    return "Timestamp → CDN mp3 pattern";
  }

  if (source.scanUrl) {
    return source.scanUrl.replace(/^https?:\/\//, "");
  }

  return source.status === "monitoring" ? "Monitoring enabled" : "Source connected";
};

const formatScanTimestamp = (value: string) =>
  new Date(value).toLocaleString("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
  });

const formatDateBadge = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const normalizedDate = normalizeDateForMatch(value);

  if (!normalizedDate) {
    return value;
  }

  const parsedDate = new Date(`${normalizedDate}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) {
    return value;
  }

  return parsedDate.toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const parseSizeToMb = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const matchedValue = value.trim().match(/^(\d+(?:\.\d+)?)\s*(KB|MB|GB)$/i);

  if (!matchedValue) {
    return undefined;
  }

  const numericValue = Number(matchedValue[1]);
  const unit = matchedValue[2].toUpperCase();

  if (unit === "KB") {
    return numericValue / 1024;
  }

  if (unit === "GB") {
    return numericValue * 1024;
  }

  return numericValue;
};

const parseDurationToSeconds = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const parts = value.split(":").map(Number);

  if (parts.some(Number.isNaN)) {
    return undefined;
  }

  if (parts.length === 3) {
    const [hours, minutes, seconds] = parts;
    return (hours * 60 * 60) + (minutes * 60) + seconds;
  }

  if (parts.length === 2) {
    const [minutes, seconds] = parts;
    return (minutes * 60) + seconds;
  }

  return undefined;
};

const getLikelyLiveMasjidType = (item: SourceScanItem): LikelyLiveMasjidType | undefined => {
  const sizeInMb = parseSizeToMb(item.size);
  const durationInSeconds = parseDurationToSeconds(item.duration);

  if (sizeInMb !== undefined && sizeInMb < 2) {
    return "Likely Adhan";
  }

  if (
    (sizeInMb !== undefined && sizeInMb >= 2 && sizeInMb <= 4) ||
    (durationInSeconds !== undefined && durationInSeconds < 4 * 60)
  ) {
    return "Likely Salaah";
  }

  if (
    (sizeInMb !== undefined && sizeInMb > 4) ||
    (durationInSeconds !== undefined && durationInSeconds >= 4 * 60)
  ) {
    return "Likely Program";
  }

  return undefined;
};

const likelyLiveMasjidTypeStyles: Record<LikelyLiveMasjidType, string> = {
  "Likely Adhan": "border-yellow-700/30 bg-yellow-700/10 text-yellow-800",
  "Likely Salaah": "border-pink-700/30 bg-pink-700/10 text-pink-800",
  "Likely Program": "border-blue-700/30 bg-blue-700/10 text-blue-800",
};

const scanStatusStyles: Record<SourceScanSummary["status"], string> = {
  success: "border-green-700/30 bg-green-700/10 text-green-800",
  empty: "border-destructive/30 bg-destructive/10 text-destructive",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
};

const scanStatusLabels: Record<SourceScanSummary["status"], string> = {
  success: "Scan ready",
  empty: "No new audio",
  error: "Scan error",
};

const transportStyles: Record<SourceScanSummary["transport"], string> = {
  live: "border-blue-700/30 bg-blue-700/10 text-blue-800",
  snapshot: "border-violet-500/30 bg-violet-500/10 text-violet-600",
};

const statusBannerStyles = {
  active: "border-primary/30 bg-primary/10 text-primary",
  complete: "border-green-700/30 bg-green-700/10 text-green-800",
} as const;

const sourceItemStateStyles: Record<NonNullable<SourceScanItem["state"]>, string> = {
  new: "border-green-700/30 bg-green-700/10 text-green-800",
  duplicate: "border-violet-500/30 bg-violet-500/10 text-violet-600",
};

const sourceItemStateLabels: Record<NonNullable<SourceScanItem["state"]>, string> = {
  new: "New",
  duplicate: "Exists",
};

const sourceFilterTabs = [
  { id: "all", label: "All" },
  { id: "masjid-site", label: "Masjid Site" },
  { id: "mega-drive", label: "MEGA" },
  { id: "livemasjid", label: "Live Masjid" },
  { id: "mixlr", label: "Mixlr" },
] as const;

const existingFilterTabs = [
  { id: "all", label: "All" },
  { id: "csv", label: "Sheet (CSV)" },
  { id: "rss", label: "Podcast (RSS)" },
] as const;

const MEGA_SECTION_PRIORITY = ["Morning", "Jumuah", "Shubguzari", "Special", "Jalsa"] as const;
const getMegaSection = (item: SourceScanItem) => item.section?.trim() || "Other";

type FilterTab = {
  id: string;
  label: string;
};

const FilterTabs = ({
  tabs,
  activeTab,
  onChange,
  getCount,
}: {
  tabs: readonly FilterTab[];
  activeTab: string;
  onChange: (tabId: string) => void;
  getCount?: (tabId: string) => number;
}) => (
  <div className="flex justify-center">
    <div className="inline-flex rounded-2xl border border-border/50 bg-background/85 p-1.5 shadow-sm backdrop-blur-md">
      {tabs.map((tab) => {
        const count = getCount?.(tab.id) ?? 0;

        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={cn(
              "rounded-xl px-4 py-2 text-sm font-semibold transition-all",
              activeTab === tab.id
                ? "bg-green-700 text-white shadow-sm"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            {tab.label}
            {count > 0 ? ` (${count})` : ""}
          </button>
        );
      })}
    </div>
  </div>
);

type ExistingAudioFeed = {
  id: string;
  category: string;
  url: string;
  enabled: boolean;
};

type ExistingAudioScanResult = {
  id: string;
  label: string;
  type: "csv" | "rss";
  url: string;
  status: "success" | "configured" | "error";
  message: string;
  items: Array<{
    title: string;
    category?: string;
    topic?: string;
    year?: string;
    date?: string;
    speaker?: string;
  }>;
};

type ExistingMatchRecord = {
  variants: string[];
  dateToken?: string;
  speakerToken?: string;
};

const EXISTING_AUDIO_CSV_DEFAULT_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQR9ZV9N6lvadIblIT0i0-PE_p5NxEzggBmzmkEEpgjnHkh-9NfX2obhZ9hUMlATxybubAqzIPtoiTk/pub?gid=704889911&single=true&output=csv";
const LOOKBACK_OPTIONS = Array.from({ length: 15 }, (_, index) => String(index + 1));
const LIVE_MASJID_DAY_OPTIONS = Array.from({ length: 7 }, (_, index) => String(index + 1));
const MASJID_SITE_DAY_OPTIONS = Array.from({ length: 10 }, (_, index) => String(index + 1));
const DATE_MONTH_INDEX: Record<string, number> = {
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
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};
const LIKELY_LIVE_MASJID_TYPES = ["Likely Adhan", "Likely Salaah", "Likely Program"] as const;
type LikelyLiveMasjidType = (typeof LIKELY_LIVE_MASJID_TYPES)[number];
const MASJID_SITE_SECTION_LABELS = MASJID_SITE_SOURCE_CONFIG.pages.map((page) => page.label);
type MasjidSiteSectionLabel = (typeof MASJID_SITE_SECTION_LABELS)[number];
const DEFAULT_RSS_FEEDS = [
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
  { id: "shubguzari-after-asar", category: "Shubguzari After Asar", url: "https://feeds.captivate.fm/shubguzari-after-asr/", enabled: false },
  { id: "shubguzari-after-maghrib", category: "Shubguzari After Maghrib", url: "https://feeds.captivate.fm/shubguzari-after/", enabled: false },
  { id: "shubguzari-hayaatus-sahaba", category: "Shubguzari Hayaatus Sahaba", url: "https://feeds.captivate.fm/shubguzari-hayaatus/", enabled: false },
  { id: "shubguzari-saturday", category: "Shubguzari Saturday", url: "https://feeds.captivate.fm/shubguzari-saturday/", enabled: false },
] satisfies ExistingAudioFeed[];

const existingAudioResultStyles: Record<ExistingAudioScanResult["status"], string> = {
  success: "border-green-700/30 bg-green-700/10 text-green-800",
  configured: "border-blue-600/30 bg-blue-600/10 text-blue-700",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
};
const neutralSlateButtonClass = "border-slate-400/50 bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-800";
const clearPreviewButtonClass = "border-orange-600/30 bg-orange-600/10 text-orange-700 hover:bg-orange-600/15 hover:text-orange-800";
const mutedMetadataBadgeClass = "rounded-full border border-slate-300/80 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700";
const blueMetadataBadgeClass = "rounded-full border border-blue-300/80 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700";
const cardMetaBadgeClass = "inline-flex items-center rounded-full border px-3 py-1.5 text-xs font-semibold leading-none";
const cardNeutralBadgeClass = `${cardMetaBadgeClass} border-slate-300/80 bg-slate-100 text-slate-700`;
const cardSummaryBadgeClass = `${cardMetaBadgeClass} border-border/60 bg-background/80 text-foreground`;
const cardSubtextClass = "text-xs leading-relaxed text-muted-foreground";
const cardTitleClass = "text-[15px] font-semibold leading-tight text-foreground";
const cardSubtitleClass = "truncate text-xs text-muted-foreground";
const cardActionButtonClass = "w-full rounded-xl border border-border/60 bg-background/25 px-3 py-2.5 text-center text-sm font-semibold text-foreground transition-colors hover:bg-background/45";
const cardCountValueClass = "text-3xl font-semibold leading-none text-primary";
const cardCountLabelClass = "mt-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground";

type SpeakerMatchProfile = {
  normalized: string;
  tokens: string[];
  surname?: string;
};
const liveMasjidFilterButtonStyles = {
  active: "border-green-700/30 bg-green-700 text-white",
  inactive: "border-slate-300/80 bg-slate-100 text-slate-700 hover:bg-slate-200/80",
} as const;
const masjidSiteFilterButtonStyles = {
  active: "border-violet-500/30 bg-violet-500/10 text-violet-700",
  inactive: "border-slate-300/80 bg-slate-100 text-slate-700 hover:bg-slate-200/80",
} as const;

const isCustomExistingAudioFeed = (feedId: string) => feedId.startsWith("custom-feed-");

import type { SourceScanSnapshot } from "@/lib/source-scan-snapshot";

type SourceMonitorProps = {
  onSendToReview?: (items: AudioItem[]) => void | Promise<void>;
  queuedItemIds?: string[];
  sourceView?: "new" | "existing";
  onScanSnapshotChange?: (snapshot: SourceScanSnapshot) => void;
  onRegisterRunScan?: (runScan: () => Promise<void>) => void;
};

const isValidHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const parseCsvLine = (line: string) =>
  (line.match(/("([^"]|"")*"|[^,]+)/g) ?? [])
    .map(value => value.trim().replace(/^"|"$/g, "").replace(/""/g, "\""));

const normalizeCsvHeader = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const findCsvColumnIndex = (headers: string[], aliases: string[]) =>
  headers.findIndex(header => aliases.some(alias => header.includes(alias)));

const extractDateFromText = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const trimmedValue = value.trim();
  const matchedDate =
    trimmedValue.match(/^\d{1,2}-[A-Za-z]{3}-\d{2,4}/)?.[0] ??
    trimmedValue.match(/^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}/)?.[0];

  return matchedDate?.trim();
};

const stripLeadingDate = (value?: string) => {
  if (!value) {
    return undefined;
  }

  return value
    .replace(/^\d{1,2}-[A-Za-z]{3}-\d{2,4}\s*[-–—:]?\s*/i, "")
    .replace(/^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\s*[-–—:]?\s*/i, "")
    .trim();
};

const stripCategoryPrefix = (value?: string) => {
  if (!value) {
    return undefined;
  }

  return value.includes("•") ? value.split("•").slice(-1)[0]?.trim() : value.trim();
};

const getMasjidSiteSection = (item: SourceScanItem): MasjidSiteSectionLabel | undefined => {
  const rawSection = item.section ?? item.title.split("•")[0]?.trim();

  if (!rawSection) {
    return undefined;
  }

  return MASJID_SITE_SECTION_LABELS.find((label) => label.toLowerCase() === rawSection.toLowerCase());
};

const getMasjidSiteRecordedDate = (item: SourceScanItem) =>
  normalizeDateForMatch(item.recordedAt) ??
  normalizeDateForMatch(item.title) ??
  normalizeDateForMatch(extractFileName(item.audioUrl));

const sortItemsByRecordedDateDesc = (
  items: SourceScanItem[],
  getRecordedDate: (item: SourceScanItem) => string | undefined,
) =>
  [...items].sort((left, right) => {
    const leftDate = getRecordedDate(left) ?? "";
    const rightDate = getRecordedDate(right) ?? "";

    if (leftDate !== rightDate) {
      return rightDate.localeCompare(leftDate);
    }

    return left.title.localeCompare(right.title);
  });

const extractFileName = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const urlSegment = value.split("/").pop();

  if (!urlSegment) {
    return undefined;
  }

  try {
    return decodeURIComponent(urlSegment);
  } catch {
    return urlSegment;
  }
};

const normalizeDateForMatch = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const isoDateMatch = value.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);

  if (isoDateMatch) {
    return `${isoDateMatch[1]}-${isoDateMatch[2]}-${isoDateMatch[3]}`;
  }

  const longDateMatch = value.match(/\b(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](\d{2,4})\b/);

  if (longDateMatch) {
    const [, dayValue, monthValue, yearValue] = longDateMatch;
    const monthIndex = DATE_MONTH_INDEX[monthValue.toLowerCase()];

    if (monthIndex !== undefined) {
      const normalizedYear = yearValue.length === 2 ? `20${yearValue}` : yearValue;

      return `${normalizedYear}-${String(monthIndex + 1).padStart(2, "0")}-${dayValue.padStart(2, "0")}`;
    }
  }

  const parsedDate = new Date(value);

  if (!Number.isNaN(parsedDate.getTime())) {
    return parsedDate.toISOString().slice(0, 10);
  }

  return undefined;
};

const extractSpeakerFromText = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const sanitizedValue = value.replace(/\.mp3$/i, "").trim();
  const bySpeakerMatch = sanitizedValue.match(/\bby\s+((?:ml|moulana|maulana|mufti|molana|shaykh|sheikh)\b[\w.\s'-]*)$/i);

  if (bySpeakerMatch?.[1]) {
    return bySpeakerMatch[1].trim();
  }

  const trailingSpeakerMatch = sanitizedValue.match(/(?:[-–—]\s*)((?:ml|moulana|maulana|mufti|molana|shaykh|sheikh)\b[\w.\s'-]*)$/i);

  return trailingSpeakerMatch?.[1]?.trim();
};

const normalizeSpeakerForMatch = (value?: string) => {
  const normalizedValue = normalizeMatchValue(value);

  if (!normalizedValue) {
    return "";
  }

  return normalizedValue
    .replace(/^(ml|moulana|maulana|mufti|molana|shaykh|sheikh)\s+/i, "")
    .replace(/\b(ex|cpt)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

const createSpeakerMatchProfile = (value?: string): SpeakerMatchProfile => {
  const normalized = normalizeSpeakerForMatch(value);
  const tokens = normalized
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);

  return {
    normalized,
    tokens,
    surname: tokens.at(-1),
  };
};

const countSharedSpeakerTokens = (leftTokens: string[], rightTokens: string[]) =>
  leftTokens.filter((token) => rightTokens.includes(token)).length;

const hasSpeakerSurnameFallbackMatch = (leftValue?: string, rightValue?: string) => {
  const leftProfile = createSpeakerMatchProfile(leftValue);
  const rightProfile = createSpeakerMatchProfile(rightValue);

  if (leftProfile.tokens.length === 0 || rightProfile.tokens.length === 0) {
    return false;
  }

  if (!leftProfile.surname || !rightProfile.surname || leftProfile.surname !== rightProfile.surname) {
    return false;
  }

  const sharedTokenCount = countSharedSpeakerTokens(leftProfile.tokens, rightProfile.tokens);
  return (
    sharedTokenCount >= 2 ||
    (sharedTokenCount >= 1 && (leftProfile.tokens.length <= 2 || rightProfile.tokens.length <= 2))
  );
};

const hasSpeakerTokenMatch = (leftValue?: string, rightValue?: string) => {
  const leftProfile = createSpeakerMatchProfile(leftValue);
  const rightProfile = createSpeakerMatchProfile(rightValue);

  if (!leftProfile.normalized || !rightProfile.normalized) {
    return false;
  }

  if (
    leftProfile.normalized === rightProfile.normalized ||
    leftProfile.normalized.includes(rightProfile.normalized) ||
    rightProfile.normalized.includes(leftProfile.normalized)
  ) {
    return true;
  }

  const sharedTokenCount = countSharedSpeakerTokens(leftProfile.tokens, rightProfile.tokens);

  return sharedTokenCount >= Math.min(2, leftProfile.tokens.length, rightProfile.tokens.length);
};

const hasSpeakerIdentityMatch = (leftValue?: string, rightValue?: string) =>
  hasSpeakerTokenMatch(leftValue, rightValue) || hasSpeakerSurnameFallbackMatch(leftValue, rightValue);

const formatResultCountLabel = (count: number) => `${count} result${count === 1 ? "" : "s"}`;

const normalizeMatchValue = (value?: string) => {
  if (!value) {
    return "";
  }

  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/^\d{8,14}\s*/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

const buildMatchVariants = (...values: Array<string | undefined>) => {
  const variants = new Set<string>();

  values.forEach((value) => {
    if (!value) {
      return;
    }

    const trimmedValue = value.trim();
    const withoutCategory = stripCategoryPrefix(trimmedValue);
    const withoutDate = stripLeadingDate(withoutCategory);

    [trimmedValue, withoutCategory, withoutDate].forEach((candidate) => {
      const normalizedCandidate = normalizeMatchValue(candidate);

      if (normalizedCandidate) {
        variants.add(normalizedCandidate);
      }
    });
  });

  return Array.from(variants);
};

const buildExistingMatchRecords = (results: ExistingAudioScanResult[]): ExistingMatchRecord[] =>
  results.flatMap((result) =>
    result.items.map((item) => {
      const topicOrTitle = item.topic ?? item.title;

      return {
        variants: buildMatchVariants(
          item.title,
          item.topic,
          item.date ? `${item.date} ${topicOrTitle}` : undefined,
          item.category ? `${item.category} ${topicOrTitle}` : undefined,
          item.speaker ? `${item.speaker} ${topicOrTitle}` : undefined,
        ),
        dateToken: normalizeDateForMatch(item.date) ?? normalizeDateForMatch(item.title),
        speakerToken: normalizeSpeakerForMatch(item.speaker ?? extractSpeakerFromText(topicOrTitle)),
      };
    }),
  );

const hasExistingAudioMatch = (item: SourceScanItem, existingMatchRecords: ExistingMatchRecord[]) => {
  const sourceCandidates = buildMatchVariants(
    item.title,
    stripCategoryPrefix(item.title),
    extractFileName(item.audioUrl),
  );
  const sourceDateToken =
    normalizeDateForMatch(item.title) ??
    normalizeDateForMatch(extractFileName(item.audioUrl)) ??
    normalizeDateForMatch(item.recordedAt);
  const sourceSpeakerToken = normalizeSpeakerForMatch(
    extractSpeakerFromText(item.title) ?? extractSpeakerFromText(extractFileName(item.audioUrl)),
  );

  if (sourceCandidates.length === 0 || existingMatchRecords.length === 0) {
    return false;
  }

  return sourceCandidates.some((candidate) =>
    existingMatchRecords.some((existingRecord) => {
      const hasVariantMatch = existingRecord.variants.some((existingValue) =>
        candidate === existingValue ||
        (candidate.length >= 18 && candidate.includes(existingValue)) ||
        (existingValue.length >= 18 && existingValue.includes(candidate)),
      );

      // If there's a variant match (similar title), also check if dates match
      // This prevents marking different recordings with same title but different dates as duplicates
      if (hasVariantMatch) {
        // If we have date information for both items, they must match
        if (sourceDateToken && existingRecord.dateToken) {
          return sourceDateToken === existingRecord.dateToken;
        }
        // If no date info available, consider it a match based on title alone
        return true;
      }

      // Fallback: match by speaker + date combination
      return Boolean(
        sourceSpeakerToken &&
        sourceDateToken &&
        existingRecord.speakerToken &&
        existingRecord.dateToken &&
        hasSpeakerIdentityMatch(sourceSpeakerToken, existingRecord.speakerToken) &&
        sourceDateToken === existingRecord.dateToken,
      );
    }),
  );
};

const getCsvPreviewItems = (content: string) =>
  {
    const lines = content
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      return [];
    }

    const headerCells = parseCsvLine(lines[0]).map(normalizeCsvHeader);
    const categoryIndex = findCsvColumnIndex(headerCells, ["category", "programme", "program", "feed"]);
    const topicIndex = findCsvColumnIndex(headerCells, ["topic", "title", "subject"]);
    const dateIndex = findCsvColumnIndex(headerCells, ["date", "recorded", "publish_date"]);
    const yearIndex = findCsvColumnIndex(headerCells, ["year"]);
    const urlIndex = findCsvColumnIndex(headerCells, ["url", "link"]);

    return lines.slice(1).map((line) => {
      const cells = parseCsvLine(line);
      const category = (categoryIndex >= 0 ? cells[categoryIndex] : cells[0]) || "Unknown";
      const rawTopic = topicIndex >= 0 ? cells[topicIndex] : undefined;
      const cleanedTopic = stripLeadingDate(rawTopic) || rawTopic;
      const dateFromTopic = extractDateFromText(rawTopic);
      const dateFromColumn = dateIndex >= 0 ? cells[dateIndex] : undefined;
      const year = yearIndex >= 0 ? cells[yearIndex] : undefined;
      const fallbackTitle = cells.find((cell, index) => index !== categoryIndex && index !== topicIndex && index !== yearIndex && index !== urlIndex && cell)?.trim();
      const dateFromFallback = extractDateFromText(fallbackTitle);
      const date = dateFromColumn || dateFromFallback || dateFromTopic;
      const title = cleanedTopic || fallbackTitle || line;

      return {
        category,
        topic: cleanedTopic || undefined,
        year: year || undefined,
        date: date || undefined,
        speaker: extractSpeakerFromText(cleanedTopic || fallbackTitle || line),
        title,
      };
    });
  };

const getRssPreviewItems = (content: string, lookback: number) => {
  if (typeof window === "undefined") {
    return [];
  }

  const xmlDocument = new window.DOMParser().parseFromString(content, "application/xml");
  const parserError = xmlDocument.querySelector("parsererror");

  if (parserError) {
    return [];
  }

  return Array.from(xmlDocument.querySelectorAll("item"))
    .map((node) => {
      const title = node.querySelector("title")?.textContent?.trim() ?? "";
      const pubDate = node.querySelector("pubDate")?.textContent?.trim() ?? undefined;

      return {
        title,
        date: normalizeDateForMatch(pubDate) ?? extractDateFromText(title),
        speaker: extractSpeakerFromText(title),
      };
    })
    .filter(item => Boolean(item.title))
    .slice(0, lookback);
};

export const SourceMonitor = ({
  onSendToReview,
  queuedItemIds = [],
  sourceView = "new",
  onScanSnapshotChange,
  onRegisterRunScan,
}: SourceMonitorProps) => {
  const hasAutoScannedExistingRef = useRef(false);
  const [scanResults, setScanResults] = useState<SourceScanSummary[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [lastScanLabel, setLastScanLabel] = useState<string | null>(null);
  const [activeSourceTab, setActiveSourceTab] = useState(sourceView === "existing" ? "existing" : "new");

  // Sync with external sourceView prop
  useEffect(() => {
    setActiveSourceTab(sourceView === "existing" ? "existing" : "new");
  }, [sourceView]);
  const [editingExistingSources, setEditingExistingSources] = useState(false);
  const [isExistingAudioScanning, setIsExistingAudioScanning] = useState(false);
  const [existingAudioResults, setExistingAudioResults] = useState<ExistingAudioScanResult[]>([]);
  const [existingAudioScanNotice, setExistingAudioScanNotice] = useState<string | null>(null);
  const [existingAudioLastScanLabel, setExistingAudioLastScanLabel] = useState<string | null>(null);
  const [existingAudioCsvEnabled, setExistingAudioCsvEnabled] = useState(true);
  const [existingAudioCsvUrl, setExistingAudioCsvUrl] = useState(EXISTING_AUDIO_CSV_DEFAULT_URL);
  const [existingAudioLookback, setExistingAudioLookback] = useState("15");
  const [existingAudioFeeds, setExistingAudioFeeds] = useState(DEFAULT_RSS_FEEDS);
  const [selectedMasjidSiteSection, setSelectedMasjidSiteSection] = useState<MasjidSiteSectionLabel>("Fajr");
  const [masjidSiteLookbackDays, setMasjidSiteLookbackDays] = useState("5");
  const [selectedMasjidSiteDate, setSelectedMasjidSiteDate] = useState<string>("all");
  const [liveMasjidLookbackDays, setLiveMasjidLookbackDays] = useState("1");
  const [selectedLiveMasjidDate, setSelectedLiveMasjidDate] = useState<string>("all");
  const [selectedMegaSection, setSelectedMegaSection] = useState<string>("all");
  const [megaLookbackDays, setMegaLookbackDays] = useState("7");
  const [megaLookbackWeeks, setMegaLookbackWeeks] = useState("4");
  const [megaLimitMode, setMegaLimitMode] = useState<"items" | "days">("items");
  const [megaItemLimit, setMegaItemLimit] = useState("5");
  const [newSourceFilter, setNewSourceFilter] = useState<string>("all");
  const [existingSourceFilter, setExistingSourceFilter] = useState<string>("all");
  const existingMatchRecords = useMemo(
    () => buildExistingMatchRecords(existingAudioResults),
    [existingAudioResults],
  );
  const matchedScanResults = useMemo(
    () =>
      scanResults.map((result) => ({
        ...result,
        items: result.items.map((item) => ({
          ...item,
          state: hasExistingAudioMatch(item, existingMatchRecords) ? "duplicate" as const : "new" as const,
        })),
      })),
    [existingMatchRecords, scanResults],
  );
  const liveMasjidAvailableDates = useMemo(() => {
    const liveMasjidResult = matchedScanResults.find(result => result.provider === "livemasjid");

    if (!liveMasjidResult) {
      return [];
    }

    return Array.from(
      new Set(
        liveMasjidResult.items
          .map(item => normalizeDateForMatch(item.recordedAt))
          .filter((value): value is string => Boolean(value)),
      ),
    ).sort((left, right) => right.localeCompare(left));
  }, [matchedScanResults]);
  const masjidSiteAvailableDates = useMemo(() => {
    const masjidSiteResult = matchedScanResults.find((result) => result.provider === "masjid-site");

    if (!masjidSiteResult) {
      return [];
    }

    return Array.from(
      new Set(
        masjidSiteResult.items
          .filter((item) => getMasjidSiteSection(item) === selectedMasjidSiteSection)
          .map((item) => getMasjidSiteRecordedDate(item))
          .filter((value): value is string => Boolean(value)),
      ),
    ).sort((left, right) => right.localeCompare(left));
  }, [matchedScanResults, selectedMasjidSiteSection]);
  const scopedMasjidSiteDates = useMemo(
    () => masjidSiteAvailableDates.slice(0, Number(masjidSiteLookbackDays)),
    [masjidSiteAvailableDates, masjidSiteLookbackDays],
  );
  const masjidSiteSectionCounts = useMemo(() => {
    const masjidSiteResult = matchedScanResults.find((result) => result.provider === "masjid-site");

    return new Map(
      MASJID_SITE_SECTION_LABELS.map((label) => [
        label,
        masjidSiteResult?.items.filter((item) => getMasjidSiteSection(item) === label).length ?? 0,
      ]),
    );
  }, [matchedScanResults]);
  const scopedLiveMasjidDates = useMemo(
    () => liveMasjidAvailableDates.slice(0, Number(liveMasjidLookbackDays)),
    [liveMasjidAvailableDates, liveMasjidLookbackDays],
  );
  const megaSectionCounts = useMemo(() => {
    const megaResult = matchedScanResults.find((result) => result.provider === "mega-drive");
    const counts = new Map<string, number>();

    megaResult?.items.forEach((item) => {
      const section = getMegaSection(item);
      counts.set(section, (counts.get(section) ?? 0) + 1);
    });

    return new Map(
      [...counts.entries()].sort(([leftLabel], [rightLabel]) => {
        const leftPriority = MEGA_SECTION_PRIORITY.indexOf(leftLabel as (typeof MEGA_SECTION_PRIORITY)[number]);
        const rightPriority = MEGA_SECTION_PRIORITY.indexOf(rightLabel as (typeof MEGA_SECTION_PRIORITY)[number]);

        return (leftPriority === -1 ? 999 : leftPriority) - (rightPriority === -1 ? 999 : rightPriority)
          || leftLabel.localeCompare(rightLabel);
      }),
    );
  }, [matchedScanResults]);
  const displayScanResults = useMemo(
    () =>
      matchedScanResults.map((result) => {
        if (result.provider === "masjid-site") {
          const itemsWithinSection = result.items.filter(
            (item) => getMasjidSiteSection(item) === selectedMasjidSiteSection,
          );
          const itemsWithinLookback = sortItemsByRecordedDateDesc(itemsWithinSection.filter((item) => {
            const recordedDate = getMasjidSiteRecordedDate(item);
            return recordedDate ? scopedMasjidSiteDates.includes(recordedDate) : true;
          }), getMasjidSiteRecordedDate);
          const items = selectedMasjidSiteDate === "all"
            ? itemsWithinLookback
            : sortItemsByRecordedDateDesc(
                itemsWithinLookback.filter(
                  (item) => getMasjidSiteRecordedDate(item) === selectedMasjidSiteDate,
                ),
                getMasjidSiteRecordedDate,
              );

          return {
            ...result,
            items,
            message:
              items.length > 0
                ? `Showing ${items.length} ${selectedMasjidSiteSection} item${items.length === 1 ? "" : "s"} from the selected lookback${selectedMasjidSiteDate !== "all" ? ` for Last ${scopedMasjidSiteDates.indexOf(selectedMasjidSiteDate) + 1}` : ""}.`
                : `No ${selectedMasjidSiteSection} items were found for the selected lookback window.`,
          };
        }

        if (result.provider === "mega-drive") {
          // Filter by section
          const sectionFiltered = selectedMegaSection === "all"
            ? result.items
            : result.items.filter((item) => getMegaSection(item) === selectedMegaSection);

          // Special and Jalsa are random/infrequent — always skip lookback
          const noLookbackSections = ["Special", "Jalsa", "all"];
          const skipLookback = noLookbackSections.includes(selectedMegaSection);
          // Jumuah and Shubguzari are weekly — use weeks instead of days
          const isWeeklySection = ["Jumuah", "Shubguzari"].includes(selectedMegaSection);

          let items = sectionFiltered;

          if (megaLimitMode === "days" && !skipLookback) {
            if (isWeeklySection && megaLookbackWeeks !== "all") {
              const cutoff = new Date();
              cutoff.setDate(cutoff.getDate() - (Number(megaLookbackWeeks) * 7));
              const cutoffStr = cutoff.toISOString().slice(0, 10);
              items = sectionFiltered.filter((item) => {
                const date = normalizeDateForMatch(item.recordedAt) ?? normalizeDateForMatch(item.title);
                return date ? date >= cutoffStr : true;
              });
            } else if (!isWeeklySection && megaLookbackDays !== "all") {
              const cutoff = new Date();
              cutoff.setDate(cutoff.getDate() - Number(megaLookbackDays));
              const cutoffStr = cutoff.toISOString().slice(0, 10);
              items = sectionFiltered.filter((item) => {
                const date = normalizeDateForMatch(item.recordedAt) ?? normalizeDateForMatch(item.title);
                return date ? date >= cutoffStr : true;
              });
            }
          } else if (megaLimitMode === "items" && !skipLookback && megaItemLimit !== "all") {
            items = sectionFiltered.slice(0, Number(megaItemLimit));
          }

          const sectionLabel = selectedMegaSection === "all" ? "All sections" : selectedMegaSection;
          const filterLabel = skipLookback
            ? ""
            : megaLimitMode === "items" && megaItemLimit !== "all"
              ? ` (last ${megaItemLimit})`
              : megaLimitMode === "days" && isWeeklySection && megaLookbackWeeks !== "all"
                ? ` (last ${megaLookbackWeeks} week${megaLookbackWeeks === "1" ? "" : "s"})`
                : megaLimitMode === "days" && !isWeeklySection && megaLookbackDays !== "all"
                  ? ` (last ${megaLookbackDays} day${megaLookbackDays === "1" ? "" : "s"})`
                  : "";

          return {
            ...result,
            items,
            message:
              items.length > 0
                ? `${sectionLabel} — ${items.length} item${items.length === 1 ? "" : "s"}${filterLabel}`
                : `No items found for ${sectionLabel}${filterLabel}.`,
          };
        }

        if (result.provider !== "livemasjid") {
          return result;
        }

        const itemsWithinLookback = result.items.filter((item) => {
          const recordedDate = normalizeDateForMatch(item.recordedAt);

          return recordedDate ? scopedLiveMasjidDates.includes(recordedDate) : false;
        });
        const items = selectedLiveMasjidDate === "all"
          ? itemsWithinLookback
          : itemsWithinLookback.filter(item => normalizeDateForMatch(item.recordedAt) === selectedLiveMasjidDate);

        return {
          ...result,
          items,
          message:
            items.length > 0
              ? `Showing ${items.length} Live Masjid item${items.length === 1 ? "" : "s"} from the latest ${liveMasjidLookbackDays} day${liveMasjidLookbackDays === "1" ? "" : "s"}${selectedLiveMasjidDate !== "all" ? ` for ${formatDateBadge(selectedLiveMasjidDate)}` : ""}.`
              : `No Live Masjid items were found for the selected ${selectedLiveMasjidDate === "all" ? "day range" : "date filter"}.`,
        };
      }),
    [
      liveMasjidLookbackDays,
      matchedScanResults,
      selectedMegaSection,
      megaLookbackDays,
      megaLookbackWeeks,
      megaLimitMode,
      megaItemLimit,
      scopedLiveMasjidDates,
      scopedMasjidSiteDates,
      selectedLiveMasjidDate,
      selectedMasjidSiteDate,
      selectedMasjidSiteSection,
    ],
  );
  const visibleNewSources = useMemo(
    () =>
      DASHBOARD_SOURCES.filter(
        (source) => newSourceFilter === "all" || source.provider === newSourceFilter,
      ),
    [newSourceFilter],
  );
  const scanResultsByProvider = useMemo(
    () => new Map(displayScanResults.map(result => [result.provider, result])),
    [displayScanResults],
  );
  const totalScanItems = useMemo(
    () => displayScanResults.reduce((total, result) => total + result.items.length, 0),
    [displayScanResults],
  );
  const queuedPipelineItemIds = useMemo(
    () => new Set(queuedItemIds.map(id => String(id))),
    [queuedItemIds],
  );
  const selectableNewItems = useMemo(
    () =>
      displayScanResults.flatMap((result) =>
        result.items
          .filter(item => item.state === "new")
          .map((item) => ({
            queueId: `${result.provider}:${item.id}`,
            result,
            item,
          })),
      ),
    [displayScanResults],
  );
  const [selectedQueueIds, setSelectedQueueIds] = useState<string[]>([]);
  const [sourcePreviewItem, setSourcePreviewItem] = useState<{
    title: string;
    audioUrl?: string;
    source: string;
    duration?: string;
  } | null>(null);
  const selectedQueueIdSet = useMemo(
    () => new Set(selectedQueueIds),
    [selectedQueueIds],
  );
  const hasSelectedQueueItems = selectedQueueIds.length > 0;
  const queueableNewItems = useMemo(
    () => selectableNewItems.filter(entry => !queuedPipelineItemIds.has(entry.queueId)),
    [queuedPipelineItemIds, selectableNewItems],
  );

  const runScan = useCallback(async () => {
    try {
      setIsScanning(true);
      setScanError(null);
      setScanNotice("Scanning Masjid Site, Mega Drive, Mixlr, and Live Masjid...");
      const results = await scanConfiguredAudioSources({ limit: 30, liveMasjidLimit: 80 });
      setScanResults(results);
      const completedAt = new Date();
      const formattedCompletedAt = formatScanTimestamp(completedAt.toISOString());
      const loadedItems = results.reduce((total, result) => total + result.items.length, 0);

      setLastScanLabel(formattedCompletedAt);
      setScanNotice(`Scan completed at ${formattedCompletedAt}`);
      toast.success("Audio sources scan completed", {
        description: `${loadedItems} result${loadedItems === 1 ? "" : "s"} loaded across ${results.length} sources.`,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to scan audio sources.";
      setScanError(message);
      setScanNotice("Scan failed. Please try again.");
      toast.error("Audio sources scan failed", {
        description: message,
      });
    } finally {
      setIsScanning(false);
    }
  }, []);

  const scrollToSourceResults = (provider?: Source["provider"]) => {
    if (!provider) {
      return;
    }

    document.getElementById(`source-results-${provider}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const openSourceLink = (url?: string) => {
    if (!url) {
      return;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  };

  const getSourceActionLabel = (count: number) => `View ${count} audio ${count === 1 ? "file" : "files"}`;
  const createPendingAudioItem = (result: SourceScanSummary, item: SourceScanItem): AudioItem => ({
    id: `${result.provider}:${item.id}`,
    title: item.title,
    source: result.sourceName,
    duration: item.duration ?? "—",
    size: item.size ?? "—",
    detectedTime: item.recordedAt ? `Recorded ${item.recordedAt}` : `Scanned ${formatScanTimestamp(result.scannedAt)}`,
    status: "pending",
    audioUrl: item.audioUrl,
  });
  const toggleQueueSelection = (queueId: string, checked: boolean) => {
    setSelectedQueueIds((current) => {
      if (checked) {
        return current.includes(queueId) ? current : [...current, queueId];
      }

      return current.filter(id => id !== queueId);
    });
  };
  const selectAllNewItems = () => {
    setSelectedQueueIds(
      selectableNewItems
        .map(entry => entry.queueId)
        .filter(queueId => !queuedPipelineItemIds.has(queueId)),
    );
  };
  const clearSelectedNewItems = () => {
    setSelectedQueueIds([]);
  };
  const openSourcePreview = (result: SourceScanSummary, item: SourceScanItem) => {
    setSourcePreviewItem({
      title: item.title,
      audioUrl: item.audioUrl,
      source: result.sourceName,
      duration: item.duration,
    });
  };
  const sendSelectedToReview = (queueIds: string[]) => {
    if (!onSendToReview || queueIds.length === 0) {
      return;
    }

    const itemsToQueue = selectableNewItems
      .filter(entry => queueIds.includes(entry.queueId) && !queuedPipelineItemIds.has(entry.queueId))
      .map(entry => createPendingAudioItem(entry.result, entry.item));

    if (itemsToQueue.length === 0) {
      toast.info("No new audio selected", {
        description: "Choose at least one New audio item that is not already in the pipeline.",
      });
      return;
    }

    void onSendToReview(itemsToQueue);
    setSelectedQueueIds((current) => current.filter(id => !queueIds.includes(id)));
  };

  const toggleExistingAudioFeed = (id: string, enabled: boolean) => {
    setExistingAudioFeeds(current =>
      current.map(feed => (feed.id === id ? { ...feed, enabled } : feed)),
    );
  };

  const updateExistingAudioFeed = (id: string, key: "category" | "url", value: string) => {
    setExistingAudioFeeds(current =>
      current.map(feed => (feed.id === id ? { ...feed, [key]: value } : feed)),
    );
  };

  const addExistingAudioFeed = () => {
    const nextNumber = existingAudioFeeds.length + 1;

    setExistingAudioFeeds(current => [
      ...current,
      {
        id: `custom-feed-${Date.now()}`,
        category: `Custom Feed ${nextNumber}`,
        url: "",
        enabled: true,
      },
    ]);
    setEditingExistingSources(true);
  };

  const removeExistingAudioFeed = (id: string) => {
    setExistingAudioFeeds(current => current.filter(feed => feed.id !== id));
    setExistingAudioResults(current => current.filter(result => result.id !== id));
  };

  const scanExistingAudios = useCallback(async ({ showToast = true }: { showToast?: boolean } = {}) => {
    const lookbackCount = Number(existingAudioLookback);
    const results: ExistingAudioScanResult[] = [];

    try {
      setIsExistingAudioScanning(true);
      setExistingAudioScanNotice("Scanning configured CSV and RSS sources...");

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
            const response = await fetch(existingAudioCsvUrl);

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

      const enabledFeeds = existingAudioFeeds.filter(feed => feed.enabled);

      for (const feed of enabledFeeds) {
        if (!isValidHttpUrl(feed.url)) {
          results.push({
            id: feed.id,
            label: feed.category,
            type: "rss",
            url: feed.url,
            status: "error",
            message: "Enter a valid RSS URL before scanning.",
            items: [],
          });
          continue;
        }

        try {
          const response = await fetch(feed.url);

          if (!response.ok) {
            throw new Error(`Request failed with status ${response.status}`);
          }

          const rssContent = await response.text();
          const items = getRssPreviewItems(rssContent, lookbackCount).map(item => ({
            ...item,
            category: feed.category,
          }));

          results.push({
            id: feed.id,
            label: feed.category,
            type: "rss",
            url: feed.url,
            status: items.length > 0 ? "success" : "configured",
            message:
              items.length > 0
                ? `Loaded ${items.length} feed item${items.length === 1 ? "" : "s"} from the latest ${lookbackCount} entries.`
                : `Feed is configured, but no RSS items were parsed from the latest ${lookbackCount} entries.`,
            items,
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : "RSS scan failed";

          results.push({
            id: feed.id,
            label: feed.category,
            type: "rss",
            url: feed.url,
            status: "configured",
            message: `Feed is configured for the last ${lookbackCount} entries, but the browser could not fetch it directly (${message}).`,
            items: [],
          });
        }
      }

      setExistingAudioResults(results);
      const completedAt = new Date();
      const formattedCompletedAt = formatScanTimestamp(completedAt.toISOString());

      setExistingAudioLastScanLabel(formattedCompletedAt);
      setExistingAudioScanNotice(`Existing sources checked at ${formattedCompletedAt}`);

      if (showToast) {
        toast.success("Existing audio sources checked", {
          description: `${results.length} source${results.length === 1 ? "" : "s"} processed and compared against the latest scan.`,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to scan existing audio sources.";
      setExistingAudioScanNotice("Existing audio scan failed. Please try again.");

      if (showToast) {
        toast.error("Existing audio scan failed", {
          description: message,
        });
      }
    } finally {
      setIsExistingAudioScanning(false);
    }
  }, [existingAudioCsvEnabled, existingAudioCsvUrl, existingAudioFeeds, existingAudioLookback]);

  const existingAudioResultsById = useMemo(
    () => new Map(existingAudioResults.map(result => [result.id, result])),
    [existingAudioResults],
  );
  
  useEffect(() => {
    void runScan();
  }, [runScan]);

  useEffect(() => {
    if (hasAutoScannedExistingRef.current) {
      return;
    }

    hasAutoScannedExistingRef.current = true;
    void scanExistingAudios({ showToast: false });
  }, [scanExistingAudios]);

  useEffect(() => {
    if (selectedLiveMasjidDate === "all") {
      return;
    }

    if (!scopedLiveMasjidDates.includes(selectedLiveMasjidDate)) {
      setSelectedLiveMasjidDate("all");
    }
  }, [scopedLiveMasjidDates, selectedLiveMasjidDate]);

  useEffect(() => {
    if ((masjidSiteSectionCounts.get(selectedMasjidSiteSection) ?? 0) > 0) {
      return;
    }

    const nextSection = MASJID_SITE_SECTION_LABELS.find(
      (label) => (masjidSiteSectionCounts.get(label) ?? 0) > 0,
    );

    if (nextSection) {
      setSelectedMasjidSiteSection(nextSection);
    }
  }, [masjidSiteSectionCounts, selectedMasjidSiteSection]);

  useEffect(() => {
    if (selectedMasjidSiteDate === "all") {
      return;
    }

    if (!scopedMasjidSiteDates.includes(selectedMasjidSiteDate)) {
      setSelectedMasjidSiteDate("all");
    }
  }, [scopedMasjidSiteDates, selectedMasjidSiteDate]);

  useEffect(() => {
    if (selectedMegaSection === "all") {
      return;
    }

    if (!megaSectionCounts.has(selectedMegaSection)) {
      setSelectedMegaSection("all");
    }
  }, [megaSectionCounts, selectedMegaSection]);

  useEffect(() => {
    const validQueueIds = new Set(
      selectableNewItems
        .map(entry => entry.queueId)
        .filter(queueId => !queuedPipelineItemIds.has(queueId)),
    );

    setSelectedQueueIds((current) => current.filter(queueId => validQueueIds.has(queueId)));
  }, [queuedPipelineItemIds, selectableNewItems]);

  const csvExistingAudioResult = existingAudioResultsById.get("csv-source");
  const hasVisibleExistingCsvBlock = existingSourceFilter === "all" || existingSourceFilter === "csv";
  const hasVisibleExistingRssBlock = existingSourceFilter === "all" || existingSourceFilter === "rss";
  const enabledExistingFeeds = existingAudioFeeds.filter((feed) => feed.enabled);
  const existingRssPreviewCount = enabledExistingFeeds.reduce(
    (total, feed) => total + (existingAudioResultsById.get(feed.id)?.items.length ?? 0),
    0,
  );
  const existingRssResultCount = enabledExistingFeeds.filter((feed) => existingAudioResultsById.has(feed.id)).length;

  useEffect(() => {
    if (!onScanSnapshotChange) {
      return;
    }

    const existingMatchCounts: Record<string, number> = {};
    let newSourceCount = 0;

    matchedScanResults.forEach((result) => {
      const duplicateCount = result.items.filter((item) => item.state === "duplicate").length;
      const newCount = result.items.filter((item) => item.state === "new").length;
      existingMatchCounts[result.provider] = duplicateCount;
      newSourceCount += newCount;
    });

    onScanSnapshotChange({
      scanResults: matchedScanResults,
      lastScanLabel,
      existingMatchCounts,
      newSourceCount,
      csvItemCount: csvExistingAudioResult?.items.length ?? 0,
      rssItemCount: existingRssPreviewCount,
      enabledRssFeedCount: enabledExistingFeeds.length,
      isScanning,
      lastScanError: scanError,
    });
  }, [
    csvExistingAudioResult?.items.length,
    enabledExistingFeeds.length,
    existingRssPreviewCount,
    isScanning,
    lastScanLabel,
    matchedScanResults,
    onScanSnapshotChange,
    scanError,
  ]);

  useEffect(() => {
    onRegisterRunScan?.(runScan);
  }, [onRegisterRunScan, runScan]);

  const existingSummaryCards = useMemo(
    () => [
      {
        id: "csv" as const,
        visible: existingSourceFilter === "all" || existingSourceFilter === "csv",
        name: "Sheets (CSV)",
        detail: existingAudioCsvUrl.replace(/^https?:\/\//, ""),
        icon: "globe" as const,
        enabled: existingAudioCsvEnabled,
        resultCount: csvExistingAudioResult?.items.length ?? 0,
        statusLabel: csvExistingAudioResult ? "Scan ready" : "Ready to scan",
        resultMessage:
          csvExistingAudioResult?.message ??
          (existingAudioCsvEnabled
            ? "Use the published sheet as an existing-audio check source."
            : "CSV source is off. Turn it on to expand and scan this section."),
        metaLabel: "Published sheet",
      },
      {
        id: "rss" as const,
        visible: existingSourceFilter === "all" || existingSourceFilter === "rss",
        name: "Podcast (RSS)",
        detail: `${enabledExistingFeeds.length} enabled feed${enabledExistingFeeds.length === 1 ? "" : "s"}`,
        icon: "radio" as const,
        enabled: enabledExistingFeeds.length > 0,
        resultCount: existingRssPreviewCount,
        statusLabel: existingRssResultCount > 0 ? "Scan ready" : "Ready to scan",
        resultMessage:
          existingRssResultCount > 0
            ? `Preview loaded across ${existingRssResultCount} feed${existingRssResultCount === 1 ? "" : "s"}.`
            : "Turn feed categories on or off for existing-audio checks.",
        metaLabel: `Lookback ${existingAudioLookback}`,
      },
    ],
    [
      csvExistingAudioResult,
      enabledExistingFeeds.length,
      existingAudioCsvEnabled,
      existingAudioCsvUrl,
      existingAudioLookback,
      existingRssPreviewCount,
      existingRssResultCount,
      existingSourceFilter,
    ],
  );
  const clearCsvExistingAudioResult = () => {
    setExistingAudioResults(current => current.filter(result => result.id !== "csv-source"));
    toast.success("CSV preview cleared");
  };
  const clearRssExistingAudioResult = (feedId: string) => {
    setExistingAudioResults(current => current.filter(result => result.id !== feedId));
    toast.success("RSS preview cleared");
  };

  const renderCardAction = (source: Source, newFileCount: number, isMegaDrive: boolean, isLive: boolean) => {
    if (isMegaDrive && source.scanUrl) {
      return (
        <div className="mt-auto pt-2">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              openSourceLink(source.scanUrl);
            }}
            className={cardActionButtonClass}
          >
            View shared folder
          </button>
        </div>
      );
    }

    if (!isLive && newFileCount > 0) {
      return (
        <div className="mt-auto pt-2">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              scrollToSourceResults(source.provider);
            }}
            className={cardActionButtonClass}
          >
            {getSourceActionLabel(newFileCount)}
          </button>
        </div>
      );
    }

    return null;
  };

  const scrollToExistingBlock = (blockId: "csv" | "rss") => {
    document.getElementById(`existing-source-${blockId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const ExistingSourceCard = ({
    id,
    name,
    detail,
    icon,
    enabled,
    resultCount,
    resultMessage,
    statusLabel,
    metaLabel,
  }: {
    id: "csv" | "rss";
    name: string;
    detail: string;
    icon: "globe" | "radio";
    enabled: boolean;
    resultCount: number;
    resultMessage: string;
    statusLabel: string;
    metaLabel: string;
  }) => {
    const Icon = iconMap[icon];
    const hasPreview = resultCount > 0;
    const cardCount = resultCount;

    return (
      <div
        className={cn(
          "flex flex-col rounded-2xl bg-secondary/30 p-4 transition-colors",
          GLASS_BORDER,
          "cursor-pointer hover:border-primary/40 hover:bg-secondary/50",
        )}
        onClick={() => scrollToExistingBlock(id)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            scrollToExistingBlock(id);
          }
        }}
        role="button"
        tabIndex={0}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <div className={cn("rounded-full p-3", enabled ? "bg-primary/15" : "bg-slate-400/15")}>
              <Icon className={cn("h-4.5 w-4.5", enabled ? "text-primary" : "text-slate-500")} />
            </div>
            <div className="min-w-0 flex-1">
              <p className={cardTitleClass}>{name}</p>
              <p className={cardSubtitleClass}>{detail}</p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className={cardCountValueClass}>{cardCount}</p>
            <p className={cardCountLabelClass}>items</p>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className={cn(cardNeutralBadgeClass, enabled && "border-green-700/30 bg-green-700/10 text-green-800")}>
            <CheckCircle className="mr-1.5 h-3.5 w-3.5" />
            {enabled ? "Active" : "Off"}
          </span>
          <span className={cardNeutralBadgeClass}>{metaLabel}</span>
        </div>

        <div className="mt-auto space-y-3 pt-1">
          <div className="flex flex-wrap items-start gap-2">
            <span
              className={cn(
                cardMetaBadgeClass,
                enabled
                  ? hasPreview
                    ? scanStatusStyles.success
                    : "border-slate-400/40 bg-slate-100/80 text-slate-700"
                  : "border-slate-400/40 bg-slate-100/80 text-slate-700",
              )}
            >
              {enabled ? statusLabel : "Source off"}
            </span>
            <span className={cn(cardMetaBadgeClass, "border-violet-500/30 bg-violet-500/10 uppercase tracking-wide text-violet-600")}>
              {id === "csv" ? "CSV" : "RSS"}
            </span>
            {hasPreview && <span className={cn(cardMetaBadgeClass, "border-green-700/25 bg-green-700/10 text-green-800")}>Preview loaded</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className="h-2 w-2 rounded-full bg-primary/80" />
            <span>{formatResultCountLabel(resultCount)}</span>
            {existingAudioLastScanLabel && <span>{existingAudioLastScanLabel}</span>}
          </div>
          <p className={cardSubtextClass}>{resultMessage}</p>
        </div>

        <div className="mt-auto pt-2">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              scrollToExistingBlock(id);
            }}
            className={cardActionButtonClass}
          >
            View {id === "csv" ? "CSV source" : "RSS feeds"}
          </button>
        </div>
      </div>
    );
  };

  const SourceCard = ({ source }: { source: Source }) => {
    const Icon = iconMap[source.icon];
    const isLive = source.type === "live";
    const isMegaDrive = source.provider === "mega-drive";
    const isJumpableSource = Boolean(source.provider);
    const scanResult = source.provider ? scanResultsByProvider.get(source.provider) : undefined;
    const newFileCount = scanResult?.items.length ?? source.newFiles ?? 0;
    const cardCount = scanResult?.items.length ?? source.newFiles ?? 0;
    
    return (
      <div
        className={cn(
          "flex flex-col p-4 rounded-2xl bg-secondary/30 hover:bg-secondary/50 transition-colors",
          GLASS_BORDER,
          isJumpableSource && "cursor-pointer hover:border-primary/40",
        )}
        onClick={() => scrollToSourceResults(source.provider)}
        onKeyDown={(event) => {
          if (!isJumpableSource) {
            return;
          }

          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            scrollToSourceResults(source.provider);
          }
        }}
        role={isJumpableSource ? "button" : undefined}
        tabIndex={isJumpableSource ? 0 : undefined}
      >
        {/* Header with icon and name */}
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <div className={cn(
              "rounded-full p-3",
              isLive ? "bg-blue-700/15" : "bg-primary/15"
            )}>
              <Icon className={cn(
                "h-4.5 w-4.5",
                isLive ? "text-blue-800" : "text-primary"
              )} />
            </div>
            <div className="min-w-0 flex-1">
              <p className={cardTitleClass}>{source.name}</p>
              <p className={cardSubtitleClass}>{formatSourceDetail(source)}</p>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p className={cardCountValueClass}>{cardCount}</p>
            <p className={cardCountLabelClass}>items</p>
          </div>
        </div>
        
        {/* Status row */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-green-700/30 bg-green-700/10 px-3 py-1.5 text-xs font-semibold leading-none text-green-800">
            <CheckCircle className="mr-1.5 h-3.5 w-3.5" />
            Active
          </span>
          {isLive ? (
            <span className="inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-semibold leading-none text-blue-800">
              <span className="mr-1.5 h-2 w-2 rounded-full bg-blue-700 animate-pulse" />
              Monitoring
            </span>
          ) : source.lastSync && (
            <span className={cardNeutralBadgeClass}>{source.lastSync}</span>
          )}
        </div>

        {scanResult && (
          <div className="mt-auto space-y-3 pt-1">
            <div className="flex flex-wrap items-start gap-2">
              <span className={cn(cardMetaBadgeClass, scanStatusStyles[scanResult.status])}>
                {scanStatusLabels[scanResult.status]}
              </span>
              <span className={cn(cardMetaBadgeClass, "uppercase tracking-wide", transportStyles[scanResult.transport])}>
                {scanResult.transport}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="h-2 w-2 rounded-full bg-primary/80" />
              <span>{formatResultCountLabel(scanResult.items.length)}</span>
              <span>{formatScanTimestamp(scanResult.scannedAt)}</span>
            </div>
            <p className={cardSubtextClass}>{scanResult.message}</p>
          </div>
        )}

        {renderCardAction(source, newFileCount, isMegaDrive, isLive)}
      </div>
    );
  };

  return (
    <Tabs value={activeSourceTab} onValueChange={setActiveSourceTab} className="space-y-4">
      <div className="flex justify-center">
        <TabsList className="grid h-auto w-full max-w-md grid-cols-2 rounded-2xl border border-border/50 bg-background/85 p-1.5 shadow-sm backdrop-blur-md">
          <TabsTrigger
            value="new"
            className="rounded-xl px-6 py-2.5 text-sm font-semibold text-muted-foreground transition-all data-[state=active]:bg-green-700 data-[state=active]:text-white data-[state=active]:shadow-sm"
          >
            New
          </TabsTrigger>
          <TabsTrigger
            value="existing"
            className="rounded-xl px-6 py-2.5 text-sm font-semibold text-muted-foreground transition-all data-[state=active]:bg-green-700 data-[state=active]:text-white data-[state=active]:shadow-sm"
          >
            Existing
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="new" className="space-y-4">
        <div className="glass-card">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground">New sources</h2>
            <div className="flex items-center gap-3">
              {lastScanLabel && (
                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <CheckCircle className="h-3.5 w-3.5 text-green-700" />
                  Scanned {lastScanLabel}
                </span>
              )}
              <Button
                onClick={() => void runScan()}
                disabled={isScanning}
                size="sm"
                className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 h-9 px-4"
              >
                {isScanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                {isScanning ? "Scanning..." : "Scan now"}
              </Button>
            </div>
          </div>

          {(isScanning || scanNotice) && (
            <div
              className={cn(
                "mb-4 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm",
                isScanning ? statusBannerStyles.active : statusBannerStyles.complete,
              )}
            >
              {isScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              <span>{isScanning ? scanNotice ?? "Scanning audio sources..." : scanNotice}</span>
            </div>
          )}

          <div className="space-y-3">
            {/*
             * SOURCE vs PUBLISH cloud drive note:
             * - "MEGA" here = source scanning (where audio files are fetched FROM)
             * - "Dropbox" in publish/settings = upload destination (where audio is PUBLISHED TO)
             * These are two different services for two different purposes.
             */}

            <FilterTabs
              tabs={sourceFilterTabs}
              activeTab={newSourceFilter}
              onChange={setNewSourceFilter}
              getCount={(tabId) =>
                tabId === "all" ? 0 : (displayScanResults.find((result) => result.provider === tabId)?.items.length ?? 0)
              }
            />

            {/* Source tiles */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {visibleNewSources.map((source) => (
                <SourceCard key={source.name} source={source} />
              ))}
            </div>

            {scanError && (
              <div className={cn("rounded-2xl border px-4 py-3 text-sm", scanStatusStyles.error)}>
                {scanError}
              </div>
            )}

            {/* File count header with selection controls */}
            {totalScanItems > 0 && (
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {totalScanItems} file{totalScanItems === 1 ? "" : "s"}
                  </span>
                  {selectedQueueIds.length > 0 && (
                    <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                      {selectedQueueIds.length} selected
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={queueableNewItems.length > 0 ? selectAllNewItems : clearSelectedNewItems}
                  className="text-xs font-medium text-primary hover:text-primary/80"
                >
                  {selectedQueueIds.length > 0 ? "Clear selection" : "Select all"}
                </button>
              </div>
            )}

            {displayScanResults.filter(r => newSourceFilter === "all" || r.provider === newSourceFilter).map((result) => {
              // Get unfiltered total for MEGA
              const megaUnfilteredTotal = result.provider === "mega-drive"
                ? (matchedScanResults.find(r => r.provider === "mega-drive")?.items.length ?? 0)
                : 0;

              return (
              <div
                key={result.provider}
                id={`source-results-${result.provider}`}
                className={cn("rounded-2xl bg-secondary/20 p-4", GLASS_BORDER)}
              >
                {/* Unified header — icon + title + badges left, total number right */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className={cn("rounded-xl p-2.5", 
                      result.provider === "mega-drive" ? "bg-blue-700/15" :
                      result.provider === "masjid-site" ? "bg-green-700/15" :
                      result.provider === "livemasjid" ? "bg-violet-600/15" :
                      "bg-orange-600/15"
                    )}>
                      {result.provider === "mega-drive" && <Cloud className="h-5 w-5 text-blue-800" />}
                      {result.provider === "masjid-site" && <Globe className="h-5 w-5 text-green-800" />}
                      {result.provider === "livemasjid" && <Wifi className="h-5 w-5 text-violet-700" />}
                      {result.provider === "mixlr" && <Radio className="h-5 w-5 text-orange-700" />}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-base font-semibold text-foreground">{result.sourceName}</h3>
                        <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", scanStatusStyles[result.status])}>
                          {scanStatusLabels[result.status]}
                        </span>
                        <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide", transportStyles[result.transport])}>
                          {result.transport}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="rounded-full bg-slate-200/80 border border-slate-300/60 px-2.5 py-0.5 text-[10px] font-medium text-slate-500">
                          {formatScanTimestamp(result.scannedAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-2xl sm:text-3xl font-bold text-primary tabular-nums">
                      {result.provider === "mega-drive" ? megaUnfilteredTotal : result.items.length}
                    </p>
                    <p className="text-[11px] text-muted-foreground">items</p>
                  </div>
                </div>

                {result.provider === "masjid-site" && (
                  <div className="mt-4 rounded-2xl border border-border/40 bg-background/50 p-3">
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-green-800">
                            Masjid Site Section
                          </span>
                          {MASJID_SITE_SECTION_LABELS.map((label) => (
                            <button
                              key={label}
                              type="button"
                              onClick={() => {
                                setSelectedMasjidSiteSection(label);
                                setSelectedMasjidSiteDate("all");
                              }}
                              className={cn(
                                "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                                selectedMasjidSiteSection === label
                                  ? "border-green-700/35 bg-green-700/15 text-green-800"
                                  : "border-slate-300/70 bg-slate-100/80 text-slate-700 hover:bg-slate-200/80",
                              )}
                            >
                              {label} ({masjidSiteSectionCounts.get(label) ?? 0})
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-blue-700/25 bg-blue-700/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-blue-800">
                            Lookback
                          </span>
                          <Select value={masjidSiteLookbackDays} onValueChange={setMasjidSiteLookbackDays}>
                            <SelectTrigger className="h-9 w-[138px] rounded-xl border-slate-400/50 bg-slate-200/80 text-sm font-semibold text-slate-700 shadow-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                              {MASJID_SITE_DAY_OPTIONS.map((value) => (
                                <SelectItem key={value} value={value}>
                                  Last {value}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {result.provider === "mega-drive" && (
                  <div className="mt-4 rounded-2xl border border-border/40 bg-background/50 p-3">
                    <div className="flex justify-center">
                      <div className="inline-flex flex-wrap justify-center items-center gap-1 rounded-2xl border border-border/50 bg-background/85 p-1.5 shadow-sm backdrop-blur-md">
                        <span className="rounded-xl px-3 py-1.5 text-[11px] font-medium uppercase tracking-wide text-blue-800 bg-blue-700/10 border border-blue-700/25">
                          MEGA Sections
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedMegaSection("all")}
                          className={cn(
                            "rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
                            selectedMegaSection === "all"
                              ? "bg-green-700 text-white shadow-sm"
                              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                          )}
                        >
                          All
                        </button>
                        {MEGA_SECTION_PRIORITY.map((section) => {
                          const count = megaSectionCounts.get(section) ?? 0;
                          return (
                            <button
                              key={section}
                              type="button"
                              onClick={() => setSelectedMegaSection(section)}
                              className={cn(
                                "rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
                                selectedMegaSection === section
                                  ? "bg-green-700 text-white shadow-sm"
                                  : count === 0
                                    ? "text-muted-foreground/40 hover:bg-accent/50"
                                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                              )}
                            >
                              {section}{count > 0 ? ` (${count})` : ""}
                            </button>
                          );
                        })}
                        {/* Show any extra sections not in priority list */}
                        {[...megaSectionCounts.entries()]
                          .filter(([section]) => !MEGA_SECTION_PRIORITY.includes(section as typeof MEGA_SECTION_PRIORITY[number]))
                          .map(([section, count]) => (
                            <button
                              key={section}
                              type="button"
                              onClick={() => setSelectedMegaSection(section)}
                              className={cn(
                                "rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
                                selectedMegaSection === section
                                  ? "bg-green-700 text-white shadow-sm"
                                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                              )}
                            >
                              {section} ({count})
                            </button>
                          ))}
                      </div>
                    </div>
                    {/* Lookback controls — only for Morning, Jumuah, Shubguzari */}
                    {!["Special", "Jalsa", "all"].includes(selectedMegaSection) && (
                      <div className="flex flex-wrap justify-center items-center gap-2 mt-2">
                        {/* Items / Days toggle */}
                        <div className="inline-flex rounded-lg border border-border/50 bg-background/85 p-0.5">
                          <button
                            type="button"
                            onClick={() => setMegaLimitMode("items")}
                            className={cn(
                              "rounded-md px-3 py-1 text-xs font-medium transition-all",
                              megaLimitMode === "items"
                                ? "bg-slate-700 text-white shadow-sm"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            Items
                          </button>
                          <button
                            type="button"
                            onClick={() => setMegaLimitMode("days")}
                            className={cn(
                              "rounded-md px-3 py-1 text-xs font-medium transition-all",
                              megaLimitMode === "days"
                                ? "bg-slate-700 text-white shadow-sm"
                                : "text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {["Jumuah", "Shubguzari"].includes(selectedMegaSection) ? "Weeks" : "Days"}
                          </button>
                        </div>

                        {megaLimitMode === "items" ? (
                          <Select value={megaItemLimit} onValueChange={setMegaItemLimit}>
                            <SelectTrigger className="h-8 w-[140px] rounded-xl border-slate-400/50 bg-slate-200/80 text-sm font-semibold text-slate-700 shadow-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                              {["5", "10", "20", "50"].map((v) => (
                                <SelectItem key={v} value={v}>Last {v} items</SelectItem>
                              ))}
                              <SelectItem value="all">All items</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : ["Jumuah", "Shubguzari"].includes(selectedMegaSection) ? (
                          <Select value={megaLookbackWeeks} onValueChange={setMegaLookbackWeeks}>
                            <SelectTrigger className="h-8 w-[150px] rounded-xl border-slate-400/50 bg-slate-200/80 text-sm font-semibold text-slate-700 shadow-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                              {["1", "2", "4", "8", "12"].map((v) => (
                                <SelectItem key={v} value={v}>Last {v} week{v === "1" ? "" : "s"}</SelectItem>
                              ))}
                              <SelectItem value="all">All time</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <Select value={megaLookbackDays} onValueChange={setMegaLookbackDays}>
                            <SelectTrigger className="h-8 w-[140px] rounded-xl border-slate-400/50 bg-slate-200/80 text-sm font-semibold text-slate-700 shadow-sm">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                              {["3", "7", "14", "30"].map((v) => (
                                <SelectItem key={v} value={v}>Last {v} days</SelectItem>
                              ))}
                              <SelectItem value="all">All time</SelectItem>
                            </SelectContent>
                          </Select>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* MEGA folder links footer */}
                {result.provider === "mega-drive" && MEGA_FOLDER_LINKS.length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-border/30 pt-3">
                    {MEGA_FOLDER_LINKS.map((folder) => (
                      <a
                        key={folder.section}
                        href={folder.shareUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-xs text-muted-foreground hover:text-primary transition-colors"
                      >
                        <span className="text-primary font-medium">{folder.section}</span>
                        <span className="truncate">{folder.shareUrl.replace(/^https?:\/\//, "")}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 ml-auto" />
                      </a>
                    ))}
                  </div>
                )}

                {result.provider === "livemasjid" && liveMasjidAvailableDates.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-border/40 bg-background/50 p-3">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-violet-600">
                          Live Masjid Lookback
                        </span>
                        <Select value={liveMasjidLookbackDays} onValueChange={setLiveMasjidLookbackDays}>
                          <SelectTrigger className="h-9 w-[138px] rounded-xl border-slate-300/80 bg-slate-100 text-sm text-slate-800 shadow-none">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                            {LIVE_MASJID_DAY_OPTIONS.map((value) => (
                              <SelectItem key={value} value={value}>
                                Last {value} Day{value === "1" ? "" : "s"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedLiveMasjidDate("all")}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                            selectedLiveMasjidDate === "all"
                              ? liveMasjidFilterButtonStyles.active
                              : liveMasjidFilterButtonStyles.inactive,
                          )}
                        >
                          All Dates
                        </button>
                        {scopedLiveMasjidDates.map((date) => (
                          <button
                            key={date}
                            type="button"
                            onClick={() => setSelectedLiveMasjidDate(date)}
                            className={cn(
                              "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                              selectedLiveMasjidDate === date
                                ? liveMasjidFilterButtonStyles.active
                                : liveMasjidFilterButtonStyles.inactive,
                            )}
                          >
                            {formatDateBadge(date)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {result.items.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    {result.items.map((item) => {
                      const likelyLiveMasjidType = result.provider === "livemasjid" ? getLikelyLiveMasjidType(item) : undefined;
                      const queueId = `${result.provider}:${item.id}`;
                      const isQueuedInPending = queuedPipelineItemIds.has(queueId);
                      const isSelectableNewItem = item.state === "new" && !isQueuedInPending;
                      const isSelected = selectedQueueIdSet.has(queueId);

                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "rounded-2xl border px-3 py-3 transition-colors sm:px-4",
                            isSelected
                              ? "border-green-700/25 bg-green-700/10 shadow-sm"
                              : "border-transparent bg-background/70",
                          )}
                        >
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {item.state === "new" && (
                                  <Checkbox
                                    checked={selectedQueueIdSet.has(queueId)}
                                    onCheckedChange={(checked) => toggleQueueSelection(queueId, checked === true)}
                                    disabled={!isSelectableNewItem}
                                    className="mt-0.5 border-slate-400 data-[state=checked]:bg-green-700 data-[state=checked]:border-green-700"
                                  />
                                )}
                                <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                                {item.state && (
                                  <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", sourceItemStateStyles[item.state])}>
                                    {sourceItemStateLabels[item.state]}
                                  </span>
                                )}
                                {isQueuedInPending && (
                                  <span className="rounded-full border border-slate-300/80 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                    In pipeline
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                {item.recordedAt && (
                                  <span className={mutedMetadataBadgeClass}>
                                    {formatDateBadge(item.recordedAt)}
                                  </span>
                                )}
                                {item.duration && <span>{item.duration}</span>}
                                {item.size && <span className={blueMetadataBadgeClass}>{item.size}</span>}
                              </div>
                              {likelyLiveMasjidType && (
                                <div className="mt-2">
                                  <span
                                    className={cn(
                                      "inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium",
                                      likelyLiveMasjidTypeStyles[likelyLiveMasjidType] ?? likelyLiveMasjidTypeStyles["Likely Program"],
                                    )}
                                  >
                                    {likelyLiveMasjidType}
                                  </span>
                                </div>
                              )}
                            </div>
                            {item.audioUrl && (
                              <div className="flex flex-wrap items-center gap-2 lg:self-center">
                                {item.state === "new" && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className={cn("rounded-lg gap-1.5", neutralSlateButtonClass)}
                                    onClick={() => openSourcePreview(result, item)}
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    Preview
                                  </Button>
                                )}
                                <a
                                  href={item.audioUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex w-fit items-center gap-1.5 text-sm text-primary hover:underline"
                                >
                                  Open audio
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl bg-background/70 px-3 py-3 text-sm text-muted-foreground">
                    {totalScanItems === 0
                      ? "No audio URLs are currently available from the latest source scans."
                      : "No audio URLs are currently available from this source scan."}
                  </div>
                )}
              </div>
            )})}

            {/* Sticky bottom action bar */}
            {totalScanItems > 0 && (
              <div className={cn(
                "mt-4 rounded-2xl border border-border/50 bg-background/95 p-4 shadow-lg backdrop-blur-md",
                hasSelectedQueueItems && "sticky bottom-4 z-10",
              )}>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-muted-foreground">
                    {selectedQueueIds.length} of {totalScanItems} selected across all sources
                  </span>
                  <Button
                    className={cn(
                      "rounded-xl h-10 px-5 text-sm font-semibold gap-2",
                      hasSelectedQueueItems
                        ? "bg-primary hover:bg-primary/90 text-primary-foreground shadow-md"
                        : "bg-slate-200 text-slate-400 cursor-not-allowed",
                    )}
                    onClick={() => sendSelectedToReview(selectedQueueIds)}
                    disabled={!hasSelectedQueueItems}
                  >
                    Send to review →
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        <AudioPreviewDialog
          open={Boolean(sourcePreviewItem)}
          onOpenChange={(open) => {
            if (!open) {
              setSourcePreviewItem(null);
            }
          }}
          title={sourcePreviewItem?.title ?? "Audio Preview"}
          audioUrl={sourcePreviewItem?.audioUrl}
          source={sourcePreviewItem?.source}
          duration={sourcePreviewItem?.duration}
        />
      </TabsContent>

      <TabsContent value="existing" className="space-y-6">
        <div className="glass-card">
          <div className={cn("rounded-2xl bg-secondary/20 p-4", GLASS_BORDER)}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <h3 className="font-medium text-foreground">Existing Audios</h3>
                <p className="text-sm text-muted-foreground">
                  Configure existing-audio sources and scan them separately to see what has already been published.
                  {existingAudioLastScanLabel ? ` Last scan: ${existingAudioLastScanLabel}.` : ""}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="outline"
                  className={cn("rounded-xl gap-2", neutralSlateButtonClass)}
                  onClick={() => setEditingExistingSources(current => !current)}
                >
                  <Pencil className="h-4 w-4" />
                  {editingExistingSources ? "Done Editing" : "Edit URLs"}
                </Button>
                <Button
                  variant="outline"
                  className={cn("rounded-xl gap-2", neutralSlateButtonClass)}
                  onClick={addExistingAudioFeed}
                >
                  <Plus className="h-4 w-4" />
                  Add RSS Feed
                </Button>
                <Button
                  onClick={() => void scanExistingAudios({ showToast: true })}
                  disabled={isExistingAudioScanning}
                  className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground gap-2"
                >
                  {isExistingAudioScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  {isExistingAudioScanning ? "Scanning..." : "Scan Existing"}
                </Button>
              </div>
            </div>

            {(isExistingAudioScanning || existingAudioScanNotice) && (
              <div
                className={cn(
                  "mt-4 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm",
                  isExistingAudioScanning ? statusBannerStyles.active : statusBannerStyles.complete,
                )}
              >
                {isExistingAudioScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
                <span>{isExistingAudioScanning ? existingAudioScanNotice ?? "Scanning existing audio sources..." : existingAudioScanNotice}</span>
              </div>
            )}

            <div className="mt-4">
              <FilterTabs
                tabs={existingFilterTabs}
                activeTab={existingSourceFilter}
                onChange={setExistingSourceFilter}
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {existingSummaryCards
                .filter((card) => card.visible)
                .map((card) => (
                  <ExistingSourceCard key={card.id} {...card} />
                ))}
            </div>

            {hasVisibleExistingCsvBlock && (
              <div
                id="existing-source-csv"
                className={cn("mt-4 rounded-2xl p-4 transition-all", existingAudioCsvEnabled ? "bg-background/70" : "border border-border/60 bg-slate-100/60")}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">CSV Source Latest</p>
                  <p className="text-xs text-muted-foreground">
                    {existingAudioCsvEnabled
                      ? "Use the published sheet as an existing-audio check source."
                      : "CSV source is off. Turn it on to expand and scan this section."}
                  </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  {existingAudioCsvEnabled && csvExistingAudioResult && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className={cn("rounded-lg", clearPreviewButtonClass)}
                      onClick={clearCsvExistingAudioResult}
                    >
                      Clear
                    </Button>
                  )}
                  <Switch
                    checked={existingAudioCsvEnabled}
                    onCheckedChange={setExistingAudioCsvEnabled}
                    className="data-[state=checked]:bg-primary"
                  />
                </div>
              </div>

                {existingAudioCsvEnabled ? (
                  <>
                  <Input
                    value={existingAudioCsvUrl}
                    onChange={(event) => setExistingAudioCsvUrl(event.target.value)}
                    className="mt-3 h-10 rounded-xl border-border/60 bg-background"
                    placeholder="Paste CSV URL"
                    disabled={!editingExistingSources}
                  />

                  {csvExistingAudioResult ? (
                    <div className={cn("mt-3 rounded-2xl border p-3", existingAudioResultStyles[csvExistingAudioResult.status])}>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full border border-current/20 px-2 py-0.5 text-[11px] font-medium uppercase">
                              CSV
                            </span>
                          </div>
                          <p className="mt-1 text-sm">{csvExistingAudioResult.message}</p>
                        </div>
                        <span className="break-all text-xs opacity-80 sm:max-w-[55%]">{csvExistingAudioResult.url.replace(/^https?:\/\//, "")}</span>
                      </div>

                      {csvExistingAudioResult.items.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {csvExistingAudioResult.items.map((item) => (
                            <div
                              key={`csv-${item.category ?? "item"}-${item.topic ?? "topic"}-${item.year ?? "year"}-${item.date ?? "date"}-${item.title}`}
                              className="rounded-xl border border-border/40 bg-background/80 px-3 py-2 text-sm text-foreground"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                {item.category && (
                                  <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium text-green-800">
                                    {item.category}
                                  </span>
                                )}
                                {item.year && (
                                  <span className="rounded-full border border-pink-500/30 bg-pink-500/10 px-2.5 py-1 text-[11px] font-medium text-pink-600">
                                    {item.year}
                                  </span>
                                )}
                                {item.date && (
                                  <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-600">
                                    {item.date}
                                  </span>
                                )}
                                {(item.topic || item.title) && (
                                  <span className="rounded-full border border-blue-600/30 bg-blue-600/10 px-2.5 py-1 text-[11px] font-medium text-blue-700">
                                    {item.topic || item.title}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-3 rounded-2xl border border-border/50 bg-background/60 px-3 py-3 text-sm text-muted-foreground">
                      Scan Existing to preview the latest CSV category rows.
                    </div>
                  )}
                  </>
                ) : (
                  <>
                  <div className="mt-3 rounded-xl border border-slate-400/50 bg-slate-100 px-3 py-2 text-sm text-slate-600 break-all">
                    {existingAudioCsvUrl}
                  </div>
                  <div className="mt-3 rounded-2xl border border-slate-400/40 bg-slate-100/80 px-3 py-3 text-sm text-slate-600">
                    CSV preview is frozen while this source is off.
                  </div>
                  </>
                )}
              </div>
            )}

            {hasVisibleExistingRssBlock && (
              <div id="existing-source-rss" className="mt-4 rounded-2xl bg-background/70 p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">RSS Feeds Podcasts</p>
                  <p className="text-xs text-muted-foreground">Turn feed categories on or off for existing-audio checks.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                  <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-violet-600">
                    RSS Lookback
                  </span>
                  {existingRssPreviewCount > 0 && (
                    <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium text-green-800">
                      {existingRssPreviewCount} item{existingRssPreviewCount === 1 ? "" : "s"}
                    </span>
                  )}
                  <Select value={existingAudioLookback} onValueChange={setExistingAudioLookback}>
                    <SelectTrigger className="h-9 w-[132px] rounded-xl border-slate-400/50 bg-slate-100 text-sm text-slate-700">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                      {LOOKBACK_OPTIONS.map((value) => (
                        <SelectItem key={value} value={value}>
                          Last {value}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                </div>
                <div className="mt-3 space-y-2">
                {existingAudioFeeds.map((feed) => (
                  <div
                    key={feed.id}
                    className={cn(
                      "rounded-2xl border px-3 py-3 transition-all",
                      feed.enabled ? "border-border/60 bg-background/60" : "border-slate-400/50 bg-slate-100/60",
                    )}
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {editingExistingSources ? (
                            <Input
                              value={feed.category}
                              onChange={(event) => updateExistingAudioFeed(feed.id, "category", event.target.value)}
                              className={cn(
                                "h-10 rounded-xl sm:min-w-[220px]",
                                feed.enabled
                                  ? "border-green-700/30 bg-green-700/10 text-green-800"
                                  : "border-slate-400/50 bg-slate-200 text-slate-700"
                              )}
                              disabled={!editingExistingSources}
                            />
                          ) : (
                            <div
                              className={cn(
                                "inline-flex h-10 max-w-full items-center rounded-xl px-3 text-sm font-medium",
                                feed.enabled
                                  ? "border border-green-700/30 bg-green-700/10 text-green-800"
                                  : "border border-slate-500/40 bg-slate-200 text-slate-700",
                              )}
                            >
                              {feed.category}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {editingExistingSources && isCustomExistingAudioFeed(feed.id) && (
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className={cn("h-9 w-9 rounded-lg", neutralSlateButtonClass)}
                              onClick={() => removeExistingAudioFeed(feed.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                          {feed.enabled && existingAudioResultsById.get(feed.id) && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className={cn("rounded-lg", clearPreviewButtonClass)}
                              onClick={() => clearRssExistingAudioResult(feed.id)}
                            >
                              Clear
                            </Button>
                          )}
                          <Switch
                            checked={feed.enabled}
                            onCheckedChange={(enabled) => toggleExistingAudioFeed(feed.id, enabled)}
                            className="data-[state=checked]:bg-primary"
                          />
                        </div>
                      </div>

                      {editingExistingSources ? (
                        <Input
                          value={feed.url}
                          onChange={(event) => updateExistingAudioFeed(feed.id, "url", event.target.value)}
                          className={cn(
                            "h-10 rounded-xl",
                            feed.enabled
                              ? "border-border/60 bg-background"
                              : "border-slate-400/50 bg-slate-100 text-slate-600"
                          )}
                          disabled={!editingExistingSources}
                        />
                      ) : (
                        <div
                          className={cn(
                            "rounded-xl border px-3 py-2 text-sm break-all",
                            feed.enabled
                              ? "border-border/50 bg-background/80 text-muted-foreground"
                              : "border-slate-400/50 bg-slate-100 text-slate-600"
                          )}
                        >
                          {feed.url}
                        </div>
                      )}
                    </div>

                    {feed.enabled ? (
                      existingAudioResultsById.get(feed.id) ? (
                        <div className={cn("mt-3 rounded-2xl border p-3", existingAudioResultStyles[existingAudioResultsById.get(feed.id)!.status])}>
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="rounded-full border border-current/20 px-2 py-0.5 text-[11px] font-medium uppercase">
                                  RSS
                                </span>
                              </div>
                              <p className="mt-1 text-sm">{existingAudioResultsById.get(feed.id)!.message}</p>
                            </div>
                            <span className="break-all text-xs opacity-80 sm:max-w-[55%]">{feed.url.replace(/^https?:\/\//, "")}</span>
                          </div>

                          {existingAudioResultsById.get(feed.id)!.items.length > 0 && (
                            <div className="mt-3 space-y-2">
                              {existingAudioResultsById.get(feed.id)!.items.map((item) => (
                                <div
                                  key={`${feed.id}-${item.category ?? "item"}-${item.title}`}
                                  className="rounded-xl border border-border/40 bg-background/80 px-3 py-2 text-sm text-foreground"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    {item.category && (
                                      <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium text-green-800">
                                        {item.category}
                                      </span>
                                    )}
                                    {item.date && (
                                      <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-600">
                                        {formatDateBadge(item.date)}
                                      </span>
                                    )}
                                    <span>{item.title}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="mt-3 rounded-2xl border border-border/50 bg-background/60 px-3 py-3 text-sm text-muted-foreground">
                          Scan Existing to preview the latest RSS items for this feed.
                        </div>
                      )
                    ) : (
                      <div className="mt-3 rounded-2xl border border-slate-400/40 bg-slate-100/80 px-3 py-3 text-sm text-slate-600">
                        This feed is off. Turn it on to show the URL and RSS preview.
                      </div>
                    )}
                  </div>
                ))}
                {!existingAudioFeeds.some(feed => existingAudioResultsById.get(feed.id)) && (
                  <div className="rounded-2xl border border-border/50 bg-background/60 px-3 py-3 text-sm text-muted-foreground">
                    Scan Existing to preview the latest RSS items for enabled feeds.
                  </div>
                )}
                </div>
              </div>
            )}
          </div>
        </div>
      </TabsContent>
    </Tabs>
  );
};
