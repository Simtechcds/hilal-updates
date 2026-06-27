import { useCallback } from "react";
import { toast } from "@/components/ui/sonner";
import { showProgressToast } from "@/lib/progress-toast";
import { createPreparePipelineSteps } from "@/components/dashboard/ProgressToastContent";
import { downloadPreparedAudio } from "@/lib/prepare-audio-download";
import { getCategoryThumbnail } from "@/lib/constants";
import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";
import type { RecordActivityFn } from "@/hooks/use-app-activity"; // Assume we export this

export const usePrepareAudio = ({ recordActivity }: { recordActivity: any }) => {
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

  return { handlePrepareAudio };
};
