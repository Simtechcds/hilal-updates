import { useCallback, useState } from "react";
import { toast } from "@/components/ui/sonner";
import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";
import { getApiUrl } from "@/lib/api-client";
import type { CloudDriveConfig, PodcastFeedConfig } from "@/lib/publish-config";
import type { PublishDestinationSettings } from "@/lib/publish-destinations";
import type { PublishRecord } from "@/lib/publish-history";
import { getPublishWorkerErrorMessage, readJsonSafely } from "@/lib/publish-worker";
import { createPreparePipelineSteps } from "@/components/dashboard/ProgressToastContent";
import { showProgressToast } from "@/lib/progress-toast";
import { downloadPreparedAudio } from "@/lib/prepare-audio-download";
import { getCategoryThumbnail } from "@/lib/constants";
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

  const handlePrepareAudio = useCallback(
    async (id: number | string, metadata: PendingMetadataDraft, audioUrl?: string) => {
      const reviewId = String(id);

      if (!audioUrl) {
        toast.error("Audio URL Missing", {
          description: "Cannot process without a valid audio file. Please scan for real audio from configured sources.",
          duration: 6000,
        });
        return null;
      }

      const progressToast = showProgressToast(`Processing ${metadata.title}`, {
        steps: createPreparePipelineSteps(),
      });

      try {
        const artworkUrl = metadata.thumbnail || getCategoryThumbnail(metadata.album || metadata.category || "miscellaneous");
        let artworkBlob: Blob | null = null;
        try {
          const artworkResponse = await fetch(artworkUrl);
          if (artworkResponse.ok) artworkBlob = await artworkResponse.blob();
        } catch {
          // artwork optional
        }

        const preparedBlob = await downloadPreparedAudio({
          audioUrl,
          title: metadata.title || "Unknown Title",
          artist: metadata.speaker || "Unknown Speaker",
          album: metadata.album || "Unknown Album",
          year: metadata.year || new Date().getFullYear().toString(),
          genre: metadata.genre || "Lecture",
          category: metadata.category || "Miscellaneous",
          thumbnail: metadata.thumbnail,
          artworkBlob,
          savePreparedKey: reviewId,
          onProgress: (event) => progressToast.updateFromEvent(event),
        });

        progressToast.dismiss();
        recordActivity({
          category: "queue",
          level: "success",
          title: "Audio processed",
          message: `${metadata.title} is ready to download or publish.`,
        });
        toast.success("Processing Complete", {
          description: `${metadata.title} is ready. Download locally or publish to enabled destinations.`,
          duration: 5000,
        });
        return preparedBlob;
      } catch (error) {
        progressToast.dismiss();
        const errorMsg = error instanceof Error ? error.message : "Unable to prepare audio.";
        recordActivity({
          category: "publish",
          level: "error",
          title: "Process failed",
          message: `${metadata.title}: ${errorMsg}`,
          notify: true,
          notificationCategory: "system",
          notificationTitle: "Process failed",
          notificationDescription: `${metadata.title}: ${errorMsg}`,
        });
        toast.error("Process Failed", {
          description: `${metadata.title}: ${errorMsg}`,
          duration: 8000,
        });
        return null;
      }
    },
    [recordActivity],
  );

  const handlePublishPrepared = useCallback(
    async (id: number | string, metadata: PendingMetadataDraft, audioUrl?: string) => {
      const reviewId = String(id);

      if (!publishDestinations.cloudDriveEnabled && !publishDestinations.podcastEnabled) {
        toast.error("Publishing Disabled", {
          description: "Turn on Dropbox or Captivate on the card to publish.",
          duration: 5000,
        });
        return false;
      }

      if (!audioUrl) {
        toast.error("Audio URL Missing", {
          description: "Cannot publish without a valid audio file.",
          duration: 6000,
        });
        return false;
      }

      const progressToast = showProgressToast(`Publishing ${metadata.title}`, {
        steps: createPreparePipelineSteps(),
      });
      progressToast.updateFromEvent({
        step: "download",
        status: "active",
        message: "Uploading prepared audio to enabled destinations…",
        percent: 80,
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
            preparedAudioKey: reviewId,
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
              fallback: "Unable to complete publishing.",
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
          publishDestinations.cloudDriveEnabled ? "Dropbox" : null,
          publishDestinations.podcastEnabled ? "Captivate" : null,
        ].filter(Boolean);

        recordActivity({
          category: "publish",
          level: "success",
          title: "Published successfully",
          message: `${metadata.title} sent to ${destinations.join(" and ")}.`,
        });

        progressToast.updateFromEvent({
          step: "download",
          status: "done",
          message: `Sent to ${destinations.join(" and ")}.`,
          percent: 100,
        });
        progressToast.dismiss();
        toast.success("Published Successfully", {
          description: `${metadata.title} was published to ${destinations.join(" and ")}.`,
          duration: 6000,
        });
        return true;
      } catch (error) {
        progressToast.dismiss();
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
    handlePrepareAudio,
    handlePublishPrepared,
    handleProcess,
    handleRetryPublish,
    handleDeletePublished,
    handleTogglePublishDestination,
  };
};