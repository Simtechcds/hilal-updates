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
  if (typeof window === "undefined") {
    return defaultAutomationSettings;
  }

  const rawValue = window.localStorage.getItem(AUTOMATION_SETTINGS_STORAGE_KEY);
  if (!rawValue) {
    return defaultAutomationSettings;
  }

  try {
    const parsed = JSON.parse(rawValue);
    if (!isAutomationSettings(parsed)) {
      return defaultAutomationSettings;
    }

    return parsed;
  } catch {
    return defaultAutomationSettings;
  }
};

export const persistAutomationSettings = (settings: AutomationSettings) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(AUTOMATION_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  window.dispatchEvent(new CustomEvent(AUTOMATION_SETTINGS_EVENT, { detail: settings }));
};
