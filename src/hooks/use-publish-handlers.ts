import { useCallback } from "react";
import { toast } from "@/components/ui/sonner";
import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";
import type { CloudDriveConfig, PodcastFeedConfig } from "@/lib/publish-config";
import type { PublishDestinationSettings } from "@/lib/publish-destinations";
import type { PublishRecord } from "@/lib/publish-history";
import type { ReviewQueueItem } from "@/lib/queue-workflow";
import { usePrepareAudio } from "./use-prepare-audio";
import { usePublishAudio } from "./use-publish-audio";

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

type UsePublishHandlersParams = {
  publishDestinations: PublishDestinationSettings;
  cloudDriveConfig: CloudDriveConfig;
  podcastFeedConfig: PodcastFeedConfig;
  setPublishedItems: React.Dispatch<React.SetStateAction<PublishRecord[]>>;
  setReviewItems: React.Dispatch<React.SetStateAction<ReviewQueueItem[]>>;
  persistPublishHistory: (items: PublishRecord[]) => void;
  persistPublishDestinationSettings: (settings: PublishDestinationSettings) => void;
  setPublishDestinations: React.Dispatch<React.SetStateAction<PublishDestinationSettings>>;
  recordActivity: RecordActivityFn;
};

export const usePublishHandlers = ({
  publishDestinations,
  cloudDriveConfig,
  podcastFeedConfig,
  setPublishedItems,
  setReviewItems,
  persistPublishHistory,
  persistPublishDestinationSettings,
  setPublishDestinations,
  recordActivity,
}: UsePublishHandlersParams) => {
  const { handlePrepareAudio } = usePrepareAudio({ recordActivity });

  const {
    handlePublishPrepared,
    handleDeletePublished,
    handleRetryPublish,
    retryingPublishId,
  } = usePublishAudio({
    publishDestinations,
    cloudDriveConfig,
    podcastFeedConfig,
    setPublishedItems,
    persistPublishHistory,
    recordActivity,
  });

  const handleProcess = useCallback(
    async (id: number | string, metadata: PendingMetadataDraft, audioUrl?: string) => {
      const preparedBlob = await handlePrepareAudio(id, metadata, audioUrl);
      if (!preparedBlob) {
        return { prepared: false, published: false };
      }

      if (!publishDestinations.cloudDriveEnabled && !publishDestinations.podcastEnabled) {
        return { prepared: true, published: false };
      }

      const published = await handlePublishPrepared(id, metadata, audioUrl);
      return { prepared: true, published };
    },
    [handlePrepareAudio, handlePublishPrepared, publishDestinations.cloudDriveEnabled, publishDestinations.podcastEnabled],
  );

  const handleTogglePublishDestination = useCallback(
    (destination: keyof PublishDestinationSettings) => {
      setPublishDestinations((prev) => {
        const updated = { ...prev, [destination]: !prev[destination] };
        persistPublishDestinationSettings(updated);
        toast.success(destination === "podcastEnabled" ? "Captivate updated" : "Dropbox updated", {
          description: `${destination === "podcastEnabled" ? "Captivate" : "Dropbox"} is now ${updated[destination] ? "enabled" : "disabled"}.`,
          duration: 3000,
        });
        return updated;
      });
    },
    [persistPublishDestinationSettings, setPublishDestinations],
  );

  return {
    retryingPublishId,
    handlePrepareAudio,
    handlePublishPrepared,
    handleProcess,
    handleRetryPublish,
    handleDeletePublished,
    handleTogglePublishDestination,
  };
};