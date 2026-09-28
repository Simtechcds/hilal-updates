import { AlertTriangle, Edit3, Music, Repeat, Trash2 } from "lucide-react";
import { memo, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { STATUS_STYLES, getCategoryThumbnail } from "@/lib/constants";
import { shouldShowShubguzariSaturdayToggle } from "@/lib/audio-utils";
import { StatusBadge } from "./StatusBadge";
import {
  MetadataGrid,
  MetadataEditForm,
  getMissingRequiredMetadataFields,
  type PendingMetadataDraft,
} from "./PendingMetadataDialog";
import { toast } from "@/components/ui/sonner";
import {
  buildMetadataFromAudioItem,
  DEFAULT_OUTPUT_BITRATE,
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
  if (normalized.includes("shubguz") || normalized.includes("after asr") || normalized.includes("after asar") || normalized.includes("after maghrib") || normalized.includes("hayatus") || normalized.includes("saturday") || normalized.includes("fajr")) {
    return "border-amber-700/25 bg-amber-500/20 text-amber-900 font-semibold";
  }
  if (normalized.includes("nikah")) return "border-rose-700/20 bg-rose-600/15 text-rose-800";
  if (normalized.includes("special")) return "border-blue-700/20 bg-blue-600/15 text-blue-800";
  if (normalized.includes("ramadaan") || normalized.includes("ramadan")) return "border-violet-700/20 bg-violet-600/15 text-violet-800";
  if (normalized.includes("taraweeh")) return "border-indigo-700/20 bg-indigo-600/15 text-indigo-800";
  return "border-amber-700/20 bg-amber-600/15 text-amber-800";
};

export const AudioCard = memo(function AudioCard({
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
}: AudioCardProps) {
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

  const [isEditingMetadata, setIsEditingMetadata] = useState(false);
  const [draft, setDraft] = useState<PendingMetadataDraft>(() => buildMetadataFromAudioItem(item));
  const [savedDraft, setSavedDraft] = useState<PendingMetadataDraft>(() => buildMetadataFromAudioItem(item));

  useEffect(() => {
    const next = buildMetadataFromAudioItem(item);
    setDraft(next);
    setSavedDraft(next);
    setIsEditingMetadata(false);
  }, [item]);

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
    const readyDraft = { ...draft, bitrate: draft.bitrate || DEFAULT_OUTPUT_BITRATE };
    if (onProcess) {
      onProcess(id, readyDraft);
      return;
    }
    toast.info("Send to process", { description: `Queueing ${displayTitle} for processing.` });
  };

  const handleSave = () => {
    const nextDraft = { ...draft, bitrate: draft.bitrate || DEFAULT_OUTPUT_BITRATE };
    setDraft(nextDraft);
    setSavedDraft(nextDraft);
    setIsEditingMetadata(false);
    const nextMissing = getMissingRequiredMetadataFields(nextDraft);
    toast.success("Metadata updated", {
      description:
        nextMissing.length === 0
          ? `${draft.title} is ready to send to process.`
          : `${draft.title} still needs ${nextMissing.join(", ")}.`,
    });

    if (autoProcess && nextMissing.length === 0 && onProcess) {
      onProcess(id, nextDraft);
    }
  };

  const handleCancel = () => {
    setDraft(savedDraft);
    setIsEditingMetadata(false);
  };

  const handleQuickSetSpeaker = (spk: string) => {
    const nextDraft = {
      ...draft,
      speaker: spk,
      bitrate: draft.bitrate || DEFAULT_OUTPUT_BITRATE,
    };
    setDraft(nextDraft);
    setSavedDraft(nextDraft);
    const nextMissing = getMissingRequiredMetadataFields(nextDraft);
    toast.success(`Set speaker to "${spk}"`, {
      description: nextMissing.length === 0 ? "Metadata is now complete!" : `Still needs ${nextMissing.join(", ")}.`,
    });
    if (autoProcess && nextMissing.length === 0 && onProcess) {
      onProcess(id, nextDraft);
    }
  };

  const handleQuickSetCategory = (cat: string) => {
    const thumbnail = getCategoryThumbnail(cat);
    const nextDraft = {
      ...draft,
      category: cat,
      album: cat,
      thumbnail,
      bitrate: draft.bitrate || DEFAULT_OUTPUT_BITRATE,
    };
    setDraft(nextDraft);
    setSavedDraft(nextDraft);
    const nextMissing = getMissingRequiredMetadataFields(nextDraft);
    toast.success(`Set category to "${cat}"`, {
      description: nextMissing.length === 0 ? "Metadata is now complete!" : `Still needs ${nextMissing.join(", ")}.`,
    });
    if (autoProcess && nextMissing.length === 0 && onProcess) {
      onProcess(id, nextDraft);
    }
  };

  const QUICK_SPEAKERS = ["Moulana Zahir Karim", "Mufti Yusuf Desai", "Moulana A.S Khatani", "Moulana Ilyas Patel"];
  const QUICK_CATEGORIES = ["Special", "After Asr", "After Maghrib", "Jumuah", "Morning", "Shubguzari"];

  return (
      <div className="glass-card !p-0 overflow-hidden queue-card-contain">
        <div className="flex flex-row !gap-0">
          <div
            className={cn(
              "flex w-6 min-w-[24px] max-w-[24px] shrink-0 grow-0 items-center justify-center self-stretch !rounded-none !border-0 !p-0 !m-0",
              pendingRibbonClass,
            )}
          >
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] [writing-mode:vertical-rl] [transform:rotate(180deg)] whitespace-nowrap !p-0 !m-0">
              Needs Metadata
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
              {shouldShowShubguzariSaturdayToggle({
                title: `${draft.title || title || ""} ${source || ""}`,
                category: draft.category || "",
              }) && (
                <button
                  type="button"
                  onClick={() => {
                    const nextCat = draft.category === "Saturday Morning" ? "Morning" : "Saturday Morning";
                    handleQuickSetCategory(nextCat);
                    toast.success(`Switched program to ${nextCat === "Saturday Morning" ? "Saturday Morning (Shubguzari Fajr)" : "Normal Morning Program"}`);
                  }}
                  className="shrink-0 inline-flex items-center gap-1 rounded-full border border-purple-600/40 bg-purple-600/15 px-2.5 py-1 text-xs font-semibold text-purple-900 hover:bg-purple-600/25 transition-all shadow-xs"
                  title="Click to toggle between Saturday Morning (Shubguzari Fajr) and Normal Morning Program"
                >
                  <Repeat className="h-3 w-3 text-purple-700" />
                  {draft.category === "Saturday Morning"
                    ? "⇄ Switch to Normal Morning"
                    : "⇄ Switch to Shubguzari Saturday"}
                </button>
              )}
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
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-red-600/30 bg-red-600/10 px-3 py-1 text-xs font-medium text-red-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {missingFields.join(", ")} missing
                    </div>

                    {/* Smart 1-click Quick Tag Chips */}
                    {!draft.speaker && (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[11px] font-semibold text-muted-foreground">Speaker:</span>
                        {QUICK_SPEAKERS.map((spk) => (
                          <button
                            key={spk}
                            type="button"
                            onClick={() => handleQuickSetSpeaker(spk)}
                            className="inline-flex items-center rounded-lg border border-emerald-600/30 bg-emerald-600/10 px-2 py-0.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-600/20 active:scale-95 transition-all duration-150 shadow-xs hover:shadow-emerald-500/10"
                          >
                            + {spk.replace(/^(Moulana|Mufti)\s+/, "")}
                          </button>
                        ))}
                      </div>
                    )}

                    {!draft.category && (
                      <div className="flex flex-wrap items-center gap-1">
                        <span className="text-[11px] font-semibold text-muted-foreground">Category:</span>
                        {QUICK_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => handleQuickSetCategory(cat)}
                            className="inline-flex items-center rounded-lg border border-blue-600/30 bg-blue-600/10 px-2 py-0.5 text-[11px] font-medium text-blue-800 hover:bg-blue-600/20 active:scale-95 transition-all duration-150 shadow-xs hover:shadow-blue-500/10"
                          >
                            + {cat}
                          </button>
                        ))}
                      </div>
                    )}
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
                        : "border border-emerald-700/35 bg-emerald-700/10 text-emerald-900 cursor-not-allowed",
                    )}
                    onClick={handleSendToReview}
                    disabled={!canSendToReview}
                  >
                    {canSendToReview ? "Send to process →" : "Complete metadata"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

  );
});
