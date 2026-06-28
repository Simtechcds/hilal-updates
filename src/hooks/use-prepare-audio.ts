import { useCallback, useRef } from "react";
import { toast } from "@/components/ui/sonner";
import { showProgressToast } from "@/lib/progress-toast";
import { createPreparePipelineSteps } from "@/components/dashboard/ProgressToastContent";
import { downloadPreparedAudio } from "@/lib/prepare-audio-download";
import { getCategoryThumbnail } from "@/lib/constants";
import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";
import type { RecordActivityFn } from "@/hooks/use-app-activity"; // Assume we export this

export const usePrepareAudio = ({ recordActivity }: { recordActivity: any }) => {
  const abortControllersRef = useRef<Map<string, AbortController>>(new Map());

  const cancelPrepareAudio = useCallback((id: string) => {
    const controller = abortControllersRef.current.get(id);
    if (controller) {
      controller.abort();
      abortControllersRef.current.delete(id);
    }
  }, []);

  const cancelAll = useCallback(() => {
    abortControllersRef.current.forEach((controller) => controller.abort());
    abortControllersRef.current.clear();
  }, []);

  const handlePrepareAudio = useCallback(
    async (id: number | string, metadata: PendingMetadataDraft, audioUrl?: string) => {
      const reviewId = String(id);
      const isKhatani = reviewId.endsWith("-khatani");
      const badge = isKhatani ? "Khatani" : "iHilal";

      if (!audioUrl) {
        toast.error("Audio URL Missing", {
          description: "Cannot process without a valid audio file. Please scan for real audio from configured sources.",
          duration: 6000,
        });
        return null;
      }

      // Create abort controller for this request
      const abortController = new AbortController();
      abortControllersRef.current.set(reviewId, abortController);

      const progressToast = showProgressToast(`Processing ${metadata.title}`, {
        steps: createPreparePipelineSteps(),
        badge,
        thumbnail: metadata.thumbnail || getCategoryThumbnail(metadata.album || metadata.category || "miscellaneous"),
        onCancel: () => {
          abortController.abort();
          progressToast.dismiss();
          abortControllersRef.current.delete(reviewId);
          toast.info("Cancelled", {
            description: `${badge}: ${metadata.title} processing was cancelled.`,
            duration: 4000,
          });
        },
      });

      try {
        const artworkUrl = metadata.thumbnail || getCategoryThumbnail(metadata.album || metadata.category || "miscellaneous");
        let artworkBlob: Blob | null = null;
        try {
          const artworkResponse = await fetch(artworkUrl, { signal: abortController.signal });
          if (artworkResponse.ok) artworkBlob = await artworkResponse.blob();
        } catch (err) {
          if (abortController.signal.aborted) throw new DOMException("Aborted", "AbortError");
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
          signal: abortController.signal,
        });

        progressToast.dismiss();
        abortControllersRef.current.delete(reviewId);
        recordActivity({
          category: "queue",
          level: "success",
          title: "Audio processed",
          message: `${badge}: ${metadata.title} is ready to download or publish.`,
        });
        toast.success(`${badge} Processing Complete`, {
          description: `${metadata.title} is ready. Download locally or publish to enabled destinations.`,
          duration: 5000,
        });
        return preparedBlob;
      } catch (error) {
        progressToast.dismiss();
        abortControllersRef.current.delete(reviewId);

        // Don't show error for user-initiated cancellations
        if (error instanceof DOMException && error.name === "AbortError") {
          return null;
        }

        const errorMsg = error instanceof Error ? error.message : "Unable to prepare audio.";
        recordActivity({
          category: "publish",
          level: "error",
          title: "Process failed",
          message: `${badge}: ${metadata.title}: ${errorMsg}`,
          notify: true,
          notificationCategory: "system",
          notificationTitle: "Process failed",
          notificationDescription: `${metadata.title}: ${errorMsg}`,
        });
        toast.error(`${badge} Process Failed`, {
          description: `${metadata.title}: ${errorMsg}`,
          duration: 8000,
        });
        return null;
      }
    },
    [recordActivity],
  );

  return { handlePrepareAudio, cancelPrepareAudio, cancelAll };
};
