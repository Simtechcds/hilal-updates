import { Bot, CheckCircle2, Clock, Clock3, MailCheck, ScanSearch } from "lucide-react";
import type { AutomationSettings } from "@/lib/automation-settings";
import { GLASS_BORDER } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  formatSastDateTime,
  getAutomationIndicators,
  getAutomationModeLabel,
  isAutomationActive,
} from "@/lib/automation-ui";

type AutomationStatusBarProps = {
  settings: AutomationSettings;
  nextRunAt?: string | null;
  pending?: boolean;
};

export const AutomationStatusBar = ({ settings, nextRunAt = null, pending = false }: AutomationStatusBarProps) => {
  const automationActive = isAutomationActive(settings);
  const nextRunLabel = formatSastDateTime(nextRunAt);

  const indicators = getAutomationIndicators(settings).map((indicator) => ({
    ...indicator,
    icon:
      indicator.key === "scan"
        ? ScanSearch
        : indicator.key === "autoProcess"
          ? Bot
          : CheckCircle2,
  }));

  return (
    <div className={cn("glass-card", GLASS_BORDER)}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className={cn("rounded-xl p-2.5", automationActive ? "bg-primary/10" : "bg-slate-200/80")}>
              <Clock3 className={cn("h-4 w-4", automationActive ? "text-primary" : "text-slate-600")} />
            </div>
            <div>
              <p className="text-[15px] font-semibold text-foreground">Automation Status</p>
              <p className="text-sm text-muted-foreground">
                {automationActive ? "The Modal worker runs on its own." : "The Modal worker is idle. Scan by hand."}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold",
              automationActive
                ? "border-green-700/30 bg-green-700/10 text-green-800"
                : "border-slate-300/60 bg-slate-100/80 text-slate-700",
            )}
          >
            Mode: {getAutomationModeLabel(settings)}
          </span>
          {automationActive && nextRunLabel && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary">
              <Clock className="h-3.5 w-3.5" />
              Next Modal run: {nextRunLabel}
            </span>
          )}
          {pending && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-100 px-3.5 py-1.5 text-xs font-semibold text-amber-800">
              <MailCheck className="h-3.5 w-3.5" />
              Change waiting for email approval
            </span>
          )}
          {indicators.map(({ icon: Icon, label, value, active }) => (
            <span
              key={label}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold",
                active
                  ? "border-primary/25 bg-primary/10 text-primary"
                  : "border-slate-300/60 bg-slate-100/80 text-slate-700",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}: {value}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
