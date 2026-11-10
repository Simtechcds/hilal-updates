import { useEffect, useState } from "react";
import { Globe, Radio, Wifi, Cloud } from "lucide-react";
import type { AutomationSettings } from "@/lib/automation-settings";
import type { SourceScanSummary } from "@/lib/audio-sources/index";
import { applySourceDisplayFilter } from "@/lib/source-display-filters";
import {
  readSourceFilterPrefs,
  SOURCE_FILTER_PREFS_CHANGED_EVENT,
} from "@/lib/source-filter-prefs";
import type { SourceDisplayFilterPrefs } from "@/lib/source-display-filters";
import { AutomationBar } from "./dashboard-view/AutomationBar";
import { PipelineProgress } from "./dashboard-view/PipelineProgress";
import { SourceCard } from "./dashboard-view/SourceCard";
import { ExistingSourceCard } from "./dashboard-view/ExistingSourceCard";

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
  scanResults?: SourceScanSummary[];
  lastScanLabel?: string | null;
  csvItemCount?: number;
  rssItemCount?: number;
  enabledRssFeedCount?: number;
  isScanning?: boolean;
  onTabChange: (tab: string) => void;
  showSources?: boolean;
}

// ─── Source card config ───────────────────────────────────────────────────────

const scanHost = (result: SourceScanSummary) => result.scanUrl.replace(/^https?:\/\//, "");

const SOURCE_CONFIGS = [
  {
    provider: "masjid-site",
    label: "Masjid Site",
    icon: Globe,
    iconBg: "bg-green-700/15",
    iconColor: "text-green-800",
    tone: "green",
    tab: "import",
    getUrl: scanHost,
  },
  {
    provider: "mega-drive",
    label: "Mega Drive",
    icon: Cloud,
    iconBg: "bg-blue-700/15",
    iconColor: "text-blue-800",
    tone: "blue",
    tab: "import",
    getUrl: scanHost,
  },
  {
    provider: "mixlr",
    label: "Mixlr",
    icon: Radio,
    iconBg: "bg-orange-600/15",
    iconColor: "text-orange-700",
    tone: "orange",
    tab: "import",
    getUrl: scanHost,
  },
  {
    provider: "livemasjid",
    label: "Live Masjid",
    icon: Wifi,
    iconBg: "bg-violet-600/15",
    iconColor: "text-violet-700",
    tone: "violet",
    tab: "import",
    getUrl: () => "Timestamp → CDN mp3",
  },
] as const;

// ─── Main DashboardView ───────────────────────────────────────────────────────

export const DashboardView = ({
  counts,
  automationSettings,
  scanResults = [],
  lastScanLabel,
  csvItemCount = 0,
  rssItemCount = 0,
  enabledRssFeedCount = 0,
  isScanning = false,
  onTabChange,
  showSources = true,
}: DashboardViewProps) => {
  const [filterPrefs, setFilterPrefs] = useState<SourceDisplayFilterPrefs>(readSourceFilterPrefs);

  useEffect(() => {
    const syncFilterPrefs = () => setFilterPrefs(readSourceFilterPrefs());
    window.addEventListener(SOURCE_FILTER_PREFS_CHANGED_EVENT, syncFilterPrefs);
    return () => window.removeEventListener(SOURCE_FILTER_PREFS_CHANGED_EVENT, syncFilterPrefs);
  }, []);

  const getDisplayResult = (provider: string) => {
    const result = scanResults.find((r) => r.provider === provider);
    return result ? applySourceDisplayFilter(result, filterPrefs) : undefined;
  };

  return (
    <div className="space-y-4">
      {/* Pipeline progress */}
      <PipelineProgress counts={counts} onTabChange={onTabChange} />

      {/* Sources section — only on Dashboard, not All Stages */}
      {showSources && (
        <div>
          <div className="mb-3 flex items-end justify-between gap-3 px-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-green-950/45">
              Sources
            </p>
            {isScanning && (
              <p className="text-right text-[11px] text-muted-foreground">
                Refreshing — counts update as each source finishes
              </p>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {SOURCE_CONFIGS.map((config) => (
              <SourceCard
                key={config.provider}
                config={config}
                result={getDisplayResult(config.provider)}
                filterPrefs={filterPrefs}
                lastScanLabel={lastScanLabel}
                onTabChange={onTabChange}
              />
            ))}

            {/* Sheets (CSV) */}
            <ExistingSourceCard
              icon={Globe}
              iconBg="bg-teal-600/15"
              iconColor="text-teal-700"
              tone="teal"
              label="Sheets (CSV)"
              subtitle="Published Google Sheet"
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
              tone="violet"
              label="Podcast (RSS)"
              subtitle={`${enabledRssFeedCount} enabled feed${enabledRssFeedCount === 1 ? "" : "s"}`}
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

      {/* Automation status — bottom of dashboard */}
      <AutomationBar settings={automationSettings} onOpenAutomation={() => onTabChange("automation")} />
    </div>
  );
};
