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
  if (typeof window === "undefined") {
    return [];
  }

  const storedValue = window.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
  if (!storedValue) {
    return [];
  }

  try {
    return JSON.parse(storedValue) as NotificationItem[];
  } catch {
    return [];
  }
};

export const persistNotifications = (items: NotificationItem[]) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    NOTIFICATIONS_STORAGE_KEY,
    JSON.stringify(items.slice(0, NOTIFICATIONS_MAX_ENTRIES)),
  );
};

export const createNotification = (
  item: Omit<NotificationItem, "id" | "createdAt" | "unread">,
): NotificationItem => ({
  ...item,
  id: crypto.randomUUID(),
  createdAt: new Date().toISOString(),
  unread: true,
});
