import { useCallback, useState } from "react";
import { toast } from "@/components/ui/sonner";
import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";
import { getApiUrl } from "@/lib/api-client";
import type { CloudDriveConfig, PodcastFeedConfig } from "@/lib/publish-config";
import type { PublishDestinationSettings } from "@/lib/publish-destinations";
import type { PublishRecord } from "@/lib/publish-history";
import { getPublishWorkerErrorMessage, readJsonSafely } from "@/lib/publish-worker";
import type { ReviewQueueItem } from "@/lib/queue-workflow";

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
  const [retryingPublishId, setRetryingPublishId] = useState<string | null>(null);

  const handleApprovePublish = useCallback(
    async (id: number | string, metadata: PendingMetadataDraft, audioUrl?: string) => {
      const reviewId = String(id);

      if (!publishDestinations.cloudDriveEnabled && !publishDestinations.podcastEnabled) {
        toast.error("Publishing Disabled", {
          description: "Enable Cloud Drive or Podcast in Settings before publishing.",
          duration: 5000,
        });
        return false;
      }

      if (!audioUrl) {
        toast.error("Audio URL Missing", {
          description: "Cannot publish without a valid audio file. Please scan for real audio from configured sources.",
          duration: 6000,
        });
        return false;
      }

      const loadingToast = toast.loading("Publishing...", {
        description: `Preparing ${metadata.title} for publishing`,
      });

      try {
        const response = await fetch(getApiUrl("/api/local-publish"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reviewItemId: reviewId,
            metadata,
            audioUrl,
            destinations: publishDestinations,
            cloudDriveConfig,
            podcastFeedConfig,
          }),
        });

        const { payload, text } = await readJsonSafely(response);
        const typedPayload = payload as {
          ok?: boolean;
          error?: string;
          records?: PublishRecord[];
        } | null;

        if (!response.ok || !typedPayload?.ok || !typedPayload.records) {
          throw new Error(
            getPublishWorkerErrorMessage({
              response,
              text: typedPayload?.error || text,
              fallback: "Unable to complete local publishing.",
            }),
          );
        }

        setPublishedItems((prev) => {
          const updated = [...typedPayload.records, ...prev];
          persistPublishHistory(updated);
          return updated;
        });
        setReviewItems((prev) => prev.filter((item) => String(item.id ?? item.title) !== reviewId));

        const destinations = [
          publishDestinations.cloudDriveEnabled ? "Cloud Drive" : null,
          publishDestinations.podcastEnabled ? "Podcast" : null,
        ].filter(Boolean);

        recordActivity({
          category: "publish",
          level: "success",
          title: "Published successfully",
          message: `${metadata.title} sent to ${destinations.join(" and ")}.`,
        });

        toast.dismiss(loadingToast);
        toast.success("Published Successfully", {
          description: `${metadata.title} was published to ${destinations.join(" and ")}. Check the Published tab for details.`,
          duration: 6000,
        });
        return true;
      } catch (error) {
        toast.dismiss(loadingToast);
        const errorMsg = error instanceof Error ? error.message : "Unable to reach the local publish worker.";
        recordActivity({
          category: "publish",
          level: "error",
          title: "Publish failed",
          message: `${metadata.title}: ${errorMsg}`,
          notify: true,
          notificationCategory: "system",
          notificationTitle: "Publish failed",
          notificationDescription: `${metadata.title}: ${errorMsg}`,
        });
        toast.error("Publish Failed", {
          description: `${metadata.title}: ${errorMsg}`,
          duration: 8000,
        });
        return false;
      }
    },
    [cloudDriveConfig, podcastFeedConfig, publishDestinations, recordActivity, persistPublishHistory, setPublishedItems, setReviewItems],
  );

  const handleDeletePublished = useCallback(
    async (item: PublishRecord) => {
      const matchesRecord = (record: PublishRecord) =>
        record.id === item.id ||
        (record.jobFilePath && item.jobFilePath && record.jobFilePath === item.jobFilePath) ||
        (record.resultFilePath && item.resultFilePath && record.resultFilePath === item.resultFilePath);

      setPublishedItems((prev) => {
        const updated = prev.filter((record) => !matchesRecord(record));
        persistPublishHistory(updated);
        return updated;
      });

      try {
        const response = await fetch(getApiUrl("/api/delete-published-record"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            jobFilePath: item.jobFilePath,
            resultFilePath: item.resultFilePath,
          }),
        });

        const payload = (await response.json()) as {
          ok: boolean;
          error?: string;
        };

        if (!response.ok || !payload.ok) {
          throw new Error(payload.error || "Unable to delete the published record files.");
        }

        toast.success("Deleted", {
          description: `${item.title} removed from published records.`,
          duration: 4000,
        });
      } catch {
        toast.success("Removed from Dashboard", {
          description: `${item.title} was removed, but local publish files could not be deleted.`,
          duration: 5000,
        });
      }
    },
    [persistPublishHistory, setPublishedItems],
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

  const handleRetryPublish = useCallback(
    async (item: PublishRecord) => {
      setRetryingPublishId(item.id);

      setPublishedItems((prev) => {
        const updated = prev.map((record) =>
          record.id === item.id
            ? { ...record, status: "queued" as const, errorMessage: undefined }
            : record,
        );
        persistPublishHistory(updated);
        return updated;
      });

      const loadingToast = toast.loading("Retrying Publish...", {
        description: `Attempting to republish ${item.title}`,
      });

      try {
        const response = await fetch(getApiUrl("/api/local-publish"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reviewItemId: item.reviewItemId,
            metadata: {
              title: item.title,
              speaker: item.speaker,
              category: item.category,
              album: item.album,
              year: item.year,
              genre: item.genre,
              notes: "",
              thumbnail: item.thumbnail,
            },
            audioUrl: item.audioUrl,
            destinations: {
              cloudDriveEnabled: item.destination === "cloudDrive",
              podcastEnabled: item.destination === "podcast",
            },
            cloudDriveConfig,
            podcastFeedConfig,
          }),
        });

        const { payload, text } = await readJsonSafely(response);
        const typedPayload = payload as {
          ok?: boolean;
          error?: string;
          records?: PublishRecord[];
        } | null;

        if (!response.ok || !typedPayload?.ok || !typedPayload.records?.length) {
          throw new Error(
            getPublishWorkerErrorMessage({
              response,
              text: typedPayload?.error || text,
              fallback: "Unable to retry publishing.",
            }),
          );
        }

        const replacement =
          typedPayload.records.find((record) => record.destination === item.destination) ??
          typedPayload.records[0];

        setPublishedItems((prev) => {
          const updated = prev.map((record) => (record.id === item.id ? replacement : record));
          persistPublishHistory(updated);
          return updated;
        });

        toast.dismiss(loadingToast);

        const destName = item.destination === "cloudDrive" ? "Cloud Drive" : "Podcast";
        recordActivity({
          category: "publish",
          level: "success",
          title: "Retry successful",
          message: `${item.title} republished to ${destName}.`,
        });
        toast.success("Retry Successful", {
          description: `${item.title} was successfully republished to ${destName}.`,
          duration: 5000,
        });
      } catch (error) {
        setPublishedItems((prev) => {
          const updated = prev.map((record) =>
            record.id === item.id
              ? {
                  ...record,
                  status: "failed" as const,
                  errorMessage: error instanceof Error ? error.message : "Retry failed.",
                }
              : record,
          );
          persistPublishHistory(updated);
          return updated;
        });

        toast.dismiss(loadingToast);

        const errorMsg = error instanceof Error ? error.message : "Unable to retry publishing.";
        recordActivity({
          category: "publish",
          level: "error",
          title: "Retry failed",
          message: `${item.title}: ${errorMsg}`,
          notify: true,
          notificationCategory: "system",
          notificationTitle: "Publish retry failed",
          notificationDescription: `${item.title}: ${errorMsg}`,
        });
        toast.error("Retry Failed", {
          description: `${item.title}: ${errorMsg}`,
          duration: 8000,
        });
      } finally {
        setRetryingPublishId(null);
      }
    },
    [cloudDriveConfig, podcastFeedConfig, recordActivity, persistPublishHistory, setPublishedItems],
  );

  return {
    retryingPublishId,
    handleApprovePublish,
    handleRetryPublish,
    handleDeletePublished,
    handleTogglePublishDestination,
  };
};
