import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "@/components/ui/sonner";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/index";
import type { Source } from "@/types/dashboard";
import type { SourcePreviewItem } from "../types";
import { canQueueScanItem, createPendingAudioItem } from "../queue-helpers";

type QueueEntry = {
  queueId: string;
  result: SourceScanSummary;
  item: SourceScanItem;
};

type UseSourceQueueSelectionOptions = {
  onSendToReview?: (items: import("@/types/dashboard").AudioItem[]) => void | Promise<void>;
  selectableQueueItems: QueueEntry[];
  reviewQueueableItems: QueueEntry[];
  queuedPipelineItemIds: Set<string>;
};

export const useSourceQueueSelection = ({
  onSendToReview,
  selectableQueueItems,
  reviewQueueableItems,
  queuedPipelineItemIds,
}: UseSourceQueueSelectionOptions) => {
  const [selectedQueueIds, setSelectedQueueIds] = useState<string[]>([]);
  const [sourcePreviewItem, setSourcePreviewItem] = useState<SourcePreviewItem | null>(null);

  const selectedQueueIdSet = useMemo(() => new Set(selectedQueueIds), [selectedQueueIds]);
  const hasSelectedQueueItems = selectedQueueIds.length > 0;

  const queueableItems = useMemo(
    () => selectableQueueItems.filter((entry) => !queuedPipelineItemIds.has(entry.queueId)),
    [queuedPipelineItemIds, selectableQueueItems],
  );

  useEffect(() => {
    const validQueueIds = new Set(
      selectableQueueItems
        .map((entry) => entry.queueId)
        .filter((queueId) => !queuedPipelineItemIds.has(queueId)),
    );

    setSelectedQueueIds((current) => current.filter((queueId) => validQueueIds.has(queueId)));
  }, [queuedPipelineItemIds, selectableQueueItems]);

  const toggleQueueSelection = (queueId: string, checked: boolean) => {
    setSelectedQueueIds((current) => {
      if (checked) {
        return current.includes(queueId) ? current : [...current, queueId];
      }

      return current.filter((id) => id !== queueId);
    });
  };

  const selectAllNewItems = () => {
    setSelectedQueueIds(queueableItems.map((entry) => entry.queueId));
  };

  const selectAllReviewItems = () => {
    setSelectedQueueIds(reviewQueueableItems.map((entry) => entry.queueId));
  };

  const clearSelectedNewItems = () => {
    setSelectedQueueIds([]);
  };

  const sendSelectedToReview = (queueIds: string[]) => {
    if (!onSendToReview || queueIds.length === 0) {
      return;
    }

    const allAvailableEntries = [
      ...selectableQueueItems,
      ...reviewQueueableItems.filter((r) => !selectableQueueItems.some((s) => s.queueId === r.queueId)),
    ];

    const selectedEntries = allAvailableEntries.filter(
      (entry) => queueIds.includes(entry.queueId) && !queuedPipelineItemIds.has(entry.queueId),
    );
    const itemsToQueue = selectedEntries.map((entry) => createPendingAudioItem(entry.result, entry.item));
    const rerunCount = selectedEntries.filter((entry) => entry.item.state === "duplicate").length;

    if (itemsToQueue.length === 0) {
      toast.info("No audio selected", {
        description: "Choose at least one item that is not already in the pipeline.",
      });
      return;
    }

    void onSendToReview(itemsToQueue);
    setSelectedQueueIds((current) => current.filter((id) => !queueIds.includes(id)));

    if (rerunCount > 0) {
      toast.info("Rerun queued", {
        description: `${rerunCount} matched item${rerunCount === 1 ? "" : "s"} sent for reprocessing.`,
      });
    }
  };

  const sendSingleToReview = (queueId: string) => {
    sendSelectedToReview([queueId]);
  };

  const isQueueSelectableItem = useCallback(
    (provider: Source["provider"], item: SourceScanItem) =>
      canQueueScanItem(provider, item, queuedPipelineItemIds),
    [queuedPipelineItemIds],
  );

  const openSourcePreview = (result: SourceScanSummary, item: SourceScanItem) => {
    setSourcePreviewItem({
      title: item.title,
      audioUrl: item.audioUrl,
      source: result.sourceName,
      duration: item.duration,
    });
  };

  const scrollToSourceResults = (provider?: Source["provider"]) => {
    if (!provider) {
      return;
    }

    document.getElementById(`source-results-${provider}`)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  const openSourceLink = (url?: string) => {
    if (!url) {
      return;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  };

  return {
    selectedQueueIds,
    selectedQueueIdSet,
    hasSelectedQueueItems,
    queueableItems,
    reviewQueueableItems,
    sourcePreviewItem,
    setSourcePreviewItem,
    toggleQueueSelection,
    selectAllNewItems,
    selectAllReviewItems,
    clearSelectedNewItems,
    sendSelectedToReview,
    sendSingleToReview,
    isQueueSelectableItem,
    openSourcePreview,
    scrollToSourceResults,
    openSourceLink,
  };
};
