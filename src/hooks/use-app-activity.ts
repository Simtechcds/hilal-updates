import { useCallback, useState } from "react";
import {
  createActivityLogEntry,
  persistActivityLog,
  readActivityLog,
  type ActivityCategory,
  type ActivityLevel,
  type ActivityLogEntry,
} from "@/lib/activity-log";
import {
  createNotification,
  persistNotifications,
  readNotifications,
  type NotificationCategory,
  type NotificationItem,
} from "@/lib/notifications";

export type RecordActivityInput = {
  category: ActivityCategory;
  level: ActivityLevel;
  title: string;
  message: string;
  notify?: boolean;
  notificationCategory?: NotificationCategory;
  notificationTitle?: string;
  notificationDescription?: string;
};

/** Stable type for the recordActivity callback passed to child hooks. */
export type RecordActivityFn = (input: RecordActivityInput) => void;

export const useAppActivity = () => {
  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>(() => readActivityLog());
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => readNotifications());

  const recordActivity = useCallback((input: RecordActivityInput) => {
    const entry = createActivityLogEntry({
      category: input.category,
      level: input.level,
      title: input.title,
      message: input.message,
    });

    setActivityLogs((prev) => {
      const next = [entry, ...prev];
      persistActivityLog(next);
      return next;
    });

    if (input.notify) {
      const notification = createNotification({
        category: input.notificationCategory ?? "system",
        title: input.notificationTitle ?? input.title,
        description: input.notificationDescription ?? input.message,
        level: input.level,
      });

      setNotifications((prev) => {
        const next = [notification, ...prev];
        persistNotifications(next);
        return next;
      });
    }
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((item) => ({ ...item, unread: false }));
      persistNotifications(next);
      return next;
    });
  }, []);

  const clearAllNotifications = useCallback(() => {
    setNotifications([]);
    persistNotifications([]);
  }, []);

  const clearActivityLogs = useCallback(() => {
    setActivityLogs([]);
    persistActivityLog([]);
  }, []);

  return {
    activityLogs,
    notifications,
    recordActivity,
    markAllNotificationsRead,
    clearAllNotifications,
    clearActivityLogs,
  };
};
