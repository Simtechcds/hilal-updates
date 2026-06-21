import type { ReviewQueueItem } from "@/lib/queue-workflow";

export const REVIEW_QUEUE_STORAGE_KEY = "hilal-review-queue";

export const readReviewQueue = (): ReviewQueueItem[] => {
  if (typeof window === "undefined") {
    return [];
  }

  const storedValue = window.localStorage.getItem(REVIEW_QUEUE_STORAGE_KEY);
  if (!storedValue) {
    return [];
  }

  try {
    return JSON.parse(storedValue) as ReviewQueueItem[];
  } catch {
    return [];
  }
};

export const persistReviewQueue = (items: ReviewQueueItem[]) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(REVIEW_QUEUE_STORAGE_KEY, JSON.stringify(items));
};
