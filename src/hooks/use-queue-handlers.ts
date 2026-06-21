import { useCallback, useEffect, useRef } from "react";
import { toast } from "@/components/ui/sonner";
import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";
import { pluralize } from "@/lib/format-utils";
import {
  buildMetadataFromAudioItem,
  buildReviewQueueItem,
  isMetadataComplete,
  resolveAudioBitrate,
  reviewMetadataFromDraft,
  type ReviewQueueItem,
} from "@/lib/queue-workflow";
import type { AudioItem } from "@/types/dashboard";

type RecordActivityFn = (input: {
  category: "publish" | "queue" | "scan" | "system";
  level: "success" | "error" | "info" | "warning";
  title: string;
  message: string;
  notify?: boolean;
  notificationCategory?: "system" | "source" | "review";
  notificationTitle?: string;
  notificationDescription?: string;
}) => void;

type UseQueueHandlersParams = {
  pendingItems: AudioItem[];
  removePendingItem: (id: number | string) => void;
  addPendingItems: (items: AudioItem[]) => number;
  setReviewItems: React.Dispatch<React.SetStateAction<ReviewQueueItem[]>>;
  autoApprove: boolean;
  autoProcess: boolean;
  handleApprovePublish: (
    id: number | string,
    metadata: PendingMetadataDraft,
    audioUrl?: string,
  ) => Promise<boolean>;
  recordActivity: RecordActivityFn;
};

export const useQueueHandlers = ({
  pendingItems,
  removePendingItem,
  addPendingItems,
  setReviewItems,
  autoApprove,
  autoProcess,
  handleApprovePublish,
  recordActivity,
}: UseQueueHandlersParams) => {
  const processedPendingIdsRef = useRef(new Set<string>());

  const enqueueReviewItem = useCallback(
    async (item: AudioItem, metadata: PendingMetadataDraft) => {
      const normalizedId = String(item.id);
      const bitrate = await resolveAudioBitrate(item.audioUrl, item.size, metadata.bitrate);
      const reviewItem = buildReviewQueueItem(item, reviewMetadataFromDraft(metadata), bitrate);

      let added = false;
      setReviewItems((prev) => {
        if (prev.some((entry) => String(entry.id) === normalizedId)) {
          return prev;
        }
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
          description: "Title, speaker, and category are required before sending to review.",
        });
        return;
      }

      removePendingItem(id);
      const added = await enqueueReviewItem(item, draft);
      if (!added) {
        toast.info("Already in review", {
          description: `${draft.title} is already in the review queue.`,
        });
        return;
      }

      if (autoApprove) {
        await handleApprovePublish(item.id, draft, item.audioUrl);
        return;
      }

      recordActivity({
        category: "queue",
        level: "info",
        title: "Sent to review",
        message: `${draft.title} is ready in the review queue.`,
      });

      toast.success("Ready for review", {
        description: `${draft.title} is ready to publish from the Review tab.`,
        duration: 4000,
      });
    },
    [
      pendingItems,
      removePendingItem,
      enqueueReviewItem,
      autoApprove,
      handleApprovePublish,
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
          const published = await handleApprovePublish(item.id, draft, item.audioUrl);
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
        toast.success("Sent to review", {
          description: `${reviewCount} recording${reviewCount === 1 ? "" : "s"} moved to the review queue.`,
        });
      }

      if (pendingCount > 0) {
        toast.info("Needs metadata", {
          description: `${pendingCount} recording${pendingCount === 1 ? "" : "s"} need title, speaker, or category before review.`,
        });
        recordActivity({
          category: "queue",
          level: "warning",
          title: "Metadata required",
          message: `${pendingCount} ${pluralize(pendingCount, "recording")} moved to Needs Metadata.`,
          notify: true,
          notificationCategory: "review",
          notificationTitle: "Review queue needs attention",
          notificationDescription: `${pendingCount} ${pluralize(pendingCount, "recording")} need title, speaker, or category before review.`,
        });
      }

      if (reviewCount > 0) {
        recordActivity({
          category: "queue",
          level: "info",
          title: "Sent to review",
          message: `${reviewCount} ${pluralize(reviewCount, "recording")} added to the review queue.`,
          notify: reviewCount > 0 && publishedCount === 0,
          notificationCategory: "review",
          notificationTitle: "Items waiting for review",
          notificationDescription: `${reviewCount} ${pluralize(reviewCount, "recording")} ready for approval in the Review tab.`,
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
      }
    },
    [addPendingItems, enqueueReviewItem, autoApprove, handleApprovePublish, recordActivity],
  );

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

  return {
    enqueueReviewItem,
    handleSendToReviewFromPending,
    handleSendToReviewFromSources,
  };
};
