import { safeStorage } from "@/lib/safe-storage";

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
  return safeStorage.getJSON(ACTIVITY_LOG_STORAGE_KEY, [] as ActivityLogEntry[]);
};

export const persistActivityLog = (entries: ActivityLogEntry[]) => {
  safeStorage.setJSON(ACTIVITY_LOG_STORAGE_KEY, entries.slice(0, ACTIVITY_LOG_MAX_ENTRIES));
};

export const createActivityLogEntry = (
  entry: Omit<ActivityLogEntry, "id" | "createdAt">,
): ActivityLogEntry => ({
  ...entry,
  id: crypto.randomUUID(),
  createdAt: new Date().toISOString(),
});
