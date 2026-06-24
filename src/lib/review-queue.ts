import type { ReviewQueueItem } from "@/lib/queue-workflow";
import { invalidateSpeakerRegistry } from "@/lib/speaker-registry-cache";
import { safeStorage } from "@/lib/safe-storage";

export const REVIEW_QUEUE_STORAGE_KEY = "hilal-review-queue";

export const readReviewQueue = (): ReviewQueueItem[] => {
  return safeStorage.getJSON(REVIEW_QUEUE_STORAGE_KEY, [] as ReviewQueueItem[]);
};

export const persistReviewQueue = (items: ReviewQueueItem[]) => {
  if (!safeStorage.setJSON(REVIEW_QUEUE_STORAGE_KEY, items)) {
    return;
  }

  invalidateSpeakerRegistry();
};
