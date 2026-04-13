import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Globe, Cloud, Radio, Wifi, CheckCircle, ExternalLink,
  Loader2, RefreshCw, Pencil, Plus, Trash2, Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { DASHBOARD_SOURCES, MASJID_SITE_SOURCE_CONFIG, scanConfiguredAudioSources } from "@/lib/audio-sources";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import type { AudioItem, Source } from "@/types/dashboard";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources";
import { AudioPreviewDialog } from "./AudioPreviewDialog";

// ─── Icon map ────────────────────────────────────────────────────────────────

const iconMap = { globe: Globe, cloud: Cloud, radio: Radio, wifi: Wifi };

// ─── Formatters ──────────────────────────────────────────────────────────────

const formatSourceDetail = (source: Source) => {
  if (source.audioUrlPattern) return "Timestamp → CDN mp3 pattern";
  if (source.scanUrl) return source.scanUrl.replace(/^https?:\/\//, "");
  return source.status === "monitoring" ? "Monitoring enabled" : "Source connected";
};

const formatScanTimestamp = (value: string) =>
  new Date(value).toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" });

const formatDateBadge = (value?: string) => {
  if (!value) return undefined;
  const normalized = normalizeDateForMatch(value);
  if (!normalized) return value;
  const parsed = new Date(`${normalized}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "2-digit" });
};

const parseSizeToMb = (value?: string) => {
  if (!value) return undefined;
  const m = value.trim().match(/^(\d+(?:\.\d+)?)\s*(KB|MB|GB)$/i);
  if (!m) return undefined;
  const n = Number(m[1]);
  const u = m[2].toUpperCase();
  if (u === "KB") return n / 1024;
  if (u === "GB") return n * 1024;
  return n;
};

const parseDurationToSeconds = (value?: string) => {
  if (!value) return undefined;
  const parts = value.split(":").map(Number);
  if (parts.some(Number.isNaN)) return undefined;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return undefined;
};

// ─── Types ───────────────────────────────────────────────────────────────────

type ExistingAudioFeed = { id: string; category: string; url: string; enabled: boolean };

type ExistingAudioScanResult = {
  id: string; label: string; type: "csv" | "rss"; url: string;
  status: "success" | "configured" | "error"; message: string;
  items: Array<{ title: string; category?: string; topic?: string; year?: string; date?: string; speaker?: string }>;
};

type ExistingMatchRecord = { variants: string[]; dateToken?: string; speakerToken?: string };

const LIKELY_LIVE_MASJID_TYPES = ["Likely Adhan", "Likely Salaah", "Likely Program"] as const;
type LikelyLiveMasjidType = (typeof LIKELY_LIVE_MASJID_TYPES)[number];

const MASJID_SITE_SECTION_LABELS = MASJID_SITE_SOURCE_CONFIG.pages.map((p) => p.label);
type MasjidSiteSectionLabel = (typeof MASJID_SITE_SECTION_LABELS)[number];

type SourceMonitorProps = {
  onAddPendingItems?: (items: AudioItem[]) => number;
  pendingItemIds?: string[];
};

// ─── Constants ───────────────────────────────────────────────────────────────

const EXISTING_AUDIO_CSV_DEFAULT_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQR9ZV9N6lvadIblIT0i0-PE_p5NxEzggBmzmkEEpgjnHkh-9NfX2obhZ9hUMlATxybubAqzIPtoiTk/pub?gid=704889911&single=true&output=csv";
const LOOKBACK_OPTIONS = Array.from({ length: 15 }, (_, i) => String(i + 1));
const LIVE_MASJID_DAY_OPTIONS = Array.from({ length: 7 }, (_, i) => String(i + 1));
const MASJID_SITE_DAY_OPTIONS = Array.from({ length: 10 }, (_, i) => String(i + 1));
const DATE_MONTH_INDEX: Record<string, number> = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7,
  sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
};

const DEFAULT_RSS_FEEDS: ExistingAudioFeed[] = [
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
];

// ─── Style maps ───────────────────────────────────────────────────────────────

const scanStatusStyles: Record<SourceScanSummary["status"], string> = {
  success: "border-green-700/30 bg-green-700/10 text-green-800",
  empty: "border-destructive/30 bg-destructive/10 text-destructive",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
};
const scanStatusLabels: Record<SourceScanSummary["status"], string> = {
  success: "Scan ready", empty: "No new audio", error: "Scan error",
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
  new: "New", duplicate: "Exists",
};
const likelyLiveMasjidTypeStyles: Record<LikelyLiveMasjidType, string> = {
  "Likely Adhan": "border-yellow-700/30 bg-yellow-700/10 text-yellow-800",
  "Likely Salaah": "border-pink-700/30 bg-pink-700/10 text-pink-800",
  "Likely Program": "border-blue-700/30 bg-blue-700/10 text-blue-800",
};
const existingAudioResultStyles: Record<ExistingAudioScanResult["status"], string> = {
  success: "border-green-700/30 bg-green-700/10 text-green-800",
  configured: "border-blue-600/30 bg-blue-600/10 text-blue-700",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
};
const neutralSlateButtonClass = "border-slate-400/50 bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-800";
const clearPreviewButtonClass = "border-orange-600/30 bg-orange-600/10 text-orange-700 hover:bg-orange-600/15 hover:text-orange-800";
const liveMasjidFilterButtonStyles = {
  active: "border-green-700/30 bg-green-700 text-white",
  inactive: "border-slate-300/80 bg-slate-100 text-slate-700 hover:bg-slate-200/80",
} as const;
const masjidSiteFilterButtonStyles = {
  active: "border-violet-500/30 bg-violet-500/10 text-violet-700",
  inactive: "border-slate-300/80 bg-slate-100 text-slate-700 hover:bg-slate-200/80",
} as const;

// Source tile colour map
const sourceTileColours: Record<string, { bg: string; icon: string }> = {
  "masjid-site": { bg: "bg-green-700/10",  icon: "text-green-800"  },
  "mega-drive":  { bg: "bg-blue-600/10",   icon: "text-blue-700"   },
  "mixlr":       { bg: "bg-amber-500/10",  icon: "text-amber-700"  },
  "livemasjid":  { bg: "bg-violet-500/10", icon: "text-violet-700" },
  "dropbox":     { bg: "bg-sky-600/10",    icon: "text-sky-700"    },
};

// ─── Pure helpers ─────────────────────────────────────────────────────────────

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const isValidHttpUrl = (value: string) => {
  try { const u = new URL(value); return u.protocol === "http:" || u.protocol === "https:"; }
  catch { return false; }
};

const isCustomExistingAudioFeed = (feedId: string) => feedId.startsWith("custom-feed-");

const parseCsvLine = (line: string) =>
  (line.match(/(\"([^\"]|\"\")*\"|[^,]+)/g) ?? [])
    .map(v => v.trim().replace(/^\"|\"$/g, "").replace(/\"\"/g, "\""));

const normalizeCsvHeader = (v: string) =>
  v.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

const findCsvColumnIndex = (headers: string[], aliases: string[]) =>
  headers.findIndex(h => aliases.some(a => h.includes(a)));

const extractDateFromText = (value?: string) => {
  if (!value) return undefined;
  const t = value.trim();
  const m = t.match(/^\d{1,2}-[A-Za-z]{3}-\d{2,4}/)?.[0] ?? t.match(/^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}/)?.[0];
  return m?.trim();
};

const stripLeadingDate = (value?: string) => {
  if (!value) return undefined;
  return value
    .replace(/^\d{1,2}-[A-Za-z]{3}-\d{2,4}\s*[-–—:]?\s*/i, "")
    .replace(/^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\s*[-–—:]?\s*/i, "")
    .trim();
};

const stripCategoryPrefix = (value?: string) => {
  if (!value) return undefined;
  return value.includes("•") ? value.split("•").slice(-1)[0]?.trim() : value.trim();
};

const normalizeDateForMatch = (value?: string): string | undefined => {
  if (!value) return undefined;
  const iso = value.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const long = value.match(/\b(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](\d{2,4})\b/);
  if (long) {
    const [, d, mon, y] = long;
    const mi = DATE_MONTH_INDEX[mon.toLowerCase()];
    if (mi !== undefined) {
      const yr = y.length === 2 ? `20${y}` : y;
      return `${yr}-${String(mi + 1).padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
  }
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return undefined;
};

const extractFileName = (value?: string) => {
  if (!value) return undefined;
  const seg = value.split("/").pop();
  if (!seg) return undefined;
  try { return decodeURIComponent(seg); } catch { return seg; }
};

const extractSpeakerFromText = (value?: string) => {
  if (!value) return undefined;
  const s = value.replace(/\.mp3$/i, "").trim();
  const m1 = s.match(/\bby\s+((?:ml|moulana|maulana|mufti|molana|shaykh|sheikh)\b[\w.\s'-]*)$/i);
  if (m1?.[1]) return m1[1].trim();
  const m2 = s.match(/(?:[-–—]\s*)((?:ml|moulana|maulana|mufti|molana|shaykh|sheikh)\b[\w.\s'-]*)$/i);
  return m2?.[1]?.trim();
};

const normalizeMatchValue = (value?: string) => {
  if (!value) return "";
  return value
    .normalize("NFKD").toLowerCase()
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/^\d{8,14}\s*/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ").trim();
};

const normalizeSpeakerForMatch = (value?: string) => {
  const n = normalizeMatchValue(value);
  return n ? n.replace(/^(ml|moulana|maulana|mufti|molana|shaykh|sheikh)\s+/i, "").trim() : "";
};

const buildMatchVariants = (...values: Array<string | undefined>) => {
  const set = new Set<string>();
  values.forEach(v => {
    if (!v) return;
    const t = v.trim();
    const wc = stripCategoryPrefix(t);
    const wd = stripLeadingDate(wc);
    [t, wc, wd].forEach(c => { const n = normalizeMatchValue(c); if (n) set.add(n); });
  });
  return Array.from(set);
};

const buildExistingMatchRecords = (results: ExistingAudioScanResult[]): ExistingMatchRecord[] =>
  results.flatMap(result =>
    result.items.map(item => {
      const topicOrTitle = item.topic ?? item.title;
      return {
        variants: buildMatchVariants(
          item.title, item.topic,
          item.date ? `${item.date} ${topicOrTitle}` : undefined,
          item.category ? `${item.category} ${topicOrTitle}` : undefined,
          item.speaker ? `${item.speaker} ${topicOrTitle}` : undefined,
        ),
        dateToken: normalizeDateForMatch(item.date) ?? normalizeDateForMatch(item.title),
        speakerToken: normalizeSpeakerForMatch(item.speaker ?? extractSpeakerFromText(topicOrTitle)),
      };
    }),
  );

const hasExistingAudioMatch = (item: SourceScanItem, records: ExistingMatchRecord[]) => {
  const candidates = buildMatchVariants(
    item.title, stripCategoryPrefix(item.title), extractFileName(item.audioUrl),
  );
  const srcDate = normalizeDateForMatch(item.title)
    ?? normalizeDateForMatch(extractFileName(item.audioUrl))
    ?? normalizeDateForMatch(item.recordedAt);
  const srcSpeaker = normalizeSpeakerForMatch(
    extractSpeakerFromText(item.title) ?? extractSpeakerFromText(extractFileName(item.audioUrl)),
  );
  if (candidates.length === 0 || records.length === 0) return false;
  return candidates.some(c =>
    records.some(r => {
      const variantMatch = r.variants.some(
        e => c === e || (c.length >= 18 && c.includes(e)) || (e.length >= 18 && e.includes(c)),
      );
      if (variantMatch) {
        if (srcDate && r.dateToken) return srcDate === r.dateToken;
        return true;
      }
      return !!(srcSpeaker && srcDate && r.speakerToken && r.dateToken
        && srcSpeaker === r.speakerToken && srcDate === r.dateToken);
    }),
  );
};

const getCsvPreviewItems = (content: string) => {
  const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];
  const headers = parseCsvLine(lines[0]).map(normalizeCsvHeader);
  const catI  = findCsvColumnIndex(headers, ["category", "programme", "program", "feed"]);
  const topI  = findCsvColumnIndex(headers, ["topic", "title", "subject"]);
  const dateI = findCsvColumnIndex(headers, ["date", "recorded", "publish_date"]);
  const yearI = findCsvColumnIndex(headers, ["year"]);
  const urlI  = findCsvColumnIndex(headers, ["url", "link"]);
  return lines.slice(1).map(line => {
    const cells = parseCsvLine(line);
    const category = (catI >= 0 ? cells[catI] : cells[0]) || "Unknown";
    const rawTopic = topI >= 0 ? cells[topI] : undefined;
    const cleanedTopic = stripLeadingDate(rawTopic) || rawTopic;
    const dateFromTopic = extractDateFromText(rawTopic);
    const dateFromColumn = dateI >= 0 ? cells[dateI] : undefined;
    const year = yearI >= 0 ? cells[yearI] : undefined;
    const fallback = cells.find((c, i) => i !== catI && i !== topI && i !== yearI && i !== urlI && c)?.trim();
    const date = dateFromColumn || extractDateFromText(fallback) || dateFromTopic;
    return {
      category, topic: cleanedTopic || undefined, year: year || undefined,
      date: date || undefined,
      speaker: extractSpeakerFromText(cleanedTopic || fallback || line),
      title: cleanedTopic || fallback || line,
    };
  });
};

const getRssPreviewItems = (content: string, lookback: number) => {
  if (typeof window === "undefined") return [];
  const doc = new window.DOMParser().parseFromString(content, "application/xml");
  if (doc.querySelector("parsererror")) return [];
  return Array.from(doc.querySelectorAll("item"))
    .map(node => ({
      title: node.querySelector("title")?.textContent?.trim() ?? "",
      date: normalizeDateForMatch(node.querySelector("pubDate")?.textContent?.trim())
        ?? extractDateFromText(node.querySelector("title")?.textContent?.trim()),
      speaker: extractSpeakerFromText(node.querySelector("title")?.textContent?.trim()),
    }))
    .filter(i => Boolean(i.title))
    .slice(0, lookback);
};

const getMasjidSiteSection = (item: SourceScanItem): MasjidSiteSectionLabel | undefined => {
  const raw = item.section ?? item.title.split("•")[0]?.trim();
  if (!raw) return undefined;
  return MASJID_SITE_SECTION_LABELS.find(l => l.toLowerCase() === raw.toLowerCase());
};

const getMasjidSiteRecordedDate = (item: SourceScanItem) =>
  normalizeDateForMatch(item.recordedAt)
  ?? normalizeDateForMatch(item.title)
  ?? normalizeDateForMatch(extractFileName(item.audioUrl));

const getLikelyLiveMasjidType = (item: SourceScanItem): LikelyLiveMasjidType | undefined => {
  const mb = parseSizeToMb(item.size);
  const sec = parseDurationToSeconds(item.duration);
  if (mb !== undefined && mb < 2) return "Likely Adhan";
  if ((mb !== undefined && mb >= 2 && mb <= 4) || (sec !== undefined && sec < 4 * 60)) return "Likely Salaah";
  if ((mb !== undefined && mb > 4) || (sec !== undefined && sec >= 4 * 60)) return "Likely Program";
  return undefined;
};

// ─── Main component ───────────────────────────────────────────────────────────

export const SourceMonitor = ({ onAddPendingItems, pendingItemIds = [] }: SourceMonitorProps) => {
  const hasAutoScannedExistingRef = useRef(false);

  const [scanResults, setScanResults]     = useState<SourceScanSummary[]>([]);
  const [scanError, setScanError]         = useState<string | null>(null);
  const [isScanning, setIsScanning]       = useState(false);
  const [scanNotice, setScanNotice]       = useState<string | null>(null);
  const [lastScanLabel, setLastScanLabel] = useState<string | null>(null);

  const [activeTab, setActiveTab]                   = useState<"new" | "existing">("new");
  const [activeTileProvider, setActiveTileProvider] = useState<string | null>(null);

  const [editingExistingSources, setEditingExistingSources]         = useState(false);
  const [isExistingAudioScanning, setIsExistingAudioScanning]       = useState(false);
  const [existingAudioResults, setExistingAudioResults]             = useState<ExistingAudioScanResult[]>([]);
  const [existingAudioScanNotice, setExistingAudioScanNotice]       = useState<string | null>(null);
  const [existingAudioLastScanLabel, setExistingAudioLastScanLabel] = useState<string | null>(null);
  const [existingAudioCsvEnabled, setExistingAudioCsvEnabled]       = useState(true);
  const [existingAudioCsvUrl, setExistingAudioCsvUrl]               = useState(EXISTING_AUDIO_CSV_DEFAULT_URL);
  const [existingAudioLookback, setExistingAudioLookback]           = useState("5");
  const [existingAudioFeeds, setExistingAudioFeeds]                 = useState(DEFAULT_RSS_FEEDS);

  const [selectedMasjidSiteSection, setSelectedMasjidSiteSection] = useState<MasjidSiteSectionLabel>("Fajr");
  const [masjidSiteLookbackDays, setMasjidSiteLookbackDays]       = useState("7");
  const [selectedMasjidSiteDate, setSelectedMasjidSiteDate]       = useState<string>("all");
  const [liveMasjidLookbackDays, setLiveMasjidLookbackDays]       = useState("1");
  const [selectedLiveMasjidDate, setSelectedLiveMasjidDate]       = useState<string>("all");

  const [selectedQueueIds, setSelectedQueueIds] = useState<string[]>([]);
  const [sourcePreviewItem, setSourcePreviewItem] = useState<{
    title: string; audioUrl?: string; source: string; duration?: string;
  } | null>(null);

  // ── Derived ─────────────────────────────────────────────────────────────────

  const existingMatchRecords = useMemo(
    () => buildExistingMatchRecords(existingAudioResults),
    [existingAudioResults],
  );

  const matchedScanResults = useMemo(
    () => scanResults.map(r => ({
      ...r,
      items: r.items.map(item => ({
        ...item,
        state: hasExistingAudioMatch(item, existingMatchRecords) ? "duplicate" as const : "new" as const,
      })),
    })),
    [existingMatchRecords, scanResults],
  );

  const liveMasjidAvailableDates = useMemo(() => {
    const r = matchedScanResults.find(r => r.provider === "livemasjid");
    if (!r) return [];
    return Array.from(new Set(
      r.items.map(i => normalizeDateForMatch(i.recordedAt)).filter((v): v is string => Boolean(v)),
    )).sort((a, b) => b.localeCompare(a));
  }, [matchedScanResults]);

  const masjidSiteAvailableDates = useMemo(() => {
    const r = matchedScanResults.find(r => r.provider === "masjid-site");
    if (!r) return [];
    return Array.from(new Set(
      r.items
        .filter(i => getMasjidSiteSection(i) === selectedMasjidSiteSection)
        .map(i => getMasjidSiteRecordedDate(i))
        .filter((v): v is string => Boolean(v)),
    )).sort((a, b) => b.localeCompare(a));
  }, [matchedScanResults, selectedMasjidSiteSection]);

  const scopedMasjidSiteDates = useMemo(
    () => masjidSiteAvailableDates.slice(0, Number(masjidSiteLookbackDays)),
    [masjidSiteAvailableDates, masjidSiteLookbackDays],
  );

  const masjidSiteSectionCounts = useMemo(() => {
    const r = matchedScanResults.find(r => r.provider === "masjid-site");
    return new Map(MASJID_SITE_SECTION_LABELS.map(l => [
      l, r?.items.filter(i => getMasjidSiteSection(i) === l).length ?? 0,
    ]));
  }, [matchedScanResults]);

  const scopedLiveMasjidDates = useMemo(
    () => liveMasjidAvailableDates.slice(0, Number(liveMasjidLookbackDays)),
    [liveMasjidAvailableDates, liveMasjidLookbackDays],
  );

  const displayScanResults = useMemo(() =>
    matchedScanResults.map(result => {
      if (result.provider === "masjid-site") {
        const inSection = result.items.filter(i => getMasjidSiteSection(i) === selectedMasjidSiteSection);
        const inLookback = inSection.filter(i => {
          const d = getMasjidSiteRecordedDate(i);
          return d ? scopedMasjidSiteDates.includes(d) : true;
        });
        const items = selectedMasjidSiteDate === "all"
          ? inLookback
          : inLookback.filter(i => getMasjidSiteRecordedDate(i) === selectedMasjidSiteDate);
        return {
          ...result, items,
          message: items.length > 0
            ? `Showing ${items.length} ${selectedMasjidSiteSection} item${items.length === 1 ? "" : "s"} from the selected lookback.`
            : `No ${selectedMasjidSiteSection} items found for the selected lookback.`,
        };
      }
      if (result.provider !== "livemasjid") return result;
      const inLookback = result.items.filter(i => {
        const d = normalizeDateForMatch(i.recordedAt);
        return d ? scopedLiveMasjidDates.includes(d) : false;
      });
      const items = selectedLiveMasjidDate === "all"
        ? inLookback
        : inLookback.filter(i => normalizeDateForMatch(i.recordedAt) === selectedLiveMasjidDate);
      return {
        ...result, items,
        message: items.length > 0
          ? `Showing ${items.length} Live Masjid item${items.length === 1 ? "" : "s"} from the latest ${liveMasjidLookbackDays} day${liveMasjidLookbackDays === "1" ? "" : "s"}.`
          : `No Live Masjid items found for the selected date range.`,
      };
    }),
    [liveMasjidLookbackDays, matchedScanResults, scopedLiveMasjidDates, scopedMasjidSiteDates,
     selectedLiveMasjidDate, selectedMasjidSiteDate, selectedMasjidSiteSection],
  );

  const sourceGroups = useMemo(() => ({
    edited: DASHBOARD_SOURCES.filter(s => s.type === "edited"),
    live:   DASHBOARD_SOURCES.filter(s => s.type === "live"),
  }), []);

  const allSources = useMemo(() => [...sourceGroups.edited, ...sourceGroups.live], [sourceGroups]);

  const scanResultsByProvider = useMemo(
    () => new Map(displayScanResults.map(r => [r.provider, r])),
    [displayScanResults],
  );

  const queuedPendingItemIds = useMemo(
    () => new Set(pendingItemIds.map(id => String(id))),
    [pendingItemIds],
  );

  const selectableNewItems = useMemo(
    () => displayScanResults.flatMap(result =>
      result.items
        .filter(i => i.state === "new")
        .map(item => ({ queueId: `${result.provider}:${item.id}`, result, item })),
    ),
    [displayScanResults],
  );

  const selectedQueueIdSet = useMemo(() => new Set(selectedQueueIds), [selectedQueueIds]);
  const hasSelectedQueueItems = selectedQueueIds.length > 0;

  const queueableNewItems = useMemo(
    () => selectableNewItems.filter(e => !queuedPendingItemIds.has(e.queueId)),
    [queuedPendingItemIds, selectableNewItems],
  );

  const existingAudioResultsById = useMemo(
    () => new Map(existingAudioResults.map(r => [r.id, r])),
    [existingAudioResults],
  );

  const csvExistingAudioResult = existingAudioResultsById.get("csv-source");

  const visibleScanResults = useMemo(
    () => activeTileProvider
      ? displayScanResults.filter(r => r.provider === activeTileProvider)
      : displayScanResults,
    [activeTileProvider, displayScanResults],
  );

  // ── Actions ─────────────────────────────────────────────────────────────────

  const runScan = useCallback(async () => {
    try {
      setIsScanning(true);
      setScanError(null);
      setScanNotice("Scanning Masjid Site, Mega Drive, Mixlr, and Live Masjid...");
      const [results] = await Promise.all([
        scanConfiguredAudioSources({ limit: 30, liveMasjidLimit: 80 }), wait(900),
      ]);
      setScanResults(results);
      const ts = formatScanTimestamp(new Date().toISOString());
      const total = results.reduce((n, r) => n + r.items.length, 0);
      setLastScanLabel(ts);
      setScanNotice(`Scan completed at ${ts}`);
      toast.success("Audio sources scan completed", {
        description: `${total} result${total === 1 ? "" : "s"} loaded across ${results.length} sources.`,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Unable to scan audio sources.";
      setScanError(msg);
      setScanNotice("Scan failed. Please try again.");
      toast.error("Audio sources scan failed", { description: msg });
    } finally {
      setIsScanning(false);
    }
  }, []);

  const scrollToSourceResults = (provider?: Source["provider"]) => {
    if (!provider) return;
    document.getElementById(`source-results-${provider}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openSourceLink = (url?: string) => {
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");
  };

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
    setSelectedQueueIds(cur =>
      checked ? (cur.includes(queueId) ? cur : [...cur, queueId]) : cur.filter(id => id !== queueId),
    );
  };

  const selectAllNewItems = () => {
    setSelectedQueueIds(
      selectableNewItems.map(e => e.queueId).filter(id => !queuedPendingItemIds.has(id)),
    );
  };

  const clearSelectedNewItems = () => setSelectedQueueIds([]);

  const openSourcePreview = (result: SourceScanSummary, item: SourceScanItem) => {
    setSourcePreviewItem({ title: item.title, audioUrl: item.audioUrl, source: result.sourceName, duration: item.duration });
  };

  const addItemsToPendingQueue = (queueIds: string[]) => {
    if (!onAddPendingItems || queueIds.length === 0) return;
    const items = selectableNewItems
      .filter(e => queueIds.includes(e.queueId) && !queuedPendingItemIds.has(e.queueId))
      .map(e => createPendingAudioItem(e.result, e.item));
    if (items.length === 0) {
      toast.info("No new audio selected", { description: "Choose at least one New audio item." });
      return;
    }
    const added = onAddPendingItems(items);
    if (added > 0) {
      toast.success("Added to Pending", { description: `${added} audio ${added === 1 ? "item was" : "items were"} added.` });
    } else {
      toast.info("Already in Pending", { description: "The selected items are already in the Pending queue." });
    }
    setSelectedQueueIds(cur => cur.filter(id => !queueIds.includes(id)));
  };

  const scanExistingAudios = useCallback(async ({ showToast = true }: { showToast?: boolean } = {}) => {
    const lookback = Number(existingAudioLookback);
    const results: ExistingAudioScanResult[] = [];
    try {
      setIsExistingAudioScanning(true);
      setExistingAudioScanNotice("Scanning configured CSV and RSS sources...");

      if (existingAudioCsvEnabled) {
        if (!isValidHttpUrl(existingAudioCsvUrl)) {
          results.push({ id: "csv-source", label: "CSV Source", type: "csv", url: existingAudioCsvUrl,
            status: "error", message: "Enter a valid CSV URL before scanning.", items: [] });
        } else {
          try {
            const res = await fetch(existingAudioCsvUrl);
            if (!res.ok) throw new Error(`Status ${res.status}`);
            const items = getCsvPreviewItems(await res.text());
            results.push({ id: "csv-source", label: "CSV Source", type: "csv", url: existingAudioCsvUrl,
              status: "success",
              message: `Loaded ${items.length} CSV row${items.length === 1 ? "" : "s"} across the published category list.`,
              items });
          } catch (err) {
            results.push({ id: "csv-source", label: "CSV Source", type: "csv", url: existingAudioCsvUrl,
              status: "configured",
              message: `CSV source configured, but browser could not fetch it (${err instanceof Error ? err.message : "CSV scan failed"}).`,
              items: [] });
          }
        }
      }

      for (const feed of existingAudioFeeds.filter(f => f.enabled)) {
        if (!isValidHttpUrl(feed.url)) {
          results.push({ id: feed.id, label: feed.category, type: "rss", url: feed.url,
            status: "error", message: "Enter a valid RSS URL before scanning.", items: [] });
          continue;
        }
        try {
          const res = await fetch(feed.url);
          if (!res.ok) throw new Error(`Status ${res.status}`);
          const items = getRssPreviewItems(await res.text(), lookback).map(i => ({ ...i, category: feed.category }));
          results.push({ id: feed.id, label: feed.category, type: "rss", url: feed.url,
            status: items.length > 0 ? "success" : "configured",
            message: items.length > 0
              ? `Loaded ${items.length} feed item${items.length === 1 ? "" : "s"} from the latest ${lookback} entries.`
              : `Feed configured, but no RSS items parsed from the latest ${lookback} entries.`,
            items });
        } catch (err) {
          results.push({ id: feed.id, label: feed.category, type: "rss", url: feed.url,
            status: "configured",
            message: `Feed configured for last ${lookback} entries, but browser could not fetch it (${err instanceof Error ? err.message : "RSS scan failed"}).`,
            items: [] });
        }
      }

      setExistingAudioResults(results);
      const ts = formatScanTimestamp(new Date().toISOString());
      setExistingAudioLastScanLabel(ts);
      setExistingAudioScanNotice(`Existing sources checked at ${ts}`);
      if (showToast) toast.success("Existing audio sources checked", {
        description: `${results.length} source${results.length === 1 ? "" : "s"} processed.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to scan existing audio sources.";
      setExistingAudioScanNotice("Existing audio scan failed. Please try again.");
      if (showToast) toast.error("Existing audio scan failed", { description: msg });
    } finally {
      setIsExistingAudioScanning(false);
    }
  }, [existingAudioCsvEnabled, existingAudioCsvUrl, existingAudioFeeds, existingAudioLookback]);

  // ── Effects ─────────────────────────────────────────────────────────────────

  useEffect(() => { void runScan(); }, [runScan]);

  useEffect(() => {
    if (hasAutoScannedExistingRef.current) return;
    hasAutoScannedExistingRef.current = true;
    void scanExistingAudios({ showToast: false });
  }, [scanExistingAudios]);

  useEffect(() => {
    if (selectedLiveMasjidDate !== "all" && !scopedLiveMasjidDates.includes(selectedLiveMasjidDate))
      setSelectedLiveMasjidDate("all");
  }, [scopedLiveMasjidDates, selectedLiveMasjidDate]);

  useEffect(() => {
    if ((masjidSiteSectionCounts.get(selectedMasjidSiteSection) ?? 0) > 0) return;
    const next = MASJID_SITE_SECTION_LABELS.find(l => (masjidSiteSectionCounts.get(l) ?? 0) > 0);
    if (next) setSelectedMasjidSiteSection(next);
  }, [masjidSiteSectionCounts, selectedMasjidSiteSection]);

  useEffect(() => {
    if (selectedMasjidSiteDate !== "all" && !scopedMasjidSiteDates.includes(selectedMasjidSiteDate))
      setSelectedMasjidSiteDate("all");
  }, [scopedMasjidSiteDates, selectedMasjidSiteDate]);

  useEffect(() => {
    const valid = new Set(
      selectableNewItems.map(e => e.queueId).filter(id => !queuedPendingItemIds.has(id)),
    );
    setSelectedQueueIds(cur => cur.filter(id => valid.has(id)));
  }, [queuedPendingItemIds, selectableNewItems]);

  // ── Feed helpers ─────────────────────────────────────────────────────────────

  const toggleExistingAudioFeed = (id: string, enabled: boolean) =>
    setExistingAudioFeeds(cur => cur.map(f => f.id === id ? { ...f, enabled } : f));

  const updateExistingAudioFeed = (id: string, key: "category" | "url", value: string) =>
    setExistingAudioFeeds(cur => cur.map(f => f.id === id ? { ...f, [key]: value } : f));

  const addExistingAudioFeed = () => {
    setExistingAudioFeeds(cur => [
      ...cur,
      { id: `custom-feed-${Date.now()}`, category: `Custom Feed ${cur.length + 1}`, url: "", enabled: true },
    ]);
    setEditingExistingSources(true);
  };

  const removeExistingAudioFeed = (id: string) => {
    setExistingAudioFeeds(cur => cur.filter(f => f.id !== id));
    setExistingAudioResults(cur => cur.filter(r => r.id !== id));
  };

  const clearCsvResult = () => {
    setExistingAudioResults(cur => cur.filter(r => r.id !== "csv-source"));
    toast.success("CSV preview cleared");
  };

  const clearRssResult = (feedId: string) => {
    setExistingAudioResults(cur => cur.filter(r => r.id !== feedId));
    toast.success("RSS preview cleared");
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">

      {/* ── Command bar ── */}
      <div className="flex items-center gap-2 rounded-2xl border border-border/50 bg-background/85 p-1.5 shadow-sm backdrop-blur-md flex-wrap">
        {/* New / Existing toggle */}
        <div className="flex rounded-xl bg-muted/60 p-0.5 gap-0.5 shrink-0">
          {(["new", "existing"] as const).map(tab => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={cn(
                "rounded-lg px-4 py-2 text-sm font-semibold transition-all capitalize",
                activeTab === tab
                  ? "bg-green-700 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="h-5 w-px bg-border/60 shrink-0 hidden sm:block" />

        {/* Scan status */}
        <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground flex-1 min-w-0">
          {activeTab === "new" ? (
            isScanning
              ? <><Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 text-primary" /><span className="truncate">Scanning…</span></>
              : lastScanLabel
                ? <><CheckCircle className="h-3.5 w-3.5 shrink-0 text-green-700" /><span className="truncate">Scanned {lastScanLabel}</span></>
                : <span className="text-muted-foreground/60">Not yet scanned</span>
          ) : (
            isExistingAudioScanning
              ? <><Loader2 className="h-3.5 w-3.5 animate-spin shrink-0 text-primary" /><span className="truncate">Scanning…</span></>
              : existingAudioLastScanLabel
                ? <><CheckCircle className="h-3.5 w-3.5 shrink-0 text-green-700" /><span className="truncate">Checked {existingAudioLastScanLabel}</span></>
                : <span className="text-muted-foreground/60">Not yet scanned</span>
          )}
        </div>

        {/* Actions */}
        <div className="ml-auto flex items-center gap-2 shrink-0">
          {activeTab === "new" ? (
            <Button onClick={() => void runScan()} disabled={isScanning} size="sm"
              className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 h-9">
              {isScanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
              <span className="hidden xs:inline">{isScanning ? "Scanning…" : "Scan now"}</span>
            </Button>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" className={cn("rounded-xl gap-1.5 h-9", neutralSlateButtonClass)}
                onClick={() => setEditingExistingSources(e => !e)}>
                <Pencil className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{editingExistingSources ? "Done" : "Edit URLs"}</span>
              </Button>
              <Button variant="outline" size="sm" className={cn("rounded-xl gap-1.5 h-9", neutralSlateButtonClass)}
                onClick={addExistingAudioFeed}>
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Add RSS</span>
              </Button>
              <Button onClick={() => void scanExistingAudios({ showToast: true })}
                disabled={isExistingAudioScanning} size="sm"
                className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 h-9">
                {isExistingAudioScanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                <span className="hidden xs:inline">{isExistingAudioScanning ? "Scanning…" : "Scan existing"}</span>
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/*  NEW TAB                                                              */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {activeTab === "new" && (
        <div className="space-y-4">

          {/* Source tiles — horizontal scroll mobile, 2-col sm, 4-col lg */}
          <div className="flex gap-3 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible">
            {allSources.map(source => {
              const Icon = iconMap[source.icon];
              const result = source.provider ? scanResultsByProvider.get(source.provider) : undefined;
              const count = result?.items.length ?? source.newFiles ?? 0;
              const isLive = source.type === "live";
              const colours = source.provider
                ? (sourceTileColours[source.provider] ?? sourceTileColours["masjid-site"])
                : sourceTileColours["masjid-site"];
              const isActive = activeTileProvider === source.provider;

              return (
                <button
                  key={source.name}
                  type="button"
                  onClick={() => {
                    setActiveTileProvider(prev => prev === source.provider ? null : (source.provider ?? null));
                    if (source.provider) scrollToSourceResults(source.provider);
                  }}
                  className={cn(
                    "flex-shrink-0 w-[148px] sm:w-auto flex flex-col gap-2 rounded-2xl border p-3 text-left transition-all",
                    isActive
                      ? "border-primary/50 bg-primary/5 shadow-sm"
                      : "border-border/50 bg-background/60 hover:border-primary/30 hover:bg-background/90",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <div className={cn("p-2 rounded-xl shrink-0", colours.bg)}>
                      <Icon className={cn("h-3.5 w-3.5", colours.icon)} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">{source.name}</p>
                      <p className="text-[10px] text-muted-foreground truncate">
                        {formatSourceDetail(source).slice(0, 26)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-end justify-between">
                    <span className={cn("text-xl font-bold tabular-nums leading-none",
                      count === 0 ? "text-muted-foreground/40" : colours.icon)}>
                      {count}
                      <span className="text-[10px] font-normal text-muted-foreground ml-1">files</span>
                    </span>
                    <div className="flex flex-col items-end gap-1">
                      {result ? (
                        <span className={cn("text-[9px] font-medium px-1.5 py-0.5 rounded-full border",
                          scanStatusStyles[result.status])}>
                          {scanStatusLabels[result.status]}
                        </span>
                      ) : (
                        <span className="text-[9px] text-muted-foreground/40">—</span>
                      )}
                      {isLive && (
                        <span className="flex items-center gap-1 text-[9px] text-blue-700">
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-pulse" />
                          Live
                        </span>
                      )}
                    </div>
                  </div>

                  {source.provider === "dropbox" && source.scanUrl && (
                    <button type="button"
                      onClick={e => { e.stopPropagation(); openSourceLink(source.scanUrl); }}
                      className="text-[10px] text-primary hover:underline text-left">
                      Open folder ↗
                    </button>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active filter indicator */}
          {activeTileProvider && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-muted-foreground">Filtered by:</span>
              <button type="button" onClick={() => setActiveTileProvider(null)}
                className="flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary hover:bg-primary/20">
                {allSources.find(s => s.provider === activeTileProvider)?.name}
                <span className="opacity-60">✕</span>
              </button>
              <span className="text-xs text-muted-foreground/60">Tap tile again to clear</span>
            </div>
          )}

          {/* Scan error */}
          {scanError && (
            <div className={cn("rounded-2xl border px-4 py-3 text-sm", scanStatusStyles.error)}>
              {scanError}
            </div>
          )}

          {/* Scan result blocks */}
          <div className="space-y-3">
            {visibleScanResults.map(result => (
              <div
                key={result.provider}
                id={`source-results-${result.provider}`}
                className={cn("rounded-2xl bg-secondary/20 p-4", GLASS_BORDER)}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-medium text-foreground">{result.sourceName}</h3>
                      <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", scanStatusStyles[result.status])}>
                        {result.status}
                      </span>
                      <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide", transportStyles[result.transport])}>
                        {result.transport}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">{result.message}</p>
                  </div>
                  <div className="text-xs text-muted-foreground shrink-0">
                    {result.items.length} item{result.items.length === 1 ? "" : "s"} · {formatScanTimestamp(result.scannedAt)}
                  </div>
                </div>

                {/* Masjid Site filters */}
                {result.provider === "masjid-site" && (
                  <div className="mt-4 rounded-2xl border border-border/40 bg-background/50 p-3">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-green-800">
                          Section
                        </span>
                        {MASJID_SITE_SECTION_LABELS.map(label => (
                          <button key={label} type="button"
                            onClick={() => { setSelectedMasjidSiteSection(label); setSelectedMasjidSiteDate("all"); }}
                            className={cn(
                              "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                              selectedMasjidSiteSection === label
                                ? masjidSiteFilterButtonStyles.active
                                : masjidSiteFilterButtonStyles.inactive,
                            )}
                          >
                            {label} ({masjidSiteSectionCounts.get(label) ?? 0})
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="rounded-full border border-blue-700/25 bg-blue-700/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-blue-800">
                          Lookback
                        </span>
                        <Select value={masjidSiteLookbackDays} onValueChange={setMasjidSiteLookbackDays}>
                          <SelectTrigger className="h-9 w-[120px] rounded-xl border-slate-400/50 bg-slate-200/80 text-sm font-semibold text-slate-700">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                            {MASJID_SITE_DAY_OPTIONS.map(v => <SelectItem key={v} value={v}>Last {v}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Live Masjid date filters */}
                {result.provider === "livemasjid" && liveMasjidAvailableDates.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-border/40 bg-background/50 p-3">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-violet-600">
                          Lookback
                        </span>
                        <Select value={liveMasjidLookbackDays} onValueChange={setLiveMasjidLookbackDays}>
                          <SelectTrigger className="h-9 w-[120px] rounded-xl border-slate-300/80 bg-slate-100 text-sm text-slate-800">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                            {LIVE_MASJID_DAY_OPTIONS.map(v => (
                              <SelectItem key={v} value={v}>Last {v} Day{v === "1" ? "" : "s"}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button type="button" onClick={() => setSelectedLiveMasjidDate("all")}
                          className={cn("rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                            selectedLiveMasjidDate === "all"
                              ? liveMasjidFilterButtonStyles.active
                              : liveMasjidFilterButtonStyles.inactive)}>
                          All Dates
                        </button>
                        {scopedLiveMasjidDates.map(date => (
                          <button key={date} type="button" onClick={() => setSelectedLiveMasjidDate(date)}
                            className={cn("rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                              selectedLiveMasjidDate === date
                                ? liveMasjidFilterButtonStyles.active
                                : liveMasjidFilterButtonStyles.inactive)}>
                            {formatDateBadge(date)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Audio items */}
                {result.items.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    {result.items.map(item => {
                      const liveType = result.provider === "livemasjid" ? getLikelyLiveMasjidType(item) : undefined;
                      const queueId = `${result.provider}:${item.id}`;
                      const isQueuedInPending = queuedPendingItemIds.has(queueId);
                      const isSelectableNew = item.state === "new" && !isQueuedInPending;
                      const isSelected = selectedQueueIdSet.has(queueId);

                      return (
                        <div key={item.id}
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
                                    checked={isSelected}
                                    onCheckedChange={c => toggleQueueSelection(queueId, c === true)}
                                    disabled={!isSelectableNew}
                                    className="mt-0.5 border-slate-400 data-[state=checked]:bg-green-700 data-[state=checked]:border-green-700"
                                  />
                                )}
                                <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                                {item.state && (
                                  <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium",
                                    sourceItemStateStyles[item.state])}>
                                    {sourceItemStateLabels[item.state]}
                                  </span>
                                )}
                                {isQueuedInPending && (
                                  <span className="rounded-full border border-slate-300/80 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                    Pending
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                {item.recordedAt && <span>{item.recordedAt}</span>}
                                {item.duration && <span>{item.duration}</span>}
                                {item.size && <span>{item.size}</span>}
                              </div>
                              {liveType && (
                                <div className="mt-2">
                                  <span className={cn("inline-flex rounded-full border px-2.5 py-1 text-[11px] font-medium",
                                    likelyLiveMasjidTypeStyles[liveType])}>
                                    {liveType}
                                  </span>
                                </div>
                              )}
                            </div>
                            {item.audioUrl && (
                              <div className="flex flex-wrap items-center gap-2 lg:self-center">
                                {item.state === "new" && (
                                  <Button type="button" variant="outline" size="sm"
                                    className={cn("rounded-lg gap-1.5", neutralSlateButtonClass)}
                                    onClick={() => openSourcePreview(result, item)}>
                                    <Eye className="h-3.5 w-3.5" />
                                    Preview
                                  </Button>
                                )}
                                <a href={item.audioUrl} target="_blank" rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
                                  Open audio <ExternalLink className="h-3.5 w-3.5" />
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
                    No audio URLs are currently available from this source scan.
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* ── Sticky action bar ── */}
          <div className={cn("mt-2", hasSelectedQueueItems ? "sticky bottom-4 z-10" : "relative")}>
            <div className="rounded-2xl border-2 border-primary/20 bg-background/98 shadow-xl backdrop-blur-md overflow-hidden">
              <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-gradient-to-r from-primary/5 to-primary/10 border-b border-primary/10">
                <div className="flex items-center gap-2.5">
                  <div className={cn("h-2 w-2 rounded-full",
                    hasSelectedQueueItems ? "bg-primary animate-pulse" : "bg-muted-foreground/30")} />
                  <p className="text-sm font-medium text-foreground">
                    {hasSelectedQueueItems
                      ? <span className="text-primary font-semibold">
                          {selectedQueueIds.length} item{selectedQueueIds.length === 1 ? "" : "s"} selected
                        </span>
                      : "Ready to add items to pipeline"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground hidden sm:inline">
                    {queueableNewItems.length} new available
                  </span>
                  {hasSelectedQueueItems && (
                    <button type="button" onClick={clearSelectedNewItems}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <div className="px-4 sm:px-5 py-4">
                <div className="flex flex-col xs:flex-row gap-2.5">
                  <Button size="lg"
                    className={cn(
                      "flex-1 rounded-xl h-11 text-sm font-semibold shadow-md transition-all",
                      hasSelectedQueueItems
                        ? "bg-primary hover:bg-primary/90 text-primary-foreground hover:shadow-lg hover:scale-[1.02]"
                        : "bg-slate-300 text-slate-500 cursor-not-allowed",
                    )}
                    onClick={() => addItemsToPendingQueue(selectedQueueIds)}
                    disabled={!hasSelectedQueueItems}
                  >
                    Add selected to pipeline
                    {hasSelectedQueueItems && (
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-white/20 text-xs font-bold">
                        {selectedQueueIds.length}
                      </span>
                    )}
                  </Button>
                  <Button variant="outline" size="lg"
                    className={cn(
                      "flex-1 xs:flex-none rounded-xl h-11 px-5 text-sm font-medium transition-all",
                      queueableNewItems.length > 0
                        ? "border-slate-400/60 bg-white hover:bg-slate-50 text-slate-700 hover:shadow"
                        : "border-slate-300 bg-slate-100 text-slate-400 cursor-not-allowed",
                    )}
                    onClick={() => {
                      selectAllNewItems();
                      addItemsToPendingQueue(queueableNewItems.map(e => e.queueId));
                    }}
                    disabled={queueableNewItems.length === 0}
                  >
                    Add all new
                    {queueableNewItems.length > 0 && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        ({queueableNewItems.length})
                      </span>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════ */}
      {/*  EXISTING TAB                                                         */}
      {/* ══════════════════════════════════════════════════════════════════════ */}
      {activeTab === "existing" && (
        <div className="glass-card space-y-4">

          {(isExistingAudioScanning || existingAudioScanNotice) && (
            <div className={cn(
              "flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm",
              isExistingAudioScanning ? statusBannerStyles.active : statusBannerStyles.complete,
            )}>
              {isExistingAudioScanning
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <CheckCircle className="h-4 w-4" />}
              <span>{existingAudioScanNotice ?? "Scanning existing audio sources…"}</span>
            </div>
          )}

          {/* CSV source */}
          <div className={cn("rounded-2xl p-4 transition-all",
            existingAudioCsvEnabled ? "bg-background/70" : "border border-border/60 bg-slate-100/60")}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">CSV Source</p>
                <p className="text-xs text-muted-foreground">
                  {existingAudioCsvEnabled
                    ? "Use the published sheet as an existing-audio check source."
                    : "CSV source is off. Turn it on to scan this section."}
                </p>
              </div>
              <div className="flex items-center gap-2 self-start sm:self-auto">
                {existingAudioCsvEnabled && csvExistingAudioResult && (
                  <Button type="button" variant="outline" size="sm"
                    className={cn("rounded-lg", clearPreviewButtonClass)}
                    onClick={clearCsvResult}>
                    Clear
                  </Button>
                )}
                <Switch checked={existingAudioCsvEnabled} onCheckedChange={setExistingAudioCsvEnabled}
                  className="data-[state=checked]:bg-primary" />
              </div>
            </div>

            {existingAudioCsvEnabled && (
              <>
                <Input value={existingAudioCsvUrl} onChange={e => setExistingAudioCsvUrl(e.target.value)}
                  className="mt-3 h-10 rounded-xl border-border/60 bg-background"
                  placeholder="Paste CSV URL" disabled={!editingExistingSources} />
                {csvExistingAudioResult ? (
                  <div className={cn("mt-3 rounded-2xl border p-3", existingAudioResultStyles[csvExistingAudioResult.status])}>
                    <p className="text-sm">{csvExistingAudioResult.message}</p>
                    {csvExistingAudioResult.items.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {csvExistingAudioResult.items.map(item => (
                          <div key={`csv-${item.category}-${item.topic}-${item.year}-${item.date}-${item.title}`}
                            className="rounded-xl border border-border/40 bg-background/80 px-3 py-2 text-sm">
                            <div className="flex flex-wrap items-center gap-2">
                              {item.category && <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium text-green-800">{item.category}</span>}
                              {item.year && <span className="rounded-full border border-pink-500/30 bg-pink-500/10 px-2.5 py-1 text-[11px] font-medium text-pink-600">{item.year}</span>}
                              {item.date && <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-600">{item.date}</span>}
                              {(item.topic || item.title) && <span className="rounded-full border border-blue-600/30 bg-blue-600/10 px-2.5 py-1 text-[11px] font-medium text-blue-700">{item.topic || item.title}</span>}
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
            )}
          </div>

          {/* RSS feeds */}
          <div className="rounded-2xl bg-background/70 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-3">
              <div>
                <p className="text-sm font-medium text-foreground">RSS Feeds — Podcasts</p>
                <p className="text-xs text-muted-foreground">Turn categories on or off for existing-audio checks.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
                <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide text-violet-600">
                  RSS Lookback
                </span>
                <Select value={existingAudioLookback} onValueChange={setExistingAudioLookback}>
                  <SelectTrigger className="h-9 w-[120px] rounded-xl border-slate-400/50 bg-slate-100 text-sm text-slate-700">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className={cn("bg-background", GLASS_BORDER)}>
                    {LOOKBACK_OPTIONS.map(v => <SelectItem key={v} value={v}>Last {v}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              {existingAudioFeeds.map(feed => {
                const feedResult = existingAudioResultsById.get(feed.id);
                return (
                  <div key={feed.id}
                    className={cn("rounded-2xl border px-3 py-3 transition-all",
                      feed.enabled ? "border-border/60 bg-background/60" : "border-slate-400/50 bg-slate-100/60")}>
                    <div className="flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {editingExistingSources ? (
                            <Input value={feed.category}
                              onChange={e => updateExistingAudioFeed(feed.id, "category", e.target.value)}
                              className={cn("h-10 rounded-xl sm:min-w-[220px]",
                                feed.enabled
                                  ? "border-green-700/30 bg-green-700/10 text-green-800"
                                  : "border-slate-400/50 bg-slate-200 text-slate-700")} />
                          ) : (
                            <div className={cn("inline-flex h-10 max-w-full items-center rounded-xl px-3 text-sm font-medium",
                              feed.enabled
                                ? "border border-green-700/30 bg-green-700/10 text-green-800"
                                : "border border-slate-500/40 bg-slate-200 text-slate-700")}>
                              {feed.category}
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {editingExistingSources && isCustomExistingAudioFeed(feed.id) && (
                            <Button type="button" variant="outline" size="icon"
                              className={cn("h-9 w-9 rounded-lg", neutralSlateButtonClass)}
                              onClick={() => removeExistingAudioFeed(feed.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                          {feed.enabled && feedResult && (
                            <Button type="button" variant="outline" size="sm"
                              className={cn("rounded-lg", clearPreviewButtonClass)}
                              onClick={() => clearRssResult(feed.id)}>
                              Clear
                            </Button>
                          )}
                          <Switch checked={feed.enabled}
                            onCheckedChange={v => toggleExistingAudioFeed(feed.id, v)}
                            className="data-[state=checked]:bg-primary" />
                        </div>
                      </div>

                      {editingExistingSources ? (
                        <Input value={feed.url}
                          onChange={e => updateExistingAudioFeed(feed.id, "url", e.target.value)}
                          className={cn("h-10 rounded-xl",
                            feed.enabled ? "border-border/60 bg-background" : "border-slate-400/50 bg-slate-100 text-slate-600")}
                          disabled={!editingExistingSources} />
                      ) : (
                        <div className={cn("rounded-xl border px-3 py-2 text-sm break-all",
                          feed.enabled
                            ? "border-border/50 bg-background/80 text-muted-foreground"
                            : "border-slate-400/50 bg-slate-100 text-slate-600")}>
                          {feed.url}
                        </div>
                      )}
                    </div>

                    {feed.enabled ? (
                      feedResult ? (
                        <div className={cn("mt-3 rounded-2xl border p-3", existingAudioResultStyles[feedResult.status])}>
                          <p className="text-sm">{feedResult.message}</p>
                          {feedResult.items.length > 0 && (
                            <div className="mt-3 space-y-2">
                              {feedResult.items.map(item => (
                                <div key={`${feed.id}-${item.category}-${item.title}`}
                                  className="rounded-xl border border-border/40 bg-background/80 px-3 py-2 text-sm text-foreground">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {item.category && <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium text-green-800">{item.category}</span>}
                                    {item.date && <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-600">{formatDateBadge(item.date)}</span>}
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
                );
              })}
            </div>
          </div>
        </div>
      )}

      <AudioPreviewDialog
        open={Boolean(sourcePreviewItem)}
        onOpenChange={open => { if (!open) setSourcePreviewItem(null); }}
        title={sourcePreviewItem?.title ?? "Audio Preview"}
        audioUrl={sourcePreviewItem?.audioUrl}
        source={sourcePreviewItem?.source}
        duration={sourcePreviewItem?.duration}
      />
    </div>
  );
};
