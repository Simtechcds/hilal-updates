import { useCallback, useMemo, useState } from "react";
import type { AudioItem } from "@/types/dashboard";

export const usePendingItems = () => {
  const [pendingItems, setPendingItems] = useState<AudioItem[]>([]);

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
      current.filter(item => String(item.id) !== String(id))
    );
  }, []);

  return {
    pendingItems,
    pendingItemIds,
    addPendingItems,
    removePendingItem,
  };
};
