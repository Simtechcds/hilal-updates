import type { AutomationSettings } from "@/lib/automation-settings";
import { SCAN_INTERVALS } from "@/lib/constants";

export type AutomationIndicator = {
  key: "scan" | "autoProcess" | "autoApprove";
  label: string;
  value: string;
  active: boolean;
};

export const formatScanLabel = (scanInterval: string) => {
  if (scanInterval === "disabled") return "Manual scan";
  return SCAN_INTERVALS.find(({ value }) => value === scanInterval)?.label ?? `Every ${scanInterval} min`;
};

export const isAutomationActive = (settings: AutomationSettings) =>
  settings.scanInterval !== "disabled" || settings.autoProcess || settings.autoApprove;

export const getAutomationModeLabel = (settings: AutomationSettings) =>
  isAutomationActive(settings) ? "Auto" : "Manual";

export const getAutomationIndicators = (settings: AutomationSettings): AutomationIndicator[] => [
  {
    key: "scan",
    label: "Scan",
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

/** Shared countdown formatter used by AutomationControls and AutomationStatusBar. */
export const formatCountdownMs = (ms: number): string => {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
};
