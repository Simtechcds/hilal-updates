import { Clock3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { AutomationSettings } from "@/lib/automation-settings";
import { getAutomationModeLabel } from "@/lib/automation-ui";

interface AutomationBarProps {
  settings: AutomationSettings;
  onChange?: (settings: AutomationSettings) => void;
}

export function AutomationBar({ settings, onChange }: AutomationBarProps) {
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
