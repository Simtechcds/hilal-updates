import { useCallback, useEffect, useMemo, useState } from "react";
import { Globe, Cloud, Radio, Wifi, CheckCircle, ExternalLink, Loader2, RefreshCw, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/sonner";
import { DASHBOARD_SOURCES, scanConfiguredAudioSources } from "@/lib/audio-sources";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import type { Source } from "@/types/dashboard";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources";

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
  live: "border-info/30 bg-info/10 text-info",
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

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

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
  }>;
};

const EXISTING_AUDIO_CSV_DEFAULT_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQR9ZV9N6lvadIblIT0i0-PE_p5NxEzggBmzmkEEpgjnHkh-9NfX2obhZ9hUMlATxybubAqzIPtoiTk/pub?gid=704889911&single=true&output=csv";
const LOOKBACK_OPTIONS = Array.from({ length: 15 }, (_, index) => String(index + 1));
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
    const yearIndex = findCsvColumnIndex(headerCells, ["year"]);
    const urlIndex = findCsvColumnIndex(headerCells, ["url", "link"]);

    return lines.slice(1).map((line) => {
      const cells = parseCsvLine(line);
      const category = (categoryIndex >= 0 ? cells[categoryIndex] : cells[0]) || "Unknown";
      const topic = topicIndex >= 0 ? cells[topicIndex] : undefined;
      const year = yearIndex >= 0 ? cells[yearIndex] : undefined;
      const fallbackTitle = cells.find((cell, index) => index !== categoryIndex && index !== topicIndex && index !== yearIndex && index !== urlIndex && cell)?.trim();
      const title = fallbackTitle || topic || line;

      return {
        category,
        topic: topic || undefined,
        year: year || undefined,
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

  return Array.from(xmlDocument.querySelectorAll("item > title"))
    .map(node => ({
      title: node.textContent?.trim() ?? "",
    }))
    .filter(item => Boolean(item.title))
    .slice(0, lookback);
};

export const SourceMonitor = () => {
  const [scanResults, setScanResults] = useState<SourceScanSummary[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [lastScanLabel, setLastScanLabel] = useState<string | null>(null);
  const [activeSourceTab, setActiveSourceTab] = useState("new");
  const [editingExistingSources, setEditingExistingSources] = useState(false);
  const [isExistingAudioScanning, setIsExistingAudioScanning] = useState(false);
  const [existingAudioResults, setExistingAudioResults] = useState<ExistingAudioScanResult[]>([]);
  const [existingAudioScanNotice, setExistingAudioScanNotice] = useState<string | null>(null);
  const [existingAudioLastScanLabel, setExistingAudioLastScanLabel] = useState<string | null>(null);
  const [existingAudioCsvEnabled, setExistingAudioCsvEnabled] = useState(true);
  const [existingAudioCsvUrl, setExistingAudioCsvUrl] = useState(EXISTING_AUDIO_CSV_DEFAULT_URL);
  const [existingAudioLookback, setExistingAudioLookback] = useState("10");
  const [existingAudioFeeds, setExistingAudioFeeds] = useState(DEFAULT_RSS_FEEDS);
  const sourceGroups = useMemo(
    () => ({
      edited: DASHBOARD_SOURCES.filter(source => source.type === "edited"),
      live: DASHBOARD_SOURCES.filter(source => source.type === "live"),
    }),
    [],
  );
  const scanResultsByProvider = useMemo(
    () => new Map(scanResults.map(result => [result.provider, result])),
    [scanResults],
  );
  const totalScanItems = useMemo(
    () => scanResults.reduce((total, result) => total + result.items.length, 0),
    [scanResults],
  );

  const withSourceItemStates = useCallback(
    (results: SourceScanSummary[]): SourceScanSummary[] =>
      results.map((result) => ({
        ...result,
        items: result.items.map((item) => ({
          ...item,
          state: "new",
        })),
      })),
    [],
  );

  const runScan = useCallback(async () => {
    try {
      setIsScanning(true);
      setScanError(null);
      setScanNotice("Scanning Masjid Site, Mixlr, and Live Masjid...");
      const [results] = await Promise.all([scanConfiguredAudioSources(5), wait(900)]);
      const resultsWithStates = withSourceItemStates(results);

      setScanResults(resultsWithStates);
      const completedAt = new Date();
      const formattedCompletedAt = formatScanTimestamp(completedAt.toISOString());
      const loadedItems = resultsWithStates.reduce((total, result) => total + result.items.length, 0);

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
  }, [withSourceItemStates]);

  useEffect(() => {
    void runScan();
  }, [runScan]);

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

  const scanExistingAudios = async () => {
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
      toast.success("Existing audio sources checked", {
        description: `${results.length} source${results.length === 1 ? "" : "s"} processed.`,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to scan existing audio sources.";
      setExistingAudioScanNotice("Existing audio scan failed. Please try again.");

      toast.error("Existing audio scan failed", {
        description: message,
      });
    } finally {
      setIsExistingAudioScanning(false);
    }
  };

  const existingAudioResultsById = useMemo(
    () => new Map(existingAudioResults.map(result => [result.id, result])),
    [existingAudioResults],
  );
  const csvExistingAudioResult = existingAudioResultsById.get("csv-source");
  const clearCsvExistingAudioResult = () => {
    setExistingAudioResults(current => current.filter(result => result.id !== "csv-source"));
    toast.success("CSV preview cleared");
  };
  const clearRssExistingAudioResult = (feedId: string) => {
    setExistingAudioResults(current => current.filter(result => result.id !== feedId));
    toast.success("RSS preview cleared");
  };
  const clearRssExistingAudioResults = () => {
    setExistingAudioResults(current => current.filter(result => result.type !== "rss"));
    toast.success("RSS previews cleared");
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
            className="w-full rounded-full border border-primary/35 bg-primary/10 px-3 py-2 text-center text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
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
            onClick={() => scrollToSourceResults(source.provider)}
            className="w-full rounded-full border border-primary/35 bg-primary/10 px-3 py-2 text-center text-xs font-semibold text-primary transition-colors hover:bg-primary/15"
          >
            {getSourceActionLabel(newFileCount)}
          </button>
        </div>
      );
    }

    return null;
  };

  const SourceCard = ({ source }: { source: Source }) => {
    const Icon = iconMap[source.icon];
    const isLive = source.type === "live";
    const isMegaDrive = source.provider === "mega-drive";
    const isLinkableSource = isMegaDrive && Boolean(source.scanUrl);
    const scanResult = source.provider ? scanResultsByProvider.get(source.provider) : undefined;
    const newFileCount = scanResult?.items.length ?? source.newFiles ?? 0;
    
    return (
      <div
        className={cn(
          "flex flex-col p-4 rounded-2xl bg-secondary/30 hover:bg-secondary/50 transition-colors",
          GLASS_BORDER,
          isLinkableSource && "cursor-pointer hover:border-primary/40",
        )}
        onClick={() => isLinkableSource && openSourceLink(source.scanUrl)}
        onKeyDown={(event) => {
          if (!isLinkableSource) {
            return;
          }

          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openSourceLink(source.scanUrl);
          }
        }}
        role={isLinkableSource ? "button" : undefined}
        tabIndex={isLinkableSource ? 0 : undefined}
      >
        {/* Header with icon and name */}
        <div className="flex items-center gap-3 mb-3">
          <div className={cn(
            "p-2.5 rounded-full",
            isLive ? "bg-info/15" : "bg-primary/15"
          )}>
            <Icon className={cn(
              "h-4 w-4",
              isLive ? "text-info" : "text-primary"
            )} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">{source.name}</p>
            <p className="text-[11px] text-muted-foreground truncate">{formatSourceDetail(source)}</p>
          </div>
        </div>
        
        {/* Status row */}
        <div className="flex items-center justify-between text-xs mb-2">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <CheckCircle className="h-3.5 w-3.5 text-green-800" />
            <span>Active</span>
          </div>
          {isLive ? (
            <div className="flex items-center gap-1.5 text-info">
              <span className="h-2 w-2 rounded-full bg-info animate-pulse" />
              <span className="font-medium">Monitoring</span>
            </div>
          ) : source.lastSync && (
            <span className="text-muted-foreground">{source.lastSync}</span>
          )}
        </div>

        {scanResult && (
          <div className="mt-auto pt-2 space-y-2">
            <div className="flex flex-wrap items-start gap-2">
              <span className={cn("inline-flex w-fit items-center justify-center rounded-full border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap leading-none", scanStatusStyles[scanResult.status])}>
                {scanStatusLabels[scanResult.status]}
              </span>
              <span className={cn("inline-flex w-fit items-center justify-center rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide whitespace-nowrap leading-none", transportStyles[scanResult.transport])}>
                {scanResult.transport}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-relaxed">{scanResult.message}</p>
            <p className="text-[11px] text-muted-foreground">
              {scanResult.items.length} result{scanResult.items.length === 1 ? "" : "s"} • {formatScanTimestamp(scanResult.scannedAt)}
            </p>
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

      <TabsContent value="new" className="space-y-6">
        <div className="glass-card">
          <div className="flex flex-col gap-3 mb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-foreground">Audio Sources</h2>
              <p className="text-sm text-muted-foreground">
                Manage new source audio and compare the latest scan output from Masjid Site, Mixlr, and Live Masjid.
                {lastScanLabel ? ` Last scan: ${lastScanLabel}.` : ""}
              </p>
            </div>
            <Button
              onClick={() => void runScan()}
              disabled={isScanning}
              className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground gap-2"
            >
              {isScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {isScanning ? "Scanning..." : "Scan Sources"}
            </Button>
          </div>

          {(isScanning || scanNotice) && (
            <div
              className={cn(
                "mb-5 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm",
                isScanning ? statusBannerStyles.active : statusBannerStyles.complete,
              )}
            >
              {isScanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />}
              <span>{isScanning ? scanNotice ?? "Scanning audio sources..." : scanNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {sourceGroups.edited.map((source) => (
              <SourceCard key={source.name} source={source} />
            ))}
            {sourceGroups.live.map((source) => (
              <SourceCard key={source.name} source={source} />
            ))}
          </div>

          <div className="space-y-3">
            {scanError && (
              <div className={cn("rounded-2xl border px-4 py-3 text-sm", scanStatusStyles.error)}>
                {scanError}
              </div>
            )}

            {scanResults.map((result) => (
              <div
                key={result.provider}
                id={`source-results-${result.provider}`}
                className={cn("rounded-2xl bg-secondary/20 p-4", GLASS_BORDER)}
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium text-foreground">{result.sourceName}</h3>
                      <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", scanStatusStyles[result.status])}>
                        {result.status}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">{result.message}</p>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {formatScanTimestamp(result.scannedAt)} • {result.transport}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full bg-background/70 px-3 py-1">{result.scanUrl.replace(/^https?:\/\//, "")}</span>
                  <span className="rounded-full bg-background/70 px-3 py-1">{result.items.length} item{result.items.length === 1 ? "" : "s"}</span>
                </div>

                {result.items.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    {result.items.map((item) => (
                      <div key={item.id} className="rounded-xl bg-background/70 px-3 py-3">
                        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                              {item.state && (
                                <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", sourceItemStateStyles[item.state])}>
                                  {sourceItemStateLabels[item.state]}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                              {item.recordedAt && <span>{item.recordedAt}</span>}
                              {item.duration && <span>{item.duration}</span>}
                              {item.size && <span>{item.size}</span>}
                            </div>
                          </div>
                          {item.audioUrl && (
                            <a
                              href={item.audioUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
                            >
                              Open audio
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl bg-background/70 px-3 py-3 text-sm text-muted-foreground">
                    {totalScanItems === 0
                      ? "No audio URLs are currently available from the latest source scans."
                      : "No audio URLs are currently available from this source scan."}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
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
                  className="rounded-xl gap-2"
                  onClick={() => setEditingExistingSources(current => !current)}
                >
                  <Pencil className="h-4 w-4" />
                  {editingExistingSources ? "Done Editing" : "Edit URLs"}
                </Button>
                <Button
                  variant="outline"
                  className="rounded-xl gap-2"
                  onClick={addExistingAudioFeed}
                >
                  <Plus className="h-4 w-4" />
                  Add RSS Feed
                </Button>
                <Button
                  onClick={() => void scanExistingAudios()}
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

            <div className={cn("mt-4 rounded-2xl p-4 transition-all", existingAudioCsvEnabled ? "bg-background/70" : "border border-border/60 bg-slate-100/60")}>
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
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-lg"
                    onClick={clearCsvExistingAudioResult}
                    disabled={!csvExistingAudioResult}
                  >
                    Clear
                  </Button>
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
                              key={`csv-${item.category ?? "item"}-${item.topic ?? "topic"}-${item.year ?? "year"}-${item.title}`}
                              className="rounded-xl border border-border/40 bg-background/80 px-3 py-2 text-sm text-foreground"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                {item.category && (
                                  <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium text-green-800">
                                    {item.category}
                                  </span>
                                )}
                                {item.topic && (
                                  <span className="rounded-full border border-blue-600/30 bg-blue-600/10 px-2.5 py-1 text-[11px] font-medium text-blue-700">
                                    {item.topic}
                                  </span>
                                )}
                                {item.year && (
                                  <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-600">
                                    {item.year}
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
                      Scan Existing to preview the latest CSV category rows.
                    </div>
                  )}
                </>
              ) : (
                <div className="mt-3 rounded-2xl border border-slate-400/40 bg-slate-100/80 px-3 py-3 text-sm text-slate-600">
                  CSV preview is frozen while this source is off.
                </div>
              )}
            </div>

            <div className="mt-4 rounded-2xl bg-background/70 p-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">RSS Feeds Podcasts</p>
                  <p className="text-xs text-muted-foreground">Turn feed categories on or off for existing-audio checks.</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="w-full lg:w-44">
                    <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">RSS Lookback</p>
                    <Select value={existingAudioLookback} onValueChange={setExistingAudioLookback}>
                      <SelectTrigger className="h-10 rounded-xl bg-background/80">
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
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 flex-1">
                          {editingExistingSources ? (
                            <Input
                              value={feed.category}
                              onChange={(event) => updateExistingAudioFeed(feed.id, "category", event.target.value)}
                              className={cn(
                                "h-10 rounded-xl",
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
                        <div className="flex items-center gap-2 self-start lg:self-auto">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="rounded-lg"
                            onClick={() => clearRssExistingAudioResult(feed.id)}
                            disabled={!existingAudioResultsById.get(feed.id)}
                          >
                            Clear
                          </Button>
                          <Switch
                            checked={feed.enabled}
                            onCheckedChange={(enabled) => toggleExistingAudioFeed(feed.id, enabled)}
                            className="data-[state=checked]:bg-primary"
                          />
                        </div>
                      </div>

                      {feed.enabled && (
                        editingExistingSources ? (
                          <Input
                            value={feed.url}
                            onChange={(event) => updateExistingAudioFeed(feed.id, "url", event.target.value)}
                            className="h-10 rounded-xl border-border/60 bg-background"
                            disabled={!editingExistingSources}
                          />
                        ) : (
                          <div className="rounded-xl border border-border/50 bg-background/80 px-3 py-2 text-sm text-muted-foreground break-all">
                            {feed.url}
                          </div>
                        )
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
          </div>
        </div>
      </TabsContent>
    </Tabs>
  );
};
