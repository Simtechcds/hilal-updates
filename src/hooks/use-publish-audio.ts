import { useCallback, useState } from "react";
import { toast } from "@/components/ui/sonner";
import { apiFetch } from "@/lib/api-client";
import { showProgressToast } from "@/lib/progress-toast";
import { createPreparePipelineSteps } from "@/components/dashboard/ProgressToastContent";
import { getPublishWorkerErrorMessage, readJsonSafely } from "@/lib/publish-worker";
import type { PublishDestinationSettings } from "@/lib/publish-destinations";
import type { CloudDriveConfig, PodcastFeedConfig } from "@/lib/publish-config";
import type { PublishRecord } from "@/lib/publish-history";
import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";
import type { RecordActivityFn } from "@/hooks/use-app-activity";
import type { ReviewQueueItem } from "@/lib/queue-workflow";
import { getCategoryThumbnail } from "@/lib/constants";

export const usePublishAudio = ({
  publishDestinations,
  cloudDriveConfig,
  podcastFeedConfig,
  setPublishedItems,
  setReviewItems,
  persistPublishHistory,
  recordActivity,
}: {
  publishDestinations: PublishDestinationSettings;
  cloudDriveConfig: CloudDriveConfig;
  podcastFeedConfig: PodcastFeedConfig;
  setPublishedItems: React.Dispatch<React.SetStateAction<PublishRecord[]>>;
  setReviewItems: React.Dispatch<React.SetStateAction<ReviewQueueItem[]>>;
  persistPublishHistory: (items: PublishRecord[]) => void;
  recordActivity: RecordActivityFn;
}) => {
  const [retryingPublishId, setRetryingPublishId] = useState<string | null>(null);

  /** Shared helper — builds and sends a local-publish API request. */
  const sendPublishRequest = useCallback(
    async (
      reviewItemId: string,
      metadata: PendingMetadataDraft,
      audioUrl: string,
      destinations: PublishDestinationSettings,
    ) => {
      const response = await apiFetch("/api/local-publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewItemId,
          metadata,
          audioUrl,
          preparedAudioKey: reviewItemId,
          destinations,
          cloudDriveConfig,
          podcastFeedConfig,
        }),
      });

      const { payload, text } = await readJsonSafely(response);
      const typedPayload = payload as {
        ok?: boolean;
        error?: string;
        errorMessage?: string;
        records?: PublishRecord[];
      } | null;

      if (!response.ok || !typedPayload?.ok || !typedPayload.records) {
        throw new Error(
          getPublishWorkerErrorMessage({
            response,
            text: typedPayload?.errorMessage || typedPayload?.error || text,
            fallback: "Unable to complete publishing.",
          }),
        );
      }

      return typedPayload.records;
    },
    [cloudDriveConfig, podcastFeedConfig],
  );

  const handlePublishPrepared = useCallback(
    async (
      id: number | string,
      metadata: PendingMetadataDraft,
      audioUrl?: string,
      options?: { keepInReview?: boolean },
    ) => {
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

      const isKhatani = reviewId.endsWith("-khatani");
      const badge = isKhatani ? "Khatani" : "iHilal";

      const progressToast = showProgressToast(`Publishing ${metadata.title}`, {
        steps: createPreparePipelineSteps(),
        badge,
        thumbnail: metadata.thumbnail || getCategoryThumbnail(metadata.album || metadata.category || "miscellaneous"),
      });
      progressToast.updateFromEvent({
        step: "download",
        status: "active",
        message: `Uploading ${badge} audio to Dropbox / Captivate…`,
        percent: 80,
      });

      try {
        const records = await sendPublishRequest(reviewId, metadata, audioUrl, publishDestinations);

        setPublishedItems((prev) => {
          const updated = [...records, ...prev];
          persistPublishHistory(updated);
          return updated;
        });

        // Dual publish: keep the card until both Hilal + Khatani finishes.
        if (!options?.keepInReview) {
          const baseReviewId = reviewId.endsWith("-khatani")
            ? reviewId.slice(0, -"-khatani".length)
            : reviewId;
          setReviewItems((prev) =>
            prev.filter((item) => String(item.id ?? item.title) !== baseReviewId),
          );
        }

        const destinations = [
          publishDestinations.cloudDriveEnabled ? "Dropbox" : null,
          publishDestinations.podcastEnabled ? "Captivate" : null,
        ].filter(Boolean);

        const anyOk = records.some((r) => r.status === "published" || r.status === "dry-run" || r.status === "queued");
        const anyFailed = records.some((r) => r.status === "failed");

        progressToast.updateFromEvent({
          step: "download",
          status: anyOk ? "done" : "error",
          message: anyOk
            ? `${badge}: sent to ${destinations.join(" and ") || "destinations"}.`
            : `${badge}: publish did not complete.`,
          percent: 100,
        });
        progressToast.dismiss();

        if (!anyOk) {
          const errMsg =
            records.map((r) => r.errorMessage).filter(Boolean).join(" · ") ||
            "Dropbox/Captivate did not accept the upload. Check Settings credentials.";
          recordActivity({
            category: "publish",
            level: "error",
            title: `${badge} publish failed`,
            message: `${metadata.title}: ${errMsg}`,
            notify: true,
            notificationCategory: "system",
            notificationTitle: `${badge} publish failed`,
            notificationDescription: `${metadata.title}: ${errMsg}`,
          });
          toast.error(`${badge} publish failed`, {
            description: `${metadata.title}: ${errMsg}`,
            duration: 9000,
          });
          return false;
        }

        recordActivity({
          category: "publish",
          level: anyFailed ? "warning" : "success",
          title: anyFailed ? `${badge} partially published` : `${badge} published`,
          message: `${metadata.title} (${badge}) sent to ${destinations.join(" and ")}.`,
        });
        toast.success(anyFailed ? `${badge} published with errors` : `${badge} published`, {
          description: anyFailed
            ? `${metadata.title} → check Published for failed destinations.`
            : `${metadata.title} → ${destinations.join(" and ")}. Open Published to confirm.`,
          duration: 7000,
        });
        return true;
      } catch (error) {
        progressToast.dismiss();
        const errorMsg = error instanceof Error ? error.message : "Unable to reach the local publish worker.";
        recordActivity({
          category: "publish",
          level: "error",
          title: `${badge} publish failed`,
          message: `${metadata.title}: ${errorMsg}`,
          notify: true,
          notificationCategory: "system",
          notificationTitle: `${badge} publish failed`,
          notificationDescription: `${metadata.title}: ${errorMsg}`,
        });
        toast.error(`${badge} publish failed`, {
          description: `${metadata.title}: ${errorMsg}`,
          duration: 8000,
        });
        return false;
      }
    },
    [publishDestinations, recordActivity, persistPublishHistory, setPublishedItems, setReviewItems, sendPublishRequest],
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
        const response = await apiFetch("/api/delete-published-record", {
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
        const retryDestinations: PublishDestinationSettings = {
          cloudDriveEnabled: item.destination === "cloudDrive",
          podcastEnabled: item.destination === "podcast",
        };

        const metadata: PendingMetadataDraft = {
          title: item.title ?? "",
          speaker: item.speaker ?? "",
          category: item.category ?? "",
          album: item.album ?? "",
          year: item.year ?? "",
          genre: item.genre ?? "",
          bitrate: "",
          thumbnail: item.thumbnail,
        };

        const records = await sendPublishRequest(
          item.reviewItemId ?? item.id,
          metadata,
          item.audioUrl ?? "",
          retryDestinations,
        );

        const replacement =
          records.find((record) => record.destination === item.destination) ?? records[0];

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
    [sendPublishRequest, recordActivity, persistPublishHistory, setPublishedItems],
  );

  return { handlePublishPrepared, handleDeletePublished, handleRetryPublish, retryingPublishId };
};
