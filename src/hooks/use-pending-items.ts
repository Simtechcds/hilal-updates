import { useCallback, useEffect, useMemo, useState } from "react";
import type { AudioItem } from "@/types/dashboard";
import { safeStorage } from "@/lib/safe-storage";

export const PENDING_QUEUE_STORAGE_KEY = "hilal-pending-queue";

const readPendingQueue = (): AudioItem[] => {
  return safeStorage.getJSON(PENDING_QUEUE_STORAGE_KEY, [] as AudioItem[]);
};

const persistPendingQueue = (items: AudioItem[]) => {
  safeStorage.setJSON(PENDING_QUEUE_STORAGE_KEY, items);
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
      current.filter(item => String(item.id ?? item.title) !== String(id)),
    );
  }, []);

  return {
    pendingItems,
    pendingItemIds,
    addPendingItems,
    removePendingItem,
  };
};
