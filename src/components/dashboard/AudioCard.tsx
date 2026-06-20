import { AlertTriangle, Clock, Edit3, Eye, FolderOpen, HardDrive, Music, Play, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { STATUS_STYLES, getCategoryThumbnail } from "@/lib/constants";
import { BUTTON_STYLES } from "@/lib/button-styles";
import { StatusBadge } from "./StatusBadge";
import { AudioPreviewDialog } from "./AudioPreviewDialog";
import {
  MetadataGrid,
  MetadataEditForm,
  getMissingRequiredMetadataFields,
  type PendingMetadataDraft,
} from "./PendingMetadataDialog";
import { toast } from "@/components/ui/sonner";
import { detectAudioBitrate, parseAudioTitle } from "@/lib/audio-utils";
import type { AudioStatus } from "@/types/dashboard";

interface AudioCardProps {
  id: number | string;
  title: string;
  source: string;
  duration: string;
  size: string;
  detectedTime: string;
  status: AudioStatus;
  progress?: number;
  processingStep?: string;
  audioUrl?: string;
  onIgnore?: (id: number | string) => void;
  onPreview?: (id: number | string) => void;
  onProcess?: (id: number | string, metadata?: PendingMetadataDraft) => void;
  autoProcess?: boolean;
}

const buildPendingMetadata = (title: string, _source: string, detectedTime: string): PendingMetadataDraft => {
  const { cleanTitle, speaker, category, year: parsedYear } = parseAudioTitle(title);
  const year = parsedYear || (detectedTime.match(/\b(20\d{2})\b/)?.[1] ?? new Date().getFullYear().toString());
  return {
    title: cleanTitle,
    speaker,
    category,
    album: category,
    year,
    genre: "Lecture",
    bitrate: "",
    thumbnail: getCategoryThumbnail(category),
  };
};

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
  status,
  progress,
  processingStep,
  audioUrl,
  onIgnore,
  onPreview,
  onProcess,
  autoProcess = false,
}: AudioCardProps) => {
  const styles = STATUS_STYLES[status];
  const isPending = status === "pending";
  const [previewOpen, setPreviewOpen] = useState(false);
  const [isEditingMetadata, setIsEditingMetadata] = useState(false);
  const [draft, setDraft] = useState<PendingMetadataDraft>(() =>
    buildPendingMetadata(title, source, detectedTime),
  );
  const [savedDraft, setSavedDraft] = useState<PendingMetadataDraft>(() =>
    buildPendingMetadata(title, source, detectedTime),
  );

  useEffect(() => {
    if (!isPending) return;
    const next = buildPendingMetadata(title, source, detectedTime);
    setDraft(next);
    setSavedDraft(next);
    setIsEditingMetadata(false);
  }, [detectedTime, isPending, source, title]);

  // Auto-detect bitrate from audio file when item is added to pending
  useEffect(() => {
    if (!isPending || !audioUrl) return;
    let cancelled = false;

    const updateBitrate = (value: string) => {
      if (cancelled) return;
      setDraft((d) => ({ ...d, bitrate: value }));
      setSavedDraft((d) => ({ ...d, bitrate: value }));
    };

    // Strategy 1: Try MP3 header parsing via fetch
    detectAudioBitrate(audioUrl).then((kbps) => {
      if (cancelled) return;
      if (kbps !== "Unknown") {
        updateBitrate(kbps);
        return;
      }

      // Strategy 2: Use Audio element to get real duration, then estimate from file size
      const audio = new Audio();
      audio.preload = "metadata";

      const onMeta = () => {
        if (cancelled) return;
        const realDuration = audio.duration;
        if (!realDuration || !isFinite(realDuration)) return;

        // Try size from props first
        const sizeMatch = size.match(/([\d.]+)\s*(KB|MB|GB)/i);
        if (sizeMatch) {
          const bytes =
            parseFloat(sizeMatch[1]) *
            (sizeMatch[2].toUpperCase() === "GB" ? 1024 ** 3 :
             sizeMatch[2].toUpperCase() === "MB" ? 1024 ** 2 : 1024);
          const kbpsEst = Math.round((bytes * 8) / realDuration / 1000);
          const standards = [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
          const nearest = standards.reduce((a, b) => Math.abs(b - kbpsEst) < Math.abs(a - kbpsEst) ? b : a);
          updateBitrate(`~${nearest}kbps`);
          return;
        }

        // Strategy 3: Fetch Content-Length header and compute
        fetch(audioUrl, { method: "HEAD" }).then((res) => {
          if (cancelled) return;
          const cl = res.headers.get("content-length");
          if (cl) {
            const bytes = parseInt(cl, 10);
            const kbpsEst = Math.round((bytes * 8) / realDuration / 1000);
            const standards = [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
            const nearest = standards.reduce((a, b) => Math.abs(b - kbpsEst) < Math.abs(a - kbpsEst) ? b : a);
            updateBitrate(`~${nearest}kbps`);
          }
        }).catch(() => {});
      };

      audio.addEventListener("loadedmetadata", onMeta, { once: true });
      audio.src = audioUrl;
    });

    return () => { cancelled = true; };
  }, [isPending, audioUrl, size, duration]);

  const displayTitle = isPending ? draft.title || title : title;
  const missingFields = isPending ? getMissingRequiredMetadataFields(draft) : [];
  const missingCount = missingFields.length;
  const canProcess = isPending && !isEditingMetadata && missingCount === 0;
  const pendingRibbonClass = getPendingRibbonClass(draft.category || draft.album || "miscellaneous");

  const handleIgnore = () => {
    if (onIgnore) {
      onIgnore(id);
    } else {
      toast.success("Ignored", { description: `${displayTitle} removed from queue.` });
    }
  };

  const handleProcess = () => {
    if (isPending && isEditingMetadata) {
      toast.info("Save metadata first");
      return;
    }
    if (isPending && missingCount > 0) {
      toast.error("Complete required metadata", {
        description: `Required: ${missingFields.join(", ")}`,
      });
      return;
    }
    if (onProcess) {
      onProcess(id, isPending ? draft : undefined);
    } else {
      toast.info("Processing", { description: `Starting: ${displayTitle}` });
    }
  };

  const handleSave = () => {
    setSavedDraft(draft);
    setIsEditingMetadata(false);
    const nextMissing = getMissingRequiredMetadataFields(draft);
    toast.success("Metadata updated", {
      description:
        nextMissing.length === 0
          ? `${draft.title} is ready to send to review.`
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

  const artworkUrl = draft.thumbnail || getCategoryThumbnail(draft.album || draft.category || "miscellaneous");

  // ── Pending card ──────────────────────────────────────────────────────────
  if (isPending) {
    return (
      <>
        <div className="glass-card !p-0 overflow-hidden">
          <div className="flex flex-row !gap-0">
            {/* Ribbon — edge to edge, 24px fixed */}
            <div className={cn("flex w-6 min-w-[24px] max-w-[24px] shrink-0 grow-0 items-center justify-center self-stretch !rounded-none !border-0 !p-0 !m-0", pendingRibbonClass)}>
              <span className="text-[10px] font-semibold uppercase tracking-[0.12em] [writing-mode:vertical-rl] [transform:rotate(180deg)] whitespace-nowrap !p-0 !m-0">
                Needs metadata
              </span>
            </div>

            {/* Body */}
            <div className="min-w-0 flex-1 flex flex-col border-l border-[#e0e0e0] pl-2 !pt-0 !pr-0 !pb-0">

              {/* Row 1: title */}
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
                <StatusBadge status={status} className="shrink-0" />
              </div>

              {/* Row 2: thumbnail + metadata grid */}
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

              {/* Row 3: actions */}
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
                        canProcess
                          ? "border-green-600/30 bg-green-600/10 text-green-700 hover:bg-green-600/15"
                          : "border-border/30 text-muted-foreground opacity-60",
                      )}
                      onClick={handleProcess}
                      disabled={!canProcess}
                    >
                      Send to review →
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
  }

  // ── Processing / other states card (compact) ─────────────────────────────
  return (
    <>
      <div className="glass-card group">
        <div className="flex items-start gap-3 sm:gap-4">
          <div className={cn("shrink-0 rounded-xl p-2.5 sm:p-3", styles.badge)}>
            <Music className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="mb-1.5 flex items-start justify-between gap-2 sm:mb-2 sm:gap-3">
              <h3 className="line-clamp-2 text-sm font-medium text-foreground sm:text-base sm:truncate">
                {displayTitle}
              </h3>
              <StatusBadge status={status} className="shrink-0" />
            </div>

            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground sm:mb-3 sm:gap-x-4 sm:gap-y-1 sm:text-sm">
              <span className="flex items-center gap-1">
                <FolderOpen className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span className="truncate max-w-[100px] sm:max-w-none">{source}</span>
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                {duration}
              </span>
              <span className="hidden sm:flex items-center gap-1">
                <HardDrive className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                {size}
              </span>
            </div>

            {status === "processing" && progress !== undefined ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-blue-800">{processingStep ?? "Processing..."}</span>
                  <span className="font-semibold text-blue-800">{Math.round(progress)}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-blue-700 transition-all duration-500 ease-out"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Pipeline report: {processingStep ?? "Processing..."}
                </p>
              </div>
            ) : (
              <>
                <p className="mb-2 text-[11px] text-muted-foreground sm:mb-3 sm:text-xs">
                  Detected {detectedTime}
                </p>
                <div className="flex flex-wrap gap-1.5 sm:gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className={cn("rounded-lg gap-1 sm:gap-1.5 h-8 sm:h-9 text-xs sm:text-sm px-2.5 sm:px-3", BUTTON_STYLES.softSlate)}
                    onClick={() => { if (onPreview) onPreview(id); setPreviewOpen(true); }}
                  >
                    <Eye className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    Preview
                  </Button>
                  <Button
                    size="sm"
                    className={cn("rounded-lg gap-1 sm:gap-1.5 h-8 sm:h-9 text-xs sm:text-sm px-2.5 sm:px-3", BUTTON_STYLES.polishedPrimary)}
                    onClick={handleProcess}
                  >
                    <Play className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    {status === "review" ? "Approve" : "Play"}
                  </Button>
                </div>
              </>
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
