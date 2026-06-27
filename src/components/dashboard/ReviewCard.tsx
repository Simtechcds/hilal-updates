import { useState, useRef, useEffect, useMemo } from "react";
import {
  Cog,
  XCircle,
  Play,
  Pause,
  Volume2,
  AlertTriangle,
  Loader2,
  Music,
  Edit3,
  Download,
  CheckCircle,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { WaveformVisualizer } from "./WaveformVisualizer";
import {
  MetadataGrid,
  MetadataEditForm,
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
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isEditingMetadata, setIsEditingMetadata] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [preparedBlob, setPreparedBlob] = useState<Blob | null>(null);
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
  const [isComplete, setIsComplete] = useState(false);

  const speakerLower = String(draft.speaker || "").trim().toLowerCase();
  const isKhatani = speakerLower.includes("khatani");

  // Map Khatani categories to local webp thumbnails in /public/audio/khatani_webp/
  const KHATANI_THUMB_MAP: Record<string, string> = {
    "jumuah":       "/audio/khatani_webp/01katJumuah.webp",
    "fajr advices": "/audio/khatani_webp/02katFajr Advices.webp",
    "ramadaan":     "/audio/khatani_webp/03katRamadaan.webp",
    "special":      "/audio/khatani_webp/04katSpecial.webp",
    "ijtima":       "/audio/khatani_webp/05katIjtima.webp",
    "exclusive":    "/audio/khatani_webp/06katExclusive.webp",
  };
  const getKhataniThumb = (category: string) =>
    KHATANI_THUMB_MAP[String(category).trim().toLowerCase()] ??
    "/audio/khatani_webp/01katJumuah.webp";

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
            ...draft,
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
  }, [isKhatani, draft.category, draft.album, draft]);

  useEffect(() => {
    const next = makeDraft();
    setDraft(next);
    setSavedDraft(next);
    setIsEditingMetadata(false);
    setPreparedBlob(null);
    setPreparedForDraft(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [album, artist, bitrate, category, genre, thumbnail, title, year]);

  useEffect(() => {
    if (preparedForDraft && !draftsMatch(preparedForDraft, draft)) {
      setPreparedBlob(null);
      setPreparedForDraft(null);
    }
  }, [draft, preparedForDraft]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => setTotalDuration(audio.duration);
    const onEnd = () => setIsPlaying(false);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnd);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnd);
    };
  }, []);

  const progressPct = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) { audio.pause(); setIsPlaying(false); }
    else { await audio.play(); setIsPlaying(true); }
  };

  const handleSeek = (pct: number) => {
    const audio = audioRef.current;
    if (!audio || !totalDuration) return;
    const t = (pct / 100) * totalDuration;
    audio.currentTime = t;
    setCurrentTime(t);
  };

  const handleVolume = (val: number[]) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = val[0];
    setVolume(val[0]);
  };

  const preparedObjectURL = useMemo(() => {
    return preparedBlob ? URL.createObjectURL(preparedBlob) : null;
  }, [preparedBlob]);

  const playableAudioUrl = preparedObjectURL || getProxiedAudioUrl(audioUrl);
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
    if (missingCount > 0) {
      toast.error("Cannot process", { description: `Please fill in all required fields: ${missingFields.join(", ")}` });
      return;
    }

    setIsProcessing(true);
    try {
      const blob = await onPrepareAudio(id, draft, audioUrl);
      if (blob) {
        setPreparedBlob(blob);
        setPreparedForDraft({ ...draft });
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!preparedBlob) return;

    const url = URL.createObjectURL(preparedBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${draft.title || "audio"}.mp3`.replace(/[^a-z0-9\s\-_]/gi, "");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success("Download Complete", {
      description: `${draft.title} saved as 64kbps stereo MP3 with metadata and artwork.`,
      duration: 5000,
    });
  };

  const handlePublish = async () => {
    if (id === undefined || !onPublishPrepared || !preparedBlob) return;

    setIsPublishing(true);
    try {
      const success = await onPublishPrepared(id, draft, audioUrl);
      if (success !== false) {
        setIsComplete(true);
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
    
    if (
      !skipConfirm &&
      !window.confirm(`Reject "${draft.title}"? It will be removed from the approve queue.`)
    ) {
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
        "glass-card !p-0 overflow-hidden transition-shadow",
        focused && "ring-2 ring-primary/50 shadow-md",
      )}
    >
      <div className="flex flex-row !gap-0">
        <div className={cn("flex w-6 min-w-[24px] max-w-[24px] shrink-0 grow-0 items-center justify-center self-stretch !rounded-none !border-0 !p-0 !m-0", artworkRibbonClass)}>
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] [writing-mode:vertical-rl] [transform:rotate(180deg)] whitespace-nowrap !p-0 !m-0">
            {isPrepared ? "Ready to ship" : "Ready to process"}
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

          {/* Tab switcher for Khatani dual cards */}
          {khataniDraft && (
            <div className="flex" style={{ background: "rgba(0,0,0,0.22)", borderBottom: "2px solid rgba(255,255,255,0.12)" }}>
              <button
                type="button"
                onClick={() => { setActiveKhataniTab("hilal"); setIsEditingMetadata(false); }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-3 text-[11px] font-extrabold uppercase tracking-[0.15em] transition-all select-none",
                  activeKhataniTab === "hilal"
                    ? "border-b-[3px] border-green-800 text-green-900 bg-green-700/20"
                    : "border-b-[3px] border-transparent text-slate-600 hover:text-green-800 hover:bg-green-600/10"
                )}
              >
                <span className={cn("w-2 h-2 rounded-full shrink-0", activeKhataniTab === "hilal" ? "bg-green-700" : "bg-slate-400")} />
                Hilal Feed
              </button>
              <div className="w-px bg-white/20 self-stretch" />
              <button
                type="button"
                onClick={() => { setActiveKhataniTab("khatani"); setIsEditingMetadata(false); }}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-3 text-[11px] font-extrabold uppercase tracking-[0.15em] transition-all select-none",
                  activeKhataniTab === "khatani"
                    ? "border-b-[3px] border-[#1e3a5f] text-sky-200 bg-blue-900/20"
                    : "border-b-[3px] border-transparent text-slate-600 hover:text-sky-300 hover:bg-blue-900/10"
                )}
              >
                <span className={cn("w-2 h-2 rounded-full shrink-0", activeKhataniTab === "khatani" ? "bg-sky-200" : "bg-slate-400")} />
                Khatani Feed
              </button>
            </div>
          )}

          <div className="flex border-b border-border/30">
            {/* Artwork column — shows tab-appropriate thumbnail */}
            <div className="w-28 shrink-0 overflow-hidden border-r border-border/30 lg:w-32">
              <img
                src={khataniDraft && activeKhataniTab === "khatani" ? (khataniDraft.thumbnail || artworkUrl) : artworkUrl}
                alt="Artwork"
                className="aspect-square w-full object-cover"
              />
              {/* Edit button changes with active tab */}
              {khataniDraft ? (
                activeKhataniTab === "hilal" ? (
                  <Button
                    variant="ghost"
                    className="w-full h-8 rounded-none border-t border-border/30 text-[10px] font-semibold text-green-800 hover:bg-green-700/10 hover:text-green-900 gap-1"
                    onClick={() => setIsEditingMetadata(true)}
                    disabled={isEditingMetadata || isBusy}
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit Hilal
                  </Button>
                ) : (
                  <div className="flex items-center justify-center h-8 border-t border-border/30 bg-[#1e3a5f]/10">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-[#1e3a5f]">Auto-filled</span>
                  </div>
                )
              ) : (
                <Button
                  variant="ghost"
                  className="w-full h-8 rounded-none border-t border-border/30 text-[10px] font-semibold text-blue-700 hover:bg-blue-600/10 hover:text-blue-800 gap-1"
                  onClick={() => setIsEditingMetadata(true)}
                  disabled={isEditingMetadata || isBusy}
                >
                  <Edit3 className="h-3 w-3" />
                  Edit Metadata
                </Button>
              )}
            </div>

            {/* Edit form — switches based on active tab */}
            {isEditingMetadata ? (
              activeKhataniTab === "khatani" && khataniDraft ? (
                <MetadataEditForm
                  draft={khataniDraft}
                  onChange={setKhataniDraft}
                  onSave={() => {
                    const next = { ...khataniDraft, bitrate: khataniDraft.bitrate || DEFAULT_OUTPUT_BITRATE };
                    setKhataniDraft(next);
                    setSavedKhataniDraft(next);
                    setIsEditingMetadata(false);
                    toast.success("Khatani metadata updated");
                  }}
                  onCancel={() => {
                    setKhataniDraft(savedKhataniDraft);
                    setIsEditingMetadata(false);
                  }}
                />
              ) : (
                <MetadataEditForm
                  draft={draft}
                  onChange={setDraft}
                  onSave={() => {
                    const nextDraft = { ...draft, bitrate: draft.bitrate || DEFAULT_OUTPUT_BITRATE };
                    setDraft(nextDraft);
                    setSavedDraft(nextDraft);
                    setIsEditingMetadata(false);
                    if (id !== undefined) {
                      onMetadataChange?.(id, nextDraft);
                    }
                    toast.success("Metadata updated");
                  }}
                  onCancel={() => {
                    setDraft(savedDraft);
                    setIsEditingMetadata(false);
                  }}
                />
              )
            ) : (
              /* Show the active tab's metadata */
              <MetadataGrid
                draft={khataniDraft && activeKhataniTab === "khatani" ? khataniDraft : draft}
                className="min-w-0 flex-1"
              />
            )}
          </div>

          <div className="px-3 pb-2 pt-2.5 border-b border-border/30">
            {playableAudioUrl && <audio ref={audioRef} src={playableAudioUrl} preload="metadata" />}
            <div className="flex items-center gap-2">
              <Button
                size="icon"
                className="h-8 w-8 shrink-0 rounded-full bg-green-600 text-white shadow-md hover:bg-green-700"
                onClick={() => void togglePlay()}
                disabled={isBusy || !playableAudioUrl}
                aria-label={isPlaying ? "Pause preview" : "Play preview"}
              >
                {isPlaying
                  ? <Pause className="h-3.5 w-3.5" />
                  : <Play className="ml-0.5 h-3.5 w-3.5" />}
              </Button>
              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{fmt(currentTime)}</span>
              <div className="min-w-0 flex-1">
                <WaveformVisualizer progress={progressPct} onClick={handleSeek} />
              </div>
              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{fmt(totalDuration)}</span>
              <div className="hidden items-center gap-2 md:flex">
                <Volume2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                <Slider value={[volume]} max={1} step={0.01} onValueChange={handleVolume} className="w-20" />
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-2 px-3 py-2.5 md:flex-row md:items-center">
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
              {isComplete ? (
                <Button
                  className="h-9 rounded-xl px-6 text-xs font-semibold text-white shadow-md bg-green-600 hover:bg-green-700 w-full md:w-auto transition-colors"
                  onClick={() => onReject?.(id as string)}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  DISMISS
                </Button>
              ) : (
                <>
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
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
