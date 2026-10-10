import type { AutomationSettings } from "@/lib/automation-settings";
import { SCAN_INTERVALS } from "@/lib/constants";

export type AutomationIndicator = {
  key: "scan" | "autoProcess" | "autoApprove";
  label: string;
  value: string;
  active: boolean;
};

export const formatScanLabel = (scanInterval: string) =>
  SCAN_INTERVALS.find(({ value }) => value === scanInterval)?.label ?? "Off";

/** Same rule as the Modal worker (worker/automation-schedule.js): a run time and at least one switch on. */
export const isAutomationActive = (settings: AutomationSettings) =>
  settings.scanInterval !== "disabled" && (settings.autoProcess || settings.autoApprove);

export const getAutomationModeLabel = (settings: AutomationSettings) =>
  isAutomationActive(settings) ? "Auto" : "Manual";

export const getAutomationIndicators = (settings: AutomationSettings): AutomationIndicator[] => [
  {
    key: "scan",
    label: "Modal runs",
    value: formatScanLabel(settings.scanInterval),
    active: settings.scanInterval !== "disabled",
  },
  {
    key: "autoProcess",
    label: "Auto-Scan",
    value: settings.autoProcess ? "On" : "Off",
    active: settings.autoProcess,
  },
  {
    key: "autoApprove",
    label: "Auto-Process",
    value: settings.autoApprove ? "On" : "Off",
    active: settings.autoApprove,
  },
];

/** "Fri 9 Oct, 23:00" in South African time, whatever the viewer's time zone. */
export const formatSastDateTime = (iso: string | null | undefined) => {
  const ms = Date.parse(iso || "");
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toLocaleString("en-ZA", {
    timeZone: "Africa/Johannesburg",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};
