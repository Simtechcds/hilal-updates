export type ActivityCategory = "scan" | "publish" | "queue" | "system";
export type ActivityLevel = "info" | "success" | "warning" | "error";

export type ActivityLogEntry = {
  id: string;
  createdAt: string;
  category: ActivityCategory;
  level: ActivityLevel;
  title: string;
  message: string;
};

export const ACTIVITY_LOG_STORAGE_KEY = "hilal-activity-log";
export const ACTIVITY_LOG_MAX_ENTRIES = 200;

export const readActivityLog = (): ActivityLogEntry[] => {
  if (typeof window === "undefined") {
    return [];
  }

  const storedValue = window.localStorage.getItem(ACTIVITY_LOG_STORAGE_KEY);
  if (!storedValue) {
    return [];
  }

  try {
    return JSON.parse(storedValue) as ActivityLogEntry[];
  } catch {
    return [];
  }
};

export const persistActivityLog = (entries: ActivityLogEntry[]) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    ACTIVITY_LOG_STORAGE_KEY,
    JSON.stringify(entries.slice(0, ACTIVITY_LOG_MAX_ENTRIES)),
  );
};

export const createActivityLogEntry = (
  entry: Omit<ActivityLogEntry, "id" | "createdAt">,
): ActivityLogEntry => ({
  ...entry,
  id: crypto.randomUUID(),
  createdAt: new Date().toISOString(),
});
