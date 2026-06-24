import { safeStorage } from "@/lib/safe-storage";

export type NotificationCategory = "source" | "review" | "system";

export type NotificationItem = {
  id: string;
  createdAt: string;
  title: string;
  description: string;
  category: NotificationCategory;
  unread: boolean;
};

export const NOTIFICATIONS_STORAGE_KEY = "hilal-notifications";
export const NOTIFICATIONS_MAX_ENTRIES = 50;

export const readNotifications = (): NotificationItem[] => {
  return safeStorage.getJSON(NOTIFICATIONS_STORAGE_KEY, [] as NotificationItem[]);
};

export const persistNotifications = (items: NotificationItem[]) => {
  safeStorage.setJSON(NOTIFICATIONS_STORAGE_KEY, items.slice(0, NOTIFICATIONS_MAX_ENTRIES));
};

export const createNotification = (
  item: Omit<NotificationItem, "id" | "createdAt" | "unread">,
): NotificationItem => ({
  ...item,
  id: crypto.randomUUID(),
  createdAt: new Date().toISOString(),
  unread: true,
});
