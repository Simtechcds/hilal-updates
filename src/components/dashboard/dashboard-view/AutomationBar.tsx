import { Clock3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { AutomationSettings } from "@/lib/automation-settings";
import { formatScanLabel, getAutomationModeLabel } from "@/lib/automation-ui";

interface AutomationBarProps {
  settings: AutomationSettings;
  onOpenAutomation?: () => void;
}

const CHANGE_HINT = "Click to change it in Automation. Changes need email approval.";

/** Shows the schedule the Modal worker follows. Changes go through the Automation page. */
export function AutomationBar({ settings, onOpenAutomation }: AutomationBarProps) {
  const modeLabel = getAutomationModeLabel(settings);
  const isManual = modeLabel === "Manual";

  const pills = [
    {
      label: `Mode: ${modeLabel}`,
      tooltip: isManual
        ? "The Modal worker is idle. Scan and publish by hand."
        : "The Modal worker scans on its own at the times below.",
      active: !isManual,
      activeClass: "border-green-600/40 bg-green-600/10 text-green-700",
    },
    {
      label: `Modal runs: ${formatScanLabel(settings.scanInterval)}`,
      tooltip: "When the Modal worker wakes up to scan (South African time).",
      active: settings.scanInterval !== "disabled",
      activeClass: "border-green-700/30 bg-green-700/10 text-green-800",
    },
    {
      label: `Auto-Scan: ${settings.autoProcess ? "On" : "Off"}`,
      tooltip: settings.autoProcess
        ? "Each run finds new audio and emails what it found."
        : "Runs do not look for new audio.",
      active: settings.autoProcess,
      activeClass: "border-blue-700/30 bg-blue-700/10 text-blue-800",
    },
    {
      label: `Auto-Process: ${settings.autoApprove ? "On" : "Off"}`,
      tooltip: settings.autoApprove
        ? "Each run also publishes new audio to Captivate."
        : "Nothing is published until someone approves it.",
      active: settings.autoApprove,
      activeClass: "border-violet-600/30 bg-violet-600/10 text-violet-700",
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
                  onClick={onOpenAutomation}
                  disabled={!onOpenAutomation}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    p.active ? p.activeClass : "border-border/60 bg-white/75 text-muted-foreground",
                    onOpenAutomation ? "hover:bg-accent/50 cursor-pointer" : "cursor-default",
                  )}
                >
                  {p.label}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="max-w-[220px] text-center text-xs">
                {p.tooltip}
                {onOpenAutomation && <span className="mt-1 block opacity-80">{CHANGE_HINT}</span>}
              </TooltipContent>
            </Tooltip>
          ))}
        </TooltipProvider>
      </div>
    </div>
  );
}
