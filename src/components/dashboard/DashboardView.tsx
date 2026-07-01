import { useEffect, useState } from "react";
import { Globe, Cloud, Radio, Wifi, ArrowRight, AlertCircle, Clock3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { AutomationSettings } from "@/lib/automation-settings";
import type { SourceScanSummary } from "@/lib/audio-sources/index";
import { getAutomationModeLabel } from "@/lib/automation-ui";
import {
  applySourceDisplayFilter,
  countFilteredItemStates,
  getSourceDisplayContext,
} from "@/lib/source-display-filters";
import {
  readSourceFilterPrefs,
  SOURCE_FILTER_PREFS_CHANGED_EVENT,
} from "@/lib/source-filter-prefs";

// ─── Types ────────────────────────────────────────────────────────────────────

interface DashboardViewProps {
  counts: {
    pending: number;
    review: number;
    published: number;
    dropbox: number;
    errors: number;
  };
  automationSettings: AutomationSettings;
  onAutomationChange?: (settings: AutomationSettings) => void;
  scanResults?: SourceScanSummary[];
  lastScanLabel?: string | null;
  csvItemCount?: number;
  rssItemCount?: number;
  enabledRssFeedCount?: number;
  isScanning?: boolean;
  onTabChange: (tab: string) => void;
  showSources?: boolean;
}

// ─── Pipeline stage config ────────────────────────────────────────────────────

const PIPELINE_STAGES = [
  { key: "pending",    label: "Tagging", dot: "bg-amber-500",  text: "text-amber-600",  tab: "pending" },
  { key: "review",     label: "Approve",        dot: "bg-pink-500",   text: "text-pink-600",   tab: "review" },
  { key: "published",  label: "Published",      dot: "bg-green-600",  text: "text-green-700",  tab: "published" },
  { key: "dropbox",    label: "Dropbox",        dot: "bg-blue-600",   text: "text-blue-700",   tab: "published" },
  { key: "errors",     label: "Errors",         dot: "bg-red-500",    text: "text-red-600",    tab: "published" },
] as const;

// ─── Source card config ───────────────────────────────────────────────────────

const SOURCE_CONFIGS = [
  {
    provider: "masjid-site",
    label: "Masjid Site",
    icon: Globe,
    iconBg: "bg-green-700/15",
    iconColor: "text-green-800",
    tab: "sources-new",
    getUrl: (r: SourceScanSummary) => r.scanUrl.replace(/^https?:\/\//, ""),
  },
  {
    provider: "mega-drive",
    label: "Mega Drive",
    icon: Cloud,
    iconBg: "bg-blue-700/15",
    iconColor: "text-blue-800",
    tab: "sources-new",
    getUrl: (r: SourceScanSummary) => r.scanUrl.replace(/^https?:\/\//, "").slice(0, 22) + "...",
  },
  {
    provider: "mixlr",
    label: "Mixlr",
    icon: Radio,
    iconBg: "bg-orange-600/15",
    iconColor: "text-orange-700",
    tab: "sources-new",
    getUrl: (r: SourceScanSummary) => r.scanUrl.replace(/^https?:\/\//, ""),
  },
  {
    provider: "livemasjid",
    label: "Live Masjid",
    icon: Wifi,
    iconBg: "bg-violet-600/15",
    iconColor: "text-violet-700",
    tab: "sources-new",
    getUrl: () => "Timestamp → CDN mp3",
  },
] as const;

// ─── Automation status bar ────────────────────────────────────────────────────

function AutomationBar({
  settings,
  onChange,
}: {
  settings: AutomationSettings;
  onChange?: (settings: AutomationSettings) => void;
}) {
  const modeLabel = getAutomationModeLabel(settings);
  const isManual = modeLabel === "Manual";

  const pills = [
    {
      label: `Mode: ${modeLabel}`,
      tooltip: "Overall automation mode — determined by your scan/process/approve settings",
      active: !isManual,
      activeClass: "border-green-600/40 bg-green-600/10 text-green-700",
      inactiveClass: "border-border/60 bg-background/70 text-muted-foreground",
      onClick: undefined,
    },
    {
      label: `Scan: ${settings.scanInterval === "disabled" ? "Manual" : `Every ${settings.scanInterval}m`}`,
      tooltip: settings.scanInterval === "disabled"
        ? "Auto-scan is off — click to enable (every 60 min)"
        : `Auto-scan every ${settings.scanInterval} min — click to disable`,
      active: settings.scanInterval !== "disabled",
      activeClass: "border-green-700/30 bg-green-700/10 text-green-800",
      inactiveClass: "border-slate-400/60 bg-background/80 text-muted-foreground hover:bg-accent/50 cursor-pointer",
      onClick: () =>
        onChange?.({
          ...settings,
          scanInterval: settings.scanInterval === "disabled" ? "60" : "disabled",
        }),
    },
    {
      label: `Auto-process: ${settings.autoProcess ? "On" : "Off"}`,
      tooltip: settings.autoProcess
        ? "Auto-process is on — after each scan, new items move to Approve automatically. Click to disable."
        : "Auto-process is off — click to automatically move new scan items to Approve (no publish)",
      active: settings.autoProcess,
      activeClass: "border-blue-700/30 bg-blue-700/10 text-blue-800",
      inactiveClass: "border-slate-400/60 bg-background/80 text-muted-foreground hover:bg-accent/50 cursor-pointer",
      onClick: () => onChange?.({ ...settings, autoProcess: !settings.autoProcess }),
    },
    {
      label: `Auto-approve: ${settings.autoApprove ? "On" : "Off"}`,
      tooltip: settings.autoApprove
        ? "Auto-approve is on — items in Approve are published automatically. Click to disable."
        : "Auto-approve is off — click to publish automatically after scan+process (requires Auto-Process on)",
      active: settings.autoApprove,
      activeClass: "border-violet-600/30 bg-violet-600/10 text-violet-700",
      inactiveClass: "border-slate-400/60 bg-background/80 text-muted-foreground hover:bg-accent/50 cursor-pointer",
      onClick: () => onChange?.({ ...settings, autoApprove: !settings.autoApprove }),
    },
  ];

  return (
    <div className={cn("glass-card", GLASS_BORDER)}>
      <div className="flex items-center gap-2.5 mb-3">
        <Clock3 className="h-4 w-4 text-muted-foreground" />
        <span className="text-sm font-semibold text-foreground">
          {isManual ? "Manual mode active" : "Automation active"}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        <TooltipProvider delayDuration={300}>
          {pills.map((p) => (
            <Tooltip key={p.label}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={p.onClick}
                  disabled={!p.onClick}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    p.active ? p.activeClass : p.inactiveClass,
                    !p.onClick && "cursor-default",
                  )}
                >
                  {p.label}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-[220px] text-center text-xs">
                {p.tooltip}
              </TooltipContent>
            </Tooltip>
          ))}
        </TooltipProvider>
      </div>
    </div>
  );
}

// ─── Pipeline progress ────────────────────────────────────────────────────────

function PipelineProgress({
  counts,
  onTabChange,
}: {
  counts: DashboardViewProps["counts"];
  onTabChange: (tab: string) => void;
}) {
  const total = counts.pending + counts.review + counts.published;
  const hasItems = total > 0;

  return (
    <div className={cn("glass-card", GLASS_BORDER)}>
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-3">
        Pipeline Progress
      </p>

      {/* Stage tiles — 3-col on mobile, 6-col on sm+ */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
        <TooltipProvider delayDuration={300}>
          {PIPELINE_STAGES.map((stage, i) => {
            const count = counts[stage.key as keyof typeof counts];
            const isLast = i === PIPELINE_STAGES.length - 1;
            return (
              <div key={stage.key} className="flex items-center gap-1.5">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => onTabChange(stage.tab)}
                      className={cn(
                        "flex-1 flex flex-col items-center gap-1.5 rounded-2xl border-2 border-green-900/25 bg-background/80 px-2 py-3 shadow-sm transition-all hover:border-green-900/40 hover:bg-accent/40 hover:shadow-md",
                        count === 0 && "opacity-40",
                      )}
                    >
                      <span className={cn("w-2.5 h-2.5 rounded-full", stage.dot)} />
                      <span className="text-[10px] font-medium text-muted-foreground leading-tight">{stage.label}</span>
                      <span className={cn("text-2xl font-bold tabular-nums leading-none", stage.text)}>{count}</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs">
                    {count > 0
                      ? `${count} item${count === 1 ? "" : "s"} — click to view ${stage.label}`
                      : `No items in ${stage.label} — click to view`}
                  </TooltipContent>
                </Tooltip>
                {!isLast && (
                  <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground/30 hidden sm:block" />
                )}
              </div>
            );
          })}
        </TooltipProvider>
      </div>

      {/* Progress bar */}
      {hasItems && (
        <div className="h-1.5 rounded-full bg-border/40 overflow-hidden mb-2">
          {(() => {
            const segments = [
              { count: counts.pending, color: "bg-amber-500" },
              { count: counts.review, color: "bg-pink-500" },
              { count: counts.published, color: "bg-green-600" },
            ];
            return segments.map((s) => (
              <div
                key={s.color}
                className={cn("h-full float-left transition-all", s.color)}
                style={{ width: `${(s.count / total) * 100}%` }}
              />
            ));
          })()}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Overall progress</span>
        <span>{hasItems ? `${counts.published} of ${total} published` : "No items in pipeline"}</span>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mt-3 pt-3 border-t border-border/30">
        {PIPELINE_STAGES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className={cn("w-2 h-2 rounded-full", s.dot)} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

// ─── Source card ──────────────────────────────────────────────────────────────

function SourceCard({
  config,
  result,
  context,
  lastScanLabel,
  onTabChange,
}: {
  config: (typeof SOURCE_CONFIGS)[number];
  result?: SourceScanSummary;
  context: string;
  lastScanLabel?: string | null;
  onTabChange: (tab: string) => void;
}) {
  const Icon = config.icon;
  const { total, existingCount, newCount } = countFilteredItemStates(result);
  const isLive = result?.transport === "live";
  const isReady = result?.status === "success";
  const isError = result?.status === "error";
  const isSnapshot = result?.transport === "snapshot";

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => onTabChange(config.tab)}
            className={cn(
              "glass-card text-left w-full transition-all hover:-translate-y-0.5 hover:shadow-lg",
              GLASS_BORDER,
            )}
          >
      {/* Header row */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2.5">
          <div className={cn("rounded-xl p-2", config.iconBg)}>
            <Icon className={cn("h-4 w-4", config.iconColor)} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">{config.label}</p>
            <p className="text-[11px] text-muted-foreground truncate max-w-[140px]">
              {result ? config.getUrl(result) : "—"}
            </p>
          </div>
        </div>
        <span className="text-2xl font-bold text-foreground tabular-nums shrink-0">{total}</span>
      </div>

      {/* Status badges */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2 py-0.5 text-[10px] font-semibold text-green-800">
          Active
        </span>
        {isLive && (
          <span className="rounded-full border border-blue-700/30 bg-blue-700/10 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
            LIVE
          </span>
        )}
        {isSnapshot && (
          <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold text-violet-700">
            Snapshot
          </span>
        )}
        {isReady && (
          <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2 py-0.5 text-[10px] font-semibold text-green-800">
            Scan ready
          </span>
        )}
        {isError && (
          <span className="rounded-full border border-red-600/30 bg-red-600/10 px-2 py-0.5 text-[10px] font-semibold text-red-700 flex items-center gap-1">
            <AlertCircle className="h-2.5 w-2.5" />
            Scan error
          </span>
        )}
        {!isReady && !isError && !result && (
          <span className="rounded-full border border-slate-300/60 bg-slate-100/70 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
            Not scanned
          </span>
        )}
        {result?.status === "empty" && (
          <span className="rounded-full border border-amber-600/30 bg-amber-600/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
            No new audio
          </span>
        )}
      </div>

      {/* NEW / EXISTING / TOTAL counts */}
      <div className="grid grid-cols-3 gap-2 mb-2">
        <div>
          <p className="text-base font-bold text-blue-600 tabular-nums">{newCount}</p>
          <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">New</p>
        </div>
        <div>
          <p className="text-base font-bold text-orange-500 tabular-nums">{existingCount}</p>
          <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Existing</p>
        </div>
        <div>
          <p className="text-base font-bold text-foreground tabular-nums">{total}</p>
          <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Total</p>
        </div>
      </div>

      {/* Footer */}
      <p className="text-[10px] text-muted-foreground truncate">
        {lastScanLabel ? `${lastScanLabel} · ` : ""}{context}
      </p>
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          Click to view {config.label} sources
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ─── Existing source cards (CSV + RSS) ───────────────────────────────────────

function ExistingSourceCard({
  icon: Icon,
  iconBg,
  iconColor,
  label,
  subtitle,
  typeBadge,
  typeBadgeClass,
  newCount,
  existingCount,
  total,
  context,
  lastScanLabel,
  onTabChange,
}: {
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  label: string;
  subtitle: string;
  typeBadge: string;
  typeBadgeClass: string;
  newCount: number;
  existingCount: number;
  total: number;
  context: string;
  lastScanLabel?: string | null;
  onTabChange: (tab: string) => void;
}) {
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={() => onTabChange("sources-existing")}
            className={cn("glass-card text-left w-full transition-all hover:-translate-y-0.5 hover:shadow-lg", GLASS_BORDER)}
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2.5">
                <div className={cn("rounded-xl p-2", iconBg)}>
                  <Icon className={cn("h-4 w-4", iconColor)} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{label}</p>
                  <p className="text-[11px] text-muted-foreground truncate max-w-[140px]">{subtitle}</p>
                </div>
              </div>
              <span className="text-2xl font-bold text-foreground tabular-nums shrink-0">{total}</span>
            </div>

            <div className="flex flex-wrap gap-1.5 mb-3">
              <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2 py-0.5 text-[10px] font-semibold text-green-800">Active</span>
              <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", typeBadgeClass)}>{typeBadge}</span>
              <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2 py-0.5 text-[10px] font-semibold text-green-800">Scan ready</span>
            </div>

            <div className="grid grid-cols-3 gap-2 mb-2">
              <div>
                <p className="text-base font-bold text-blue-600 tabular-nums">{newCount}</p>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">New</p>
              </div>
              <div>
                <p className="text-base font-bold text-orange-500 tabular-nums">{existingCount}</p>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Existing</p>
              </div>
              <div>
                <p className="text-base font-bold text-foreground tabular-nums">{total}</p>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">Total</p>
              </div>
            </div>

            <p className="text-[10px] text-muted-foreground truncate">
              {lastScanLabel ? `${lastScanLabel} · ` : ""}{context}
            </p>
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          Click to view {label} existing sources
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// ─── Main DashboardView ───────────────────────────────────────────────────────

export const DashboardView = ({
  counts,
  automationSettings,
  onAutomationChange,
  scanResults = [],
  lastScanLabel,
  csvItemCount = 0,
  rssItemCount = 0,
  enabledRssFeedCount = 0,
  isScanning = false,
  onTabChange,
  showSources = true,
}: DashboardViewProps) => {
  const [filterPrefs, setFilterPrefs] = useState(readSourceFilterPrefs);

  useEffect(() => {
    const syncFilterPrefs = () => setFilterPrefs(readSourceFilterPrefs());
    window.addEventListener(SOURCE_FILTER_PREFS_CHANGED_EVENT, syncFilterPrefs);
    return () => window.removeEventListener(SOURCE_FILTER_PREFS_CHANGED_EVENT, syncFilterPrefs);
  }, []);

  const getResult = (provider: string) =>
    scanResults.find((r) => r.provider === provider);

  const getDisplayResult = (provider: string) => {
    const result = getResult(provider);
    return result ? applySourceDisplayFilter(result, filterPrefs) : undefined;
  };

  return (
    <div className="space-y-4">
      {/* Automation status bar */}
      <AutomationBar settings={automationSettings} onChange={onAutomationChange} />

      {/* Pipeline progress */}
      <PipelineProgress counts={counts} onTabChange={onTabChange} />

      {/* Sources section — only on Dashboard, not All Stages */}
      {showSources && (
      <div>
        <div className="flex items-center justify-between gap-2 mb-3 px-1">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Sources
          </p>
          {isScanning && (
            <p className="text-[10px] text-muted-foreground">
              Refreshing — counts update as each source finishes
            </p>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SOURCE_CONFIGS.map((config) => {
            const displayResult = getDisplayResult(config.provider);
            const context = displayResult
              ? getSourceDisplayContext(config.provider, filterPrefs, displayResult)
              : "Run a scan to load data";

            return (
            <SourceCard
              key={config.provider}
              config={config}
              result={displayResult}
              context={context}
              lastScanLabel={lastScanLabel}
              onTabChange={onTabChange}
            />
            );
          })}

          {/* Sheets (CSV) */}
          <ExistingSourceCard
            icon={Globe}
            iconBg="bg-teal-600/15"
            iconColor="text-teal-700"
            label="Sheets (CSV)"
            subtitle="docs.google.com/spreadsheets..."
            typeBadge="CSV"
            typeBadgeClass="border-teal-600/30 bg-teal-600/10 text-teal-700"
            newCount={0}
            existingCount={csvItemCount}
            total={csvItemCount}
            context="Published sheet"
            lastScanLabel={lastScanLabel}
            onTabChange={onTabChange}
          />

          {/* Podcast (RSS) */}
          <ExistingSourceCard
            icon={Radio}
            iconBg="bg-violet-600/15"
            iconColor="text-violet-700"
            label="Podcast (RSS)"
            subtitle={`${enabledRssFeedCount} enabled feed${enabledRssFeedCount === 1 ? "" : "s"} · Lookback 15`}
            typeBadge="RSS"
            typeBadgeClass="border-violet-600/30 bg-violet-600/10 text-violet-700"
            newCount={0}
            existingCount={rssItemCount}
            total={rssItemCount}
            context={`${enabledRssFeedCount} feeds`}
            lastScanLabel={lastScanLabel}
            onTabChange={onTabChange}
          />
        </div>
      </div>
      )}
    </div>
  );
};
