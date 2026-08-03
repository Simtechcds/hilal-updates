import { useCallback, useEffect, useRef } from "react";
import { toast } from "@/components/ui/sonner";
import type { RecordActivityFn } from "@/hooks/use-app-activity";
import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";
import { pluralize } from "@/lib/format-utils";
import {
  buildMetadataFromAudioItem,
  buildReviewQueueItem,
  DEFAULT_OUTPUT_BITRATE,
  isMetadataComplete,
  reviewMetadataFromDraft,
  type ReviewQueueItem,
} from "@/lib/queue-workflow";
import type { AudioItem } from "@/types/dashboard";

type UseQueueHandlersParams = {
  pendingItems: AudioItem[];
  removePendingItem: (id: number | string) => void;
  addPendingItems: (items: AudioItem[]) => number;
  setReviewItems: React.Dispatch<React.SetStateAction<ReviewQueueItem[]>>;
  autoApprove: boolean;
  autoProcess: boolean;
  handleProcess: (
    id: number | string,
    metadata: PendingMetadataDraft,
    audioUrl?: string,
    shouldPublish?: boolean,
  ) => Promise<{ prepared: boolean; published: boolean }>;
  recordActivity: RecordActivityFn;
  onAfterQueueFromSources?: () => void;
  /** New scan items to auto-queue when autoProcess is on — fed from scan results after scan completes */
  autoQueueItems?: AudioItem[];
};

export const useQueueHandlers = ({
  pendingItems,
  removePendingItem,
  addPendingItems,
  setReviewItems,
  autoApprove,
  autoProcess,
  handleProcess,
  recordActivity,
  onAfterQueueFromSources,
  autoQueueItems = [],
}: UseQueueHandlersParams) => {
  const processedPendingIdsRef = useRef(new Set<string>());

  const enqueueReviewItem = useCallback(
    async (item: AudioItem, metadata: PendingMetadataDraft) => {
      const normalizedId = String(item.id);
      const normalizedTitle = item.title?.trim().toLowerCase() ?? "";
      const normalizedMetadata = reviewMetadataFromDraft(metadata);
      const reviewItem = buildReviewQueueItem(
        item,
        normalizedMetadata,
        normalizedMetadata.bitrate || DEFAULT_OUTPUT_BITRATE,
      );

      let added = false;
      setReviewItems((prev) => {
        const alreadyQueued = prev.some(
          (entry) =>
            String(entry.id) === normalizedId ||
            (normalizedTitle && entry.title?.trim().toLowerCase() === normalizedTitle),
        );
        if (alreadyQueued) return prev;
        added = true;
        return [...prev, reviewItem];
      });

      return added;
    },
    [setReviewItems],
  );

  const handleSendToReviewFromPending = useCallback(
    async (id: number | string, metadata?: PendingMetadataDraft) => {
      const item = pendingItems.find((entry) => String(entry.id) === String(id));
      if (!item) return;

      const draft = reviewMetadataFromDraft(metadata ?? buildMetadataFromAudioItem(item));
      if (!isMetadataComplete(draft)) {
        toast.error("Complete required metadata", {
          description: "Title, speaker, and category are required before sending to process.",
        });
        return;
      }

      removePendingItem(id);
      const added = await enqueueReviewItem(item, draft);
      if (!added) {
        toast.info("Already in Approve", {
          description: `${draft.title} is already in the approve queue.`,
        });
        return;
      }

      if (autoApprove) {
        await handleProcess(item.id, draft, item.audioUrl, true);
        return;
      }

      recordActivity({
        category: "queue",
        level: "info",
        title: "Sent to process",
        message: `${draft.title} is ready in Approve.`,
      });

      toast.success("Ready to approve", {
        description: `${draft.title} moved to Approve.`,
        duration: 4000,
      });
    },
    [
      pendingItems,
      removePendingItem,
      enqueueReviewItem,
      autoApprove,
      handleProcess,
      recordActivity,
    ],
  );

  const handleSendToReviewFromSources = useCallback(
    async (items: AudioItem[]) => {
      if (items.length === 0) return;

      let reviewCount = 0;
      let pendingCount = 0;
      let publishedCount = 0;
      const pendingBatch: AudioItem[] = [];

      for (const item of items) {
        const draft = reviewMetadataFromDraft(buildMetadataFromAudioItem(item));

        if (!isMetadataComplete(draft)) {
          pendingBatch.push(item);
          continue;
        }

        const added = await enqueueReviewItem(item, draft);
        if (!added) {
          continue;
        }

        reviewCount += 1;

        if (autoApprove) {
          const { published } = await handleProcess(item.id, draft, item.audioUrl, true);
          if (published) {
            publishedCount += 1;
          }
        }
      }

      if (pendingBatch.length > 0) {
        pendingCount = addPendingItems(pendingBatch);
      }

      if (publishedCount > 0) {
        toast.success("Published automatically", {
          description: `${publishedCount} recording${publishedCount === 1 ? "" : "s"} published from source selection.`,
        });
      } else if (reviewCount > 0) {
        toast.success("Sent to process", {
          description: `${reviewCount} recording${reviewCount === 1 ? "" : "s"} moved to Approve.`,
        });
      }

      if (pendingCount > 0) {
        toast.info("Tagging", {
          description: `${pendingCount} recording${pendingCount === 1 ? "" : "s"} need title, speaker, or category before processing.`,
        });
        recordActivity({
          category: "queue",
          level: "warning",
          title: "Metadata required",
          message: `${pendingCount} ${pluralize(pendingCount, "recording")} moved to Tagging.`,
          notify: true,
          notificationCategory: "review",
          notificationTitle: "Approve queue needs attention",
          notificationDescription: `${pendingCount} ${pluralize(pendingCount, "recording")} need title, speaker, or category before processing.`,
        });
      }

      if (reviewCount > 0) {
        recordActivity({
          category: "queue",
          level: "info",
          title: "Sent to process",
          message: `${reviewCount} ${pluralize(reviewCount, "recording")} added to Approve.`,
          notify: reviewCount > 0 && publishedCount === 0,
          notificationCategory: "review",
          notificationTitle: "Items ready to approve",
          notificationDescription: `${reviewCount} ${pluralize(reviewCount, "recording")} ready for approval in Approve.`,
        });
      }

      if (publishedCount > 0) {
        recordActivity({
          category: "publish",
          level: "success",
          title: "Auto-published from sources",
          message: `${publishedCount} ${pluralize(publishedCount, "recording")} published automatically.`,
        });
      }

      if (reviewCount === 0 && pendingCount === 0 && publishedCount === 0) {
        toast.info("Nothing new to queue", {
          description: "Selected items are already in the pipeline.",
        });
        return;
      }

      onAfterQueueFromSources?.();
    },
    [addPendingItems, enqueueReviewItem, autoApprove, handleProcess, onAfterQueueFromSources, recordActivity],
  );

  // Auto-process: when autoProcess is on and new scan items arrive,
  // enqueue to Review AND prepare audio. Only publish if autoApprove is also on.
  // Reset tracking when scan results change so removed items can be re-queued.
  const autoQueuedIdsRef = useRef(new Set<string>());
  const prevAutoQueueItemsRef = useRef<AudioItem[]>([]);

  useEffect(() => {
    if (!autoProcess || autoQueueItems.length === 0) return;

    // If the scan produced a completely new set of items, clear the tracking
    // so items that were removed from Review can be re-queued on next scan
    const currentIds = new Set(autoQueueItems.map((i) => String(i.id)));
    const prevIds = new Set(prevAutoQueueItemsRef.current.map((i) => String(i.id)));
    const isNewScan = [...prevIds].some((id) => !currentIds.has(id)) || prevIds.size === 0;
    if (isNewScan) {
      autoQueuedIdsRef.current = new Set();
    }
    prevAutoQueueItemsRef.current = autoQueueItems;

    for (const item of autoQueueItems) {
      const id = String(item.id);
      if (autoQueuedIdsRef.current.has(id)) continue;
      autoQueuedIdsRef.current.add(id);
      const draft = reviewMetadataFromDraft(buildMetadataFromAudioItem(item));
      if (isMetadataComplete(draft)) {
        void (async () => {
          const added = await enqueueReviewItem(item, draft);
          if (added) {
            await handleProcess(item.id, draft, item.audioUrl, autoApprove);
          }
        })();
      }
    }
  }, [autoQueueItems, autoProcess, autoApprove, enqueueReviewItem, handleProcess]);

  // Auto-process: promote complete pending items to Review
  useEffect(() => {
    if (!autoProcess || pendingItems.length === 0) {
      return;
    }

    pendingItems.forEach((item) => {
      const id = String(item.id);
      if (processedPendingIdsRef.current.has(id)) {
        return;
      }

      const draft = reviewMetadataFromDraft(buildMetadataFromAudioItem(item));
      if (isMetadataComplete(draft)) {
        processedPendingIdsRef.current.add(id);
        void handleSendToReviewFromPending(item.id, draft);
      }
    });
  }, [pendingItems, autoProcess, handleSendToReviewFromPending]);

  const handleSendAllReadyFromPending = useCallback(async () => {
    let movedCount = 0;
    const readyItems: Array<{ item: AudioItem; draft: PendingMetadataDraft }> = [];

    for (const item of pendingItems) {
      const draft = reviewMetadataFromDraft(buildMetadataFromAudioItem(item));
      if (isMetadataComplete(draft)) {
        readyItems.push({ item, draft });
      }
    }

    if (readyItems.length === 0) {
      toast.info("No ready items", { description: "Complete title, speaker, and category first." });
      return;
    }

    for (const { item, draft } of readyItems) {
      removePendingItem(item.id);
      const added = await enqueueReviewItem(item, draft);
      if (added) {
        movedCount += 1;
        if (autoApprove) {
          void handleProcess(item.id, draft, item.audioUrl, true);
        }
      }
    }

    if (movedCount > 0) {
      toast.success("Bulk moved to Approve", {
        description: `${movedCount} ${pluralize(movedCount, "item")} moved to Approve queue.`,
      });
      recordActivity({
        category: "queue",
        level: "info",
        title: "Bulk sent to Approve",
        message: `${movedCount} ${pluralize(movedCount, "item")} moved to Approve queue.`,
      });
    }
  }, [pendingItems, removePendingItem, enqueueReviewItem, autoApprove, handleProcess, recordActivity]);

  return {
    handleSendToReviewFromPending,
    handleSendToReviewFromSources,
    handleSendAllReadyFromPending,
  };
};
