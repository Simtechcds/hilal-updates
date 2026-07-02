import { useState, useRef, useEffect, useMemo } from "react";
import {
  Cog,
  XCircle,
  AlertTriangle,
  Loader2,
  Music,
  Edit3,
  Download,
  CheckCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ReviewAudioPlayer } from "./ReviewAudioPlayer";
import { ReviewMetadataPanel } from "./ReviewMetadataPanel";
import {
  getMissingRequiredMetadataFields,
  type PendingMetadataDraft,
} from "./PendingMetadataDialog";
import { toast } from "@/components/ui/sonner";
import { getCategoryThumbnail } from "@/lib/constants";
import { DEFAULT_OUTPUT_BITRATE } from "@/lib/queue-workflow";
import { getProxiedAudioUrl } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { ReviewCardShortcutActions } from "@/hooks/use-review-keyboard-shortcuts";

interface ReviewCardProps {
  title: string;
  artist: string;
  album: string;
  category?: string;
  year: string;
  genre: string;
  duration: string;
  bitrate: string;
  thumbnail?: string;
  audioUrl?: string;
  id?: string | number;
  onReject?: (id: string | number) => void;
  onMetadataChange?: (id: string | number, metadata: PendingMetadataDraft) => void;
  onPrepareAudio?: (
    id: string | number,
    metadata: PendingMetadataDraft,
    audioUrl?: string,
  ) => Promise<Blob | null>;
  onPublishPrepared?: (
    id: string | number,
    metadata: PendingMetadataDraft,
    audioUrl?: string,
  ) => Promise<boolean>;
  publishDestinations?: {
    cloudDriveEnabled: boolean;
    podcastEnabled: boolean;
  };
  onToggleDestination?: (destination: "podcastEnabled" | "cloudDriveEnabled") => void;
  focused?: boolean;
  onBindShortcutActions?: (actions: ReviewCardShortcutActions | null) => void;
}

/** Khatani category → thumbnail mapping. Module-level constant — not recreated on every render. */
const KHATANI_THUMB_MAP: Record<string, string> = {
  "jumuah":       "/audio/khatani_webp/01katJumuah.webp",
  "fajr advices": "/audio/khatani_webp/02katFajr Advices.webp",
  "ramadaan":     "/audio/khatani_webp/03katRamadaan.webp",
  "special":      "/audio/khatani_webp/04katSpecial.webp",
  "ijtima":       "/audio/khatani_webp/05katIjtima.webp",
  "exclusive":    "/audio/khatani_webp/06katExclusive.webp",
};

const getKhataniThumb = (category: string): string =>
  KHATANI_THUMB_MAP[String(category).trim().toLowerCase()] ??
  "/audio/khatani_webp/01katJumuah.webp";

const getReviewRibbonClass = (value: string) => {
  const normalized = value.toLowerCase();

  if (normalized.includes("jumuah")) return "bg-emerald-600/15 text-emerald-800 border-emerald-600/20";
  if (normalized.includes("morning")) return "bg-orange-600/15 text-orange-800 border-orange-600/20";
  if (normalized.includes("nikah")) return "bg-rose-600/15 text-rose-800 border-rose-600/20";
  if (normalized.includes("special")) return "bg-blue-600/15 text-blue-800 border-blue-600/20";
  if (normalized.includes("ramadaan") || normalized.includes("ramadan")) return "bg-violet-600/15 text-violet-800 border-violet-600/20";
  if (normalized.includes("taraweeh")) return "bg-indigo-600/15 text-indigo-800 border-indigo-600/20";
  return "bg-slate-600/15 text-slate-700 border-slate-500/20";
};

const draftsMatch = (left: PendingMetadataDraft, right: PendingMetadataDraft) =>
  left.title === right.title &&
  left.speaker === right.speaker &&
  left.category === right.category &&
  left.album === right.album &&
  left.year === right.year &&
  left.genre === right.genre &&
  left.bitrate === right.bitrate &&
  left.thumbnail === right.thumbnail;

export const ReviewCard = ({
  title,
  artist,
  album,
  category,
  year,
  genre,
  duration,
  bitrate,
  thumbnail,
  audioUrl,
  id,
  onReject,
  onMetadataChange,
  onPrepareAudio,
  onPublishPrepared,
  publishDestinations = { cloudDriveEnabled: false, podcastEnabled: false },
  onToggleDestination,
  focused = false,
  onBindShortcutActions,
}: ReviewCardProps) => {
  const [isEditingMetadata, setIsEditingMetadata] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [preparedBlob, setPreparedBlob] = useState<Blob | null>(null);
  const [preparedKhataniBlob, setPreparedKhataniBlob] = useState<Blob | null>(null);
  const [preparedForDraft, setPreparedForDraft] = useState<PendingMetadataDraft | null>(null);
  const [activeKhataniTab, setActiveKhataniTab] = useState<"hilal" | "khatani">("hilal");
  const makeDraft = (): PendingMetadataDraft => ({
    title,
    speaker: artist,
    category: category || album || "Miscellaneous",
    album: album || category || "Miscellaneous",
    year,
    genre,
    bitrate: bitrate || DEFAULT_OUTPUT_BITRATE,
    thumbnail: thumbnail || getCategoryThumbnail(category || album || "miscellaneous"),
  });

  const [draft, setDraft] = useState<PendingMetadataDraft>(makeDraft);
  const [savedDraft, setSavedDraft] = useState<PendingMetadataDraft>(makeDraft);
  const [khataniDraft, setKhataniDraft] = useState<PendingMetadataDraft | null>(null);
  const [savedKhataniDraft, setSavedKhataniDraft] = useState<PendingMetadataDraft | null>(null);

  const speakerLower = String(draft.speaker || "").trim().toLowerCase();
  const isKhatani = speakerLower.includes("khatani");

  useEffect(() => {
    if (!isKhatani) {
      setKhataniDraft(null);
      return;
    }
    
    fetch("/audio/khatani_json.json")
      .then((res) => res.json())
      .then((data) => {
        const metaCat = String(draft.category || "").trim().toLowerCase();
        const metaAlb = String(draft.album || "").trim().toLowerCase();
        let match = data.find((k: any) => {
          const c = String(k.Category || "").trim().toLowerCase();
          const a = String(k.Albums || "").trim().toLowerCase();
          return (c && c === metaCat) || (a && a === metaAlb);
        });
        
        // Fallback so the dual card UI remains visible even if category is "Miscellaneous"
        if (!match && data.length > 0) {
          match = data[0];
        }

        if (match) {
          const kd: PendingMetadataDraft = {
            title: draft.title,
            speaker: draft.speaker,
            year: draft.year,
            genre: draft.genre,
            bitrate: draft.bitrate,
            category: match.Category,
            album: match.Albums,
            thumbnail: getKhataniThumb(match.Category),
          };
          setKhataniDraft(kd);
          setSavedKhataniDraft(kd);
        } else {
          setKhataniDraft(null);
          setSavedKhataniDraft(null);
        }
      })
      .catch((err) => {
        console.error("Failed to load khatani_json:", err);
        setKhataniDraft(null);
      });
  }, [isKhatani, draft.category, draft.album]);

  useEffect(() => {
    const next = makeDraft();
    setDraft(next);
    setSavedDraft(next);
    setIsEditingMetadata(false);
    setPreparedBlob(null);
    setPreparedKhataniBlob(null);
    setPreparedForDraft(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [album, artist, bitrate, category, genre, thumbnail, title, year]);

  useEffect(() => {
    if (preparedForDraft && !draftsMatch(preparedForDraft, draft)) {
      setPreparedBlob(null);
      setPreparedKhataniBlob(null);
      setPreparedForDraft(null);
    }
  }, [draft, preparedForDraft]);



  // Track object URLs for cleanup — revoke on change or unmount to prevent memory leaks
  const blobUrlRef = useRef<string | null>(null);

  const playableAudioUrl = useMemo(() => {
    // Revoke the previous object URL before creating a new one
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    const activeBlob =
      activeKhataniTab === "khatani" && preparedKhataniBlob
        ? preparedKhataniBlob
        : preparedBlob;
    if (activeBlob) {
      const url = URL.createObjectURL(activeBlob);
      blobUrlRef.current = url;
      return url;
    }
    return getProxiedAudioUrl(audioUrl);
  }, [preparedBlob, preparedKhataniBlob, audioUrl, activeKhataniTab]);

  // Final cleanup on unmount
  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  // Revoke object URLs when blobs change or component unmounts to prevent memory leaks
  useEffect(() => {
    return () => {
      if (preparedBlob) URL.revokeObjectURL(URL.createObjectURL(preparedBlob));
    };
  }, [preparedBlob]);

  useEffect(() => {
    return () => {
      if (preparedKhataniBlob) URL.revokeObjectURL(URL.createObjectURL(preparedKhataniBlob));
    };
  }, [preparedKhataniBlob]);
  const missingFields = getMissingRequiredMetadataFields(draft);
  const missingCount = missingFields.length;
  const artworkUrl = draft.thumbnail || getCategoryThumbnail(draft.album || draft.category || "miscellaneous");
  const artworkRibbonClass = getReviewRibbonClass(draft.category || draft.album || "miscellaneous");
  const isPrepared = Boolean(preparedBlob);
  const canPublish =
    publishDestinations.cloudDriveEnabled || publishDestinations.podcastEnabled;
  const isBusy = isProcessing || isPublishing;

  const handleProcess = async () => {
    if (id === undefined || !onPrepareAudio) return;
    if (!audioUrl) {
      toast.error("Cannot process", { description: "Audio URL is missing. Please scan for real audio from sources." });
      return;
    }
    
    const missingHilal = getMissingRequiredMetadataFields(draft);
    const missingKhatani = khataniDraft ? getMissingRequiredMetadataFields(khataniDraft) : [];
    if (missingHilal.length > 0 || missingKhatani.length > 0) {
      toast.error("Cannot process", { description: `Please fill in all required fields.` });
      return;
    }

    setIsProcessing(true);
    try {
      // Process both in parallel — they use the same source audio
      const hilalPromise = onPrepareAudio(id, draft, audioUrl);
      const khataniPromise = khataniDraft
        ? onPrepareAudio(`${id}-khatani`, khataniDraft, audioUrl)
        : Promise.resolve(null);

      const [blob, khataniBlob] = await Promise.all([hilalPromise, khataniPromise]);

      if (blob) {
        setPreparedBlob(blob);
        setPreparedForDraft({ ...draft });
      }
      if (khataniBlob) {
        setPreparedKhataniBlob(khataniBlob);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!preparedBlob) return;

    const triggerDownload = (blob: Blob, filename: string) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    };

    triggerDownload(preparedBlob, `${draft.title || "audio"}.mp3`.replace(/[^a-z0-9\s\-_]/gi, ""));

    if (preparedKhataniBlob && khataniDraft) {
      setTimeout(() => {
        triggerDownload(preparedKhataniBlob, `${khataniDraft.title || "khatani"}.mp3`.replace(/[^a-z0-9\s\-_]/gi, ""));
      }, 500);
    }

    toast.success("Download Complete", {
      description: khataniDraft && preparedKhataniBlob 
        ? `Both audio files saved as MP3 with metadata.`
        : `${draft.title} saved as MP3 with metadata and artwork.`,
      duration: 5000,
    });
  };

  const handlePublish = async () => {
    if (id === undefined || !onPublishPrepared || !preparedBlob) return;

    setIsPublishing(true);
    try {
      // Publish both in parallel
      const hilalPromise = onPublishPrepared(id, draft, audioUrl);
      const khataniPromise = (khataniDraft && preparedKhataniBlob)
        ? onPublishPrepared(`${id}-khatani`, khataniDraft, audioUrl)
        : Promise.resolve(true);

      const [success, khataniSuccess] = await Promise.all([hilalPromise, khataniPromise]);

      if (success !== false && khataniSuccess !== false) {
        // Auto-dismiss — remove from Review immediately after successful publish
        // instead of waiting for the user to click Dismiss
        onReject?.(id as string);
      }
    } finally {
      setIsPublishing(false);
    }
  };

  const handleReject = (skipConfirm = false) => {
    if (id === undefined) {
      toast.error("Cannot reject", { description: "Item ID is missing." });
      return;
    }
    if (!onReject) {
      toast.error("Cannot reject", { description: "Reject handler is missing." });
      return;
    }
    
    onReject(id);
    toast.error("Audio Rejected", {
      description: `${draft.title} was removed from the approve queue.`,
      duration: 4000,
    });
  };

  const handleApprove = () => {
    if (isPrepared) {
      void handlePublish();
      return;
    }

    void handleProcess();
  };

  useEffect(() => {
    if (!onBindShortcutActions) {
      return;
    }

    onBindShortcutActions({
      approve: handleApprove,
      reject: () => handleReject(true),
      isBlocked: () => isEditingMetadata || isBusy,
    });

    return () => onBindShortcutActions(null);
  }, [
    draft,
    id,
    audioUrl,
    isPrepared,
    isEditingMetadata,
    isBusy,
    missingCount,
    onBindShortcutActions,
    onPrepareAudio,
    onPublishPrepared,
    onReject,
    preparedBlob,
  ]);

  const processLabel = isEditingMetadata
    ? "Save Metadata First"
    : missingCount > 0
      ? "Complete Metadata"
      : isProcessing
        ? "Processing…"
        : "Process";

  return (
    <div
      className={cn(
        "glass-card !p-0 overflow-hidden outline outline-2 outline-offset-2 transition-all duration-300",
        focused ? "outline-green-500 shadow-[0_0_20px_rgba(34,197,94,0.3)]" : "outline-transparent",
      )}
    >
      <div className="flex flex-row !gap-0">
        <div
          className={cn(
            "flex w-6 min-w-[24px] max-w-[24px] shrink-0 grow-0 items-center justify-center self-stretch !rounded-none !border-0 !p-0 !m-0",
            artworkRibbonClass,
          )}
        >
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] [writing-mode:vertical-rl] [transform:rotate(180deg)] whitespace-nowrap !p-0 !m-0">
            Ready to process
          </span>
        </div>

        <div className="min-w-0 flex-1 flex flex-col border-l border-[#e0e0e0] pl-2 !pt-0 !pr-0 !pb-0">
          <div className="flex items-center gap-3 px-3 py-2.5 border-b border-border/30">
            <div className="shrink-0 rounded-xl bg-pink-500/10 p-2 text-pink-600">
              <Music className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-sm font-bold text-foreground md:text-base">
                {draft.title || "Untitled audio"}
              </h3>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                {draft.speaker && `${draft.speaker} · `}{duration}
              </p>
            </div>
            {isKhatani && (
              <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-purple-500/15 border border-purple-500/30 px-2 py-0.5 text-[9px] font-bold text-purple-400">
                <span className="w-1 h-1 rounded-full bg-purple-400" />
                Dual tag active
              </span>
            )}
          </div>

          <div className={cn("transition-opacity", isBusy && "opacity-50 pointer-events-none")}>
            <ReviewMetadataPanel
              id={id}
              draft={draft}
              khataniDraft={khataniDraft}
              savedDraft={savedDraft}
              savedKhataniDraft={savedKhataniDraft}
              activeKhataniTab={activeKhataniTab}
              isEditingMetadata={isEditingMetadata}
              isBusy={isBusy}
              artworkUrl={artworkUrl}
              setActiveKhataniTab={setActiveKhataniTab}
              setIsEditingMetadata={setIsEditingMetadata}
              setDraft={setDraft}
              setSavedDraft={setSavedDraft}
              setKhataniDraft={setKhataniDraft}
              setSavedKhataniDraft={setSavedKhataniDraft}
              onMetadataChange={onMetadataChange}
            />
          </div>

          <ReviewAudioPlayer playableAudioUrl={playableAudioUrl} />

          <div className={cn("flex flex-col items-center gap-2 px-3 py-2.5 md:flex-row md:items-center", isBusy && "opacity-50 pointer-events-none")}>
            <div className="flex flex-wrap justify-center gap-1.5 md:justify-start">
              <button
                type="button"
                onClick={() => onToggleDestination?.("podcastEnabled")}
                disabled={isBusy}
                className={cn(
                  "inline-flex h-6 items-center rounded-full border px-2.5 text-[10px] font-medium transition-colors",
                  publishDestinations.podcastEnabled
                    ? "border-emerald-700/30 bg-emerald-600/12 text-emerald-800"
                    : "border-slate-300/60 bg-slate-100/70 text-slate-500 hover:bg-slate-200/70",
                  isBusy && "pointer-events-none opacity-60",
                )}
              >
                Captivate — {publishDestinations.podcastEnabled ? "on" : "off"}
              </button>
              <button
                type="button"
                onClick={() => onToggleDestination?.("cloudDriveEnabled")}
                disabled={isBusy}
                className={cn(
                  "inline-flex h-6 items-center rounded-full border px-2.5 text-[10px] font-medium transition-colors",
                  publishDestinations.cloudDriveEnabled
                    ? "border-blue-700/30 bg-blue-600/12 text-blue-800"
                    : "border-slate-300/60 bg-slate-100/70 text-slate-500 hover:bg-slate-200/70",
                  isBusy && "pointer-events-none opacity-60",
                )}
              >
                Dropbox — {publishDestinations.cloudDriveEnabled ? "on" : "off"}
              </button>
              {isPrepared && (
                <Badge className="h-6 rounded-full border-emerald-600/30 bg-emerald-600/10 px-2.5 text-[10px] font-medium text-emerald-700 hover:bg-emerald-600/10">
                  Processed
                </Badge>
              )}
              {missingCount > 0 && (
                <Badge className="h-6 rounded-full border-amber-600/30 bg-amber-600/10 px-2.5 text-[10px] font-medium text-amber-700 hover:bg-amber-600/10">
                  <AlertTriangle className="mr-1 h-3 w-3" />
                  {missingFields.join(", ")} missing
                </Badge>
              )}
            </div>

            <div className="flex flex-wrap justify-center gap-2 md:ml-auto md:justify-end">
              <Button
                variant="outline"
                className="h-9 rounded-xl border-red-600/40 bg-red-600/10 px-4 text-xs font-medium text-red-700 hover:bg-red-600/20"
                onClick={() => handleReject()}
                disabled={isBusy}
              >
                <XCircle className="mr-1.5 h-3.5 w-3.5" />
                Reject
              </Button>

              {khataniDraft && !isEditingMetadata && (
                <Button
                  variant="outline"
                  className={cn(
                    "h-9 rounded-xl px-4 text-xs font-medium",
                    activeKhataniTab === "hilal"
                      ? "border-green-800/40 bg-green-700/10 text-green-900 hover:bg-green-700/20"
                      : "border-[#1e3a5f]/40 bg-[#1e3a5f]/10 text-[#1e3a5f] hover:bg-[#1e3a5f]/20"
                  )}
                  onClick={() => setIsEditingMetadata(true)}
                  disabled={isBusy}
                >
                  <Edit3 className="mr-1.5 h-3.5 w-3.5" />
                  {activeKhataniTab === "hilal" ? "Edit Hilal" : "Edit Khatani"}
                </Button>
              )}

              {!isPrepared ? (
                <Button
                  className={cn(
                    "h-9 rounded-xl px-4 text-xs font-semibold text-primary-foreground shadow-md",
                    khataniDraft ? "bg-purple-600 hover:bg-purple-700" : "bg-primary hover:bg-primary/90"
                  )}
                  disabled={missingCount > 0 || isEditingMetadata || isProcessing || !audioUrl}
                  onClick={() => void handleProcess()}
                >
                  {isProcessing
                    ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    : <Cog className="mr-1.5 h-3.5 w-3.5" />}
                  {khataniDraft ? "Process both" : processLabel}
                </Button>
              ) : (
                <>
                  <Button
                    variant="outline"
                    className="h-9 rounded-xl border-purple-600/40 bg-purple-600/10 px-4 text-xs font-medium text-purple-700 hover:bg-purple-600/20"
                    onClick={handleDownload}
                    disabled={isPublishing}
                  >
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Download
                  </Button>
                  <Button
                    className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-md hover:bg-primary/90 disabled:opacity-50"
                    disabled={!canPublish || isPublishing}
                    onClick={() => void handlePublish()}
                  >
                    {isPublishing
                      ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      : <CheckCircle className="mr-1.5 h-3.5 w-3.5" />}
                    {isPublishing ? "Publishing…" : canPublish ? (khataniDraft ? "Publish both" : "Publish") : "Publish (off)"}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};;
