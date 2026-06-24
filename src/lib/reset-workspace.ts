import { ACTIVITY_LOG_STORAGE_KEY, persistActivityLog } from "@/lib/activity-log";
import { NOTIFICATIONS_STORAGE_KEY, persistNotifications } from "@/lib/notifications";
import { PUBLISH_HISTORY_STORAGE_KEY, persistPublishHistory } from "@/lib/publish-history";
import { PENDING_QUEUE_STORAGE_KEY } from "@/hooks/use-pending-items";
import { REVIEW_QUEUE_STORAGE_KEY, persistReviewQueue } from "@/lib/review-queue";
import { getApiUrl } from "@/lib/api-client";

import { safeStorage } from "@/lib/safe-storage";

/** Clears pipeline queues, publish history, logs, and notifications in localStorage. */
export const clearWorkspaceStorage = () => {
  safeStorage.setJSON(PENDING_QUEUE_STORAGE_KEY, []);
  persistReviewQueue([]);
  persistPublishHistory([]);
  persistActivityLog([]);
  persistNotifications([]);
};

/** Clears browser workspace data and server publish job files, then reloads the app. */
export const resetWorkspace = async () => {
  try {
    await fetch(getApiUrl("/api/reset-workspace"), { method: "POST" });
  } catch {
    // Dev server may be offline; still clear browser state.
  }

  clearWorkspaceStorage();

  if (typeof window !== "undefined") {
    window.location.reload();
  }
};

export const WORKSPACE_STORAGE_KEYS = [
  PENDING_QUEUE_STORAGE_KEY,
  REVIEW_QUEUE_STORAGE_KEY,
  PUBLISH_HISTORY_STORAGE_KEY,
  ACTIVITY_LOG_STORAGE_KEY,
  NOTIFICATIONS_STORAGE_KEY,
] as const;
