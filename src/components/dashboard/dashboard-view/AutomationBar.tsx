import { Clock3 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { AutomationSettings } from "@/lib/automation-settings";
import { formatScanLabel, getAutomationModeLabel } from "@/lib/automation-ui";
import { DashboardPanel } from "./DashboardPanel";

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
      activeClass: "bg-green-600/15 text-green-800 ring-green-700/25",
    },
    {
      label: `Modal runs: ${formatScanLabel(settings.scanInterval)}`,
      tooltip: "When the Modal worker wakes up to scan (South African time).",
      active: settings.scanInterval !== "disabled",
      activeClass: "bg-green-700/15 text-green-900 ring-green-800/20",
    },
    {
      label: `Auto-Scan: ${settings.autoProcess ? "On" : "Off"}`,
      tooltip: settings.autoProcess
        ? "Each run finds new audio and emails what it found."
        : "Runs do not look for new audio.",
      active: settings.autoProcess,
      activeClass: "bg-sky-600/15 text-sky-900 ring-sky-800/20",
    },
    {
      label: `Auto-Process: ${settings.autoApprove ? "On" : "Off"}`,
      tooltip: settings.autoApprove
        ? "Each run also publishes new audio to Captivate."
        : "Nothing is published until someone approves it.",
      active: settings.autoApprove,
      activeClass: "bg-violet-600/15 text-violet-900 ring-violet-800/20",
    },
  ];

  return (
    <DashboardPanel
      barClass={isManual ? "bg-stone-400" : "bg-emerald-600"}
      washClass={isManual ? "from-stone-300/80" : "from-emerald-300/70"}
    >

      <div className="relative flex items-center gap-2.5 pl-1.5">
        <div className={cn(
          "flex h-9 w-9 items-center justify-center rounded-xl ring-1 ring-inset shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]",
          isManual ? "bg-stone-200/90 text-stone-700 ring-stone-900/10" : "bg-emerald-600/15 text-emerald-800 ring-emerald-900/10",
        )}>
          <Clock3 className="h-4 w-4" />
        </div>
        <span className="text-sm font-semibold text-foreground">
          {isManual ? "Manual mode active" : "Automation active"}
        </span>
      </div>
      <div className="relative mt-3 flex flex-wrap gap-2 rounded-xl bg-green-950/[0.06] p-2">
        <TooltipProvider delayDuration={300}>
          {pills.map((p) => (
            <Tooltip key={p.label}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onOpenAutomation}
                  disabled={!onOpenAutomation}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] ring-1 transition duration-200",
                    p.active ? p.activeClass : "bg-white/80 text-green-950/70 ring-green-950/10",
                    onOpenAutomation ? "cursor-pointer hover:-translate-y-0.5" : "cursor-default",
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
    </DashboardPanel>
  );
}
