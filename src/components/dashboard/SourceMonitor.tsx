import { useEffect, useMemo, useState } from "react";
import { Globe, Cloud, Radio, Wifi, CheckCircle, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { DASHBOARD_SOURCES, scanConfiguredAudioSources } from "@/lib/audio-sources";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import type { Source } from "@/types/dashboard";
import type { SourceScanSummary } from "@/lib/audio-sources";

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
  success: "border-success/30 bg-success/10 text-success",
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
  complete: "border-success/30 bg-success/10 text-success",
} as const;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const SourceMonitor = () => {
  const [scanResults, setScanResults] = useState<SourceScanSummary[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [lastScanLabel, setLastScanLabel] = useState<string | null>(null);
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

  const runScan = async () => {
    try {
      setIsScanning(true);
      setScanError(null);
      setScanNotice("Scanning Masjid Site, Mixlr, and Live Masjid...");
      const [results] = await Promise.all([scanConfiguredAudioSources(5), wait(900)]);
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
  };

  useEffect(() => {
    void runScan();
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
            <CheckCircle className="h-3.5 w-3.5 text-success" />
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
            <div className="flex items-center justify-between gap-2">
              <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-medium", scanStatusStyles[scanResult.status])}>
                {scanStatusLabels[scanResult.status]}
              </span>
              <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide", transportStyles[scanResult.transport])}>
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
    <div className="glass-card">
      <div className="flex flex-col gap-3 mb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-foreground">Audio Sources</h2>
          <p className="text-sm text-muted-foreground">
            Masjid Site, Mixlr, and Live Masjid now show parsed scan output directly in the dashboard.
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

      <div className="mt-6 space-y-3">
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
                        <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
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
  );
};
