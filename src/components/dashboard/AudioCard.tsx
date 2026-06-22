import { AlertTriangle, Edit3, Music, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { STATUS_STYLES, getCategoryThumbnail } from "@/lib/constants";
import { StatusBadge } from "./StatusBadge";
import { AudioPreviewDialog } from "./AudioPreviewDialog";
import {
  MetadataGrid,
  MetadataEditForm,
  getMissingRequiredMetadataFields,
  type PendingMetadataDraft,
} from "./PendingMetadataDialog";
import { toast } from "@/components/ui/sonner";
import {
  buildMetadataFromAudioItem,
  resolveAudioBitrate,
} from "@/lib/queue-workflow";
import type { AudioItem } from "@/types/dashboard";

interface AudioCardProps extends Pick<
  AudioItem,
  "id" | "title" | "source" | "duration" | "size" | "detectedTime" | "audioUrl"
> {
  onIgnore?: (id: number | string) => void;
  onProcess?: (id: number | string, metadata?: PendingMetadataDraft) => void;
  autoProcess?: boolean;
}

const getPendingRibbonClass = (value: string) => {
  const normalized = value.toLowerCase();

  if (normalized.includes("jumuah")) return "border-emerald-700/20 bg-emerald-600/15 text-emerald-800";
  if (normalized.includes("morning")) return "border-orange-700/20 bg-orange-600/15 text-orange-800";
  if (normalized.includes("nikah")) return "border-rose-700/20 bg-rose-600/15 text-rose-800";
  if (normalized.includes("special")) return "border-blue-700/20 bg-blue-600/15 text-blue-800";
  if (normalized.includes("ramadaan") || normalized.includes("ramadan")) return "border-violet-700/20 bg-violet-600/15 text-violet-800";
  if (normalized.includes("taraweeh")) return "border-indigo-700/20 bg-indigo-600/15 text-indigo-800";
  return "border-amber-700/20 bg-amber-600/15 text-amber-800";
};

export const AudioCard = ({
  id,
  title,
  source,
  duration,
  size,
  detectedTime,
  audioUrl,
  onIgnore,
  onProcess,
  autoProcess = false,
}: AudioCardProps) => {
  const item = useMemo<AudioItem>(
    () => ({
      id,
      title,
      source,
      duration,
      size,
      detectedTime,
      status: "pending",
      audioUrl,
    }),
    [audioUrl, detectedTime, duration, id, size, source, title],
  );

  const [previewOpen, setPreviewOpen] = useState(false);
  const [isEditingMetadata, setIsEditingMetadata] = useState(false);
  const [draft, setDraft] = useState<PendingMetadataDraft>(() => buildMetadataFromAudioItem(item));
  const [savedDraft, setSavedDraft] = useState<PendingMetadataDraft>(() => buildMetadataFromAudioItem(item));

  useEffect(() => {
    const next = buildMetadataFromAudioItem(item);
    setDraft(next);
    setSavedDraft(next);
    setIsEditingMetadata(false);
  }, [item]);

  useEffect(() => {
    if (!audioUrl) return;

    let cancelled = false;

    void resolveAudioBitrate(audioUrl, size).then((bitrate) => {
      if (cancelled || !bitrate || bitrate === "Unknown") return;
      setDraft((current) => ({ ...current, bitrate }));
      setSavedDraft((current) => ({ ...current, bitrate }));
    });

    return () => {
      cancelled = true;
    };
  }, [audioUrl, size]);

  const displayTitle = draft.title || title;
  const missingFields = getMissingRequiredMetadataFields(draft);
  const missingCount = missingFields.length;
  const canSendToReview = !isEditingMetadata && missingCount === 0;
  const pendingRibbonClass = getPendingRibbonClass(draft.category || draft.album || "miscellaneous");
  const artworkUrl = draft.thumbnail || getCategoryThumbnail(draft.album || draft.category || "miscellaneous");
  const styles = STATUS_STYLES.pending;

  const handleIgnore = () => {
    if (onIgnore) {
      onIgnore(id);
      return;
    }
    toast.success("Ignored", { description: `${displayTitle} removed from queue.` });
  };

  const handleSendToReview = () => {
    if (isEditingMetadata) {
      toast.info("Save metadata first");
      return;
    }
    if (missingCount > 0) {
      toast.error("Complete required metadata", {
        description: `Required: ${missingFields.join(", ")}`,
      });
      return;
    }
    if (onProcess) {
      onProcess(id, draft);
      return;
    }
    toast.info("Send to process", { description: `Queueing ${displayTitle} for processing.` });
  };

  const handleSave = () => {
    setSavedDraft(draft);
    setIsEditingMetadata(false);
    const nextMissing = getMissingRequiredMetadataFields(draft);
    toast.success("Metadata updated", {
      description:
        nextMissing.length === 0
          ? `${draft.title} is ready to send to process.`
          : `${draft.title} still needs ${nextMissing.join(", ")}.`,
    });

    if (autoProcess && nextMissing.length === 0 && onProcess) {
      onProcess(id, draft);
    }
  };

  const handleCancel = () => {
    setDraft(savedDraft);
    setIsEditingMetadata(false);
  };

  return (
    <>
      <div className="glass-card !p-0 overflow-hidden">
        <div className="flex flex-row !gap-0">
          <div
            className={cn(
              "flex w-6 min-w-[24px] max-w-[24px] shrink-0 grow-0 items-center justify-center self-stretch !rounded-none !border-0 !p-0 !m-0",
              pendingRibbonClass,
            )}
          >
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] [writing-mode:vertical-rl] [transform:rotate(180deg)] whitespace-nowrap !p-0 !m-0">
              Needs metadata
            </span>
          </div>

          <div className="min-w-0 flex-1 flex flex-col border-l border-[#e0e0e0] pl-2 !pt-0 !pr-0 !pb-0">
            <div className="flex items-center gap-3 px-3 py-2.5">
              <div className={cn("shrink-0 rounded-xl p-2", styles.badge)}>
                <Music className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-foreground md:text-base break-words">
                  {displayTitle || "Untitled audio"}
                </h3>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {detectedTime}
                  {source ? ` · ${source}` : ""}
                </p>
              </div>
              <StatusBadge status="pending" className="shrink-0" />
            </div>

            <div className="flex border-y border-border/30">
              <div className="w-28 shrink-0 overflow-hidden border-r border-border/30">
                <img src={artworkUrl} alt="Artwork" className="aspect-square w-full object-cover" />
              </div>
              {isEditingMetadata ? (
                <MetadataEditForm
                  draft={draft}
                  onChange={setDraft}
                  onSave={handleSave}
                  onCancel={handleCancel}
                />
              ) : (
                <MetadataGrid draft={draft} className="min-w-0 flex-1" />
              )}
            </div>

            {!isEditingMetadata && (
              <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
                {missingCount > 0 && (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-red-600/30 bg-red-600/10 px-3 py-1 text-xs font-medium text-red-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {missingFields.join(", ")} missing
                  </div>
                )}
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    className="h-9 rounded-xl border-blue-600/30 bg-blue-600/10 px-4 text-xs font-semibold text-blue-700 hover:bg-blue-600/15"
                    onClick={() => setIsEditingMetadata(true)}
                  >
                    <Edit3 className="mr-1.5 h-3.5 w-3.5" />
                    Edit Metadata
                  </Button>
                  <Button
                    variant="outline"
                    className="h-9 rounded-xl border-red-600/30 bg-red-600/10 px-4 text-xs font-medium text-red-700 hover:bg-red-600/15"
                    onClick={handleIgnore}
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Ignore
                  </Button>
                  <Button
                    variant="outline"
                    className={cn(
                      "h-9 rounded-xl px-4 text-xs font-semibold",
                      canSendToReview
                        ? "border-green-600/30 bg-green-600/10 text-green-700 hover:bg-green-600/15"
                        : "border-border/30 text-muted-foreground opacity-60",
                    )}
                    onClick={handleSendToReview}
                    disabled={!canSendToReview}
                  >
                    Send to process →
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <AudioPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={displayTitle}
        audioUrl={audioUrl}
        source={source}
        duration={duration}
      />
    </>
  );
};
