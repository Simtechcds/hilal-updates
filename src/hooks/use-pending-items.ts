import { useCallback, useEffect, useMemo, useState } from "react";
import type { AudioItem } from "@/types/dashboard";

export const PENDING_QUEUE_STORAGE_KEY = "hilal-pending-queue";

const readPendingQueue = (): AudioItem[] => {
  if (typeof window === "undefined") {
    return [];
  }

  const storedValue = window.localStorage.getItem(PENDING_QUEUE_STORAGE_KEY);
  if (!storedValue) {
    return [];
  }

  try {
    return JSON.parse(storedValue) as AudioItem[];
  } catch {
    return [];
  }
};

const persistPendingQueue = (items: AudioItem[]) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(PENDING_QUEUE_STORAGE_KEY, JSON.stringify(items));
};

export const usePendingItems = () => {
  const [pendingItems, setPendingItems] = useState<AudioItem[]>(() => readPendingQueue());

  useEffect(() => {
    persistPendingQueue(pendingItems);
  }, [pendingItems]);

  const pendingItemIds = useMemo(
    () => pendingItems.map(item => String(item.id)),
    [pendingItems],
  );

  const addPendingItems = useCallback((items: AudioItem[]) => {
    let addedCount = 0;

    setPendingItems((current) => {
      const existingIds = new Set(current.map(item => String(item.id)));
      const nextItems = [...current];

      items.forEach((item) => {
        const normalizedId = String(item.id);

        if (existingIds.has(normalizedId)) {
          return;
        }

        existingIds.add(normalizedId);
        nextItems.push(item);
        addedCount += 1;
      });

      return nextItems;
    });

    return addedCount;
  }, []);

  const removePendingItem = useCallback((id: number | string) => {
    setPendingItems((current) =>
      current.filter(item => String(item.id) !== String(id)),
    );
  }, []);

  return {
    pendingItems,
    pendingItemIds,
    addPendingItems,
    removePendingItem,
  };
};
