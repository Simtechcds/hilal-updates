import { safeStorage } from "@/lib/safe-storage";
import type { ActivityLevel } from "@/lib/activity-log";

export type NotificationCategory = "source" | "review" | "system";

export type NotificationItem = {
  id: string;
  createdAt: string;
  title: string;
  description: string;
  category: NotificationCategory;
  level: ActivityLevel;
  unread: boolean;
};

/** Only warnings/errors are "issues" — routine info/success updates shouldn't
 * flag the bell icon, they just sit quietly in the Notification Center. */
export const isIssueNotification = (item: Pick<NotificationItem, "level">) =>
  item.level === "warning" || item.level === "error";

export const NOTIFICATIONS_STORAGE_KEY = "hilal-notifications";
export const NOTIFICATIONS_MAX_ENTRIES = 50;

export const readNotifications = (): NotificationItem[] => {
  return safeStorage.getJSON(NOTIFICATIONS_STORAGE_KEY, [] as NotificationItem[]);
};

export const persistNotifications = (items: NotificationItem[]) => {
  safeStorage.setJSON(NOTIFICATIONS_STORAGE_KEY, items.slice(0, NOTIFICATIONS_MAX_ENTRIES));
};

export const createNotification = (
  item: Omit<NotificationItem, "id" | "createdAt" | "unread" | "level"> & { level?: ActivityLevel },
): NotificationItem => ({
  ...item,
  level: item.level ?? "info",
  id: crypto.randomUUID(),
  createdAt: new Date().toISOString(),
  unread: true,
});
