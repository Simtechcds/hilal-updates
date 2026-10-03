import { safeStorage } from "@/lib/safe-storage";

export type AutomationSettings = {
  autoProcess: boolean;
  autoApprove: boolean;
  scanInterval: string;
};

export const defaultAutomationSettings: AutomationSettings = {
  autoProcess: false,
  autoApprove: false,
  scanInterval: "disabled",
};

const LEGACY_SCAN_INTERVALS = new Set(["15", "60", "240", "480"]);

export const AUTOMATION_SETTINGS_STORAGE_KEY = "ihilal.automation.settings";
export const AUTOMATION_SETTINGS_EVENT = "ihilal:automation-settings-updated";

const isAutomationSettings = (value: unknown): value is AutomationSettings => {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.autoProcess === "boolean" &&
    typeof candidate.autoApprove === "boolean" &&
    typeof candidate.scanInterval === "string"
  );
};

export const readAutomationSettings = (): AutomationSettings => {
  const parsed = safeStorage.getJSON<unknown>(AUTOMATION_SETTINGS_STORAGE_KEY, defaultAutomationSettings);
  if (!isAutomationSettings(parsed)) {
    return defaultAutomationSettings;
  }

  // Modal checks at 11am and 11pm, so the old shorter choices run every 12 hours.
  return LEGACY_SCAN_INTERVALS.has(parsed.scanInterval) ? { ...parsed, scanInterval: "720" } : parsed;
};

export const persistAutomationSettings = (settings: AutomationSettings) => {
  if (!safeStorage.setJSON(AUTOMATION_SETTINGS_STORAGE_KEY, settings)) {
    return;
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(AUTOMATION_SETTINGS_EVENT, { detail: settings }));
  }
};
