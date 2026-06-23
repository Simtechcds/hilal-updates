import type { AutomationSettings } from "@/lib/automation-settings";

export type AutomationIndicator = {
  key: "scan" | "autoProcess" | "autoApprove";
  label: string;
  value: string;
  active: boolean;
};

export const formatScanLabel = (scanInterval: string) =>
  scanInterval === "disabled" ? "Manual scan" : `Every ${scanInterval} min`;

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
    label: "Auto-Process",
    value: settings.autoProcess ? "On" : "Off",
    active: settings.autoProcess,
  },
  {
    key: "autoApprove",
    label: "Auto-Approve",
    value: settings.autoApprove ? "On" : "Off",
    active: settings.autoApprove,
  },
];
