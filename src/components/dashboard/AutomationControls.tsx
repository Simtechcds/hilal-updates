import { RefreshCw, Pause, Play, FileText, Power, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER, SCAN_INTERVALS } from "@/lib/constants";
import { BUTTON_STYLES } from "@/lib/button-styles";
import type { AutomationSettings } from "@/lib/automation-settings";
import { formatScanLabel, formatCountdownMs, isAutomationActive } from "@/lib/automation-ui";

type AutomationControlsProps = {
  settings: AutomationSettings;
  onChange: (settings: AutomationSettings) => void;
  onScanNow?: () => void;
  onTogglePause?: () => void;
  onOpenLogs?: () => void;
  isScanning?: boolean;
  scanPaused?: boolean;
  nextScanAt?: number | null;
};

export const AutomationControls = ({
  settings,
  onChange,
  onScanNow,
  onTogglePause,
  onOpenLogs,
  isScanning = false,
  scanPaused = false,
  nextScanAt = null,
}: AutomationControlsProps) => {
  const [countdown, setCountdown] = useState<number | null>(null);
  const isScanDisabled = settings.scanInterval === "disabled";

  useEffect(() => {
    if (isScanDisabled || scanPaused || !nextScanAt) {
      setCountdown(null);
      return;
    }

    const tick = () => setCountdown(Math.max(0, nextScanAt - Date.now()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [isScanDisabled, nextScanAt, scanPaused]);

  const isAutoMode = isAutomationActive(settings);
  const showCountdown = !isScanDisabled && !scanPaused && countdown !== null;
  const showPaused = scanPaused && !isScanDisabled;

  return (
    <div className="glass-card">
      <div className="flex items-center gap-2 mb-4 sm:mb-5">
        <div className="p-2 rounded-xl bg-primary/10">
          <Power className="h-4 w-4 text-primary" />
        </div>
        <h2 className="text-base sm:text-lg font-semibold text-foreground">Automation Controls</h2>
        {showCountdown && (
          <div className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20">
            <Clock className="h-3.5 w-3.5 text-primary" />
            <span className="text-xs font-semibold text-primary">Next scan: {formatCountdownMs(countdown)}</span>
          </div>
        )}
        {showPaused && (
          <div className="ml-auto px-3 py-1.5 rounded-full bg-amber-100 border border-amber-300/60">
            <span className="text-xs font-semibold text-amber-800">Scans paused</span>
          </div>
        )}
        {!showCountdown && !showPaused && (
          <div
            className={cn(
              "ml-auto px-3 py-1.5 rounded-full border",
              isAutoMode
                ? "border-primary/25 bg-primary/10"
                : "border-slate-300/60 bg-slate-100",
            )}
          >
            <span
              className={cn(
                "text-xs font-semibold",
                isAutoMode ? "text-primary" : "text-slate-600",
              )}
            >
              {isAutoMode ? "Auto mode" : "Manual mode"}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className={cn("flex items-center justify-between p-3 sm:p-4 rounded-2xl bg-primary/5", GLASS_BORDER)}>
            <div className="flex-1 min-w-0 mr-3">
              <p className="text-sm font-medium text-foreground">Auto-Scan</p>
              <p className="text-xs text-muted-foreground truncate">Scan first, then move new items to Approve automatically</p>
            </div>
            <Switch
              checked={settings.autoProcess}
              onCheckedChange={(checked) => onChange({ ...settings, autoProcess: checked })}
            />
          </div>

          <div className={cn("flex items-center justify-between p-3 sm:p-4 rounded-2xl bg-secondary/50", GLASS_BORDER)}>
            <div className="flex-1 min-w-0 mr-3">
              <p className="text-sm font-medium text-foreground">Auto-Process</p>
              <p className="text-xs text-muted-foreground truncate">Publish items in Approve without manual approval</p>
            </div>
            <Switch
              checked={settings.autoApprove}
              onCheckedChange={(checked) => onChange({ ...settings, autoApprove: checked })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_auto] gap-3">
          <div className={cn("flex flex-col justify-center p-3 sm:p-4 rounded-2xl bg-secondary/30", GLASS_BORDER)}>
            <p className="text-sm font-medium text-foreground mb-2">Auto-Scan Interval</p>
            <Select
              value={settings.scanInterval}
              onValueChange={(value) => onChange({ ...settings, scanInterval: value })}
            >
              <SelectTrigger
                className={cn(
                  "h-10 rounded-full px-4 transition-colors shadow-sm",
                  isScanDisabled
                    ? "bg-slate-200/80 border border-slate-200/80 text-slate-500 hover:bg-slate-200/80 focus-visible:ring-0 shadow-none"
                    : "bg-green-50 border border-green-600/60 text-green-700 hover:bg-green-100/60 focus-visible:ring-2 focus-visible:ring-green-500/60",
                )}
              >
                <SelectValue>{formatScanLabel(settings.scanInterval)}</SelectValue>
              </SelectTrigger>
              <SelectContent
                className={cn(
                  "bg-background rounded-xl",
                  isScanDisabled ? "border-2 border-slate-300/60" : "border-2 border-green-600/60",
                )}
              >
                {SCAN_INTERVALS.map(({ value, label }) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className={cn("flex flex-col gap-2 p-3 sm:p-4 rounded-2xl bg-secondary/30", GLASS_BORDER)}>
            <Button
              className={cn("rounded-xl gap-2 h-11 sm:h-12 text-sm sm:text-base font-medium w-full", BUTTON_STYLES.polishedPrimary)}
              onClick={onScanNow}
              disabled={isScanning}
            >
              <RefreshCw className={cn("h-4 w-4", isScanning && "animate-spin")} />
              {isScanning ? "Scanning..." : "Scan Now"}
            </Button>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="rounded-xl gap-2 flex-1 h-9 text-xs sm:text-sm border-pink-500/30 bg-pink-500/10 text-pink-600 hover:bg-pink-500/20 hover:text-pink-700"
                onClick={onTogglePause}
                disabled={isScanDisabled}
              >
                {scanPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                <span className="hidden xs:inline">{scanPaused ? "Resume" : "Pause"}</span>
              </Button>
              <Button
                variant="outline"
                className="rounded-xl gap-2 flex-1 h-9 text-xs sm:text-sm border-blue-600/30 bg-blue-600/10 text-blue-700 hover:bg-blue-600/20 hover:text-blue-800"
                onClick={onOpenLogs}
              >
                <FileText className="h-3.5 w-3.5" />
                <span className="hidden xs:inline">Logs</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
