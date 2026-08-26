import { memo, useState, useRef, useEffect, useCallback } from "react";
import {
  Cog,
  XCircle,
  AlertTriangle,
  Loader2,
  Music,
  Edit3,
  Download,
  CheckCircle,
  Repeat,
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
import { buildOutputAudioFileName, shouldShowShubguzariSaturdayToggle, normalizeProgrammeCategory } from "@/lib/audio-utils";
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
  /** Called after a successful (or partial) publish so the app can open Published. */
  onAfterPublish?: () => void;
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
    options?: { keepInReview?: boolean },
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
  "jumuah":          "/audio/khatani_webp/01katJumuah.webp",
  "fajr advices":    "/audio/khatani_webp/02katFajrAdvices.webp",
  // Morning discourses (Mufti Yusuf Desai) are closest to Fajr Advices
  "morning":         "/audio/khatani_webp/02katFajrAdvices.webp",
  "morning program": "/audio/khatani_webp/02katFajrAdvices.webp",
  "fajr":            "/audio/khatani_webp/02katFajrAdvices.webp",
  "ramadaan":      "/audio/khatani_webp/03katRamadaan.webp",
  "ramadan":       "/audio/khatani_webp/03katRamadaan.webp",
  "special":       "/audio/khatani_webp/04katSpecial.webp",
  "special program": "/audio/khatani_webp/04katSpecial.webp",
  "ijtima":        "/audio/khatani_webp/05katIjtima.webp",
  "exclusive":     "/audio/khatani_webp/06katExclusive.webp",
};

const getKhataniThumb = (category: string): string => {
  const key = String(category).trim().toLowerCase();
  // Direct match
  if (KHATANI_THUMB_MAP[key]) return KHATANI_THUMB_MAP[key];
  // Partial match (e.g. "Morning Program" hits "morning")
  for (const [mapKey, path] of Object.entries(KHATANI_THUMB_MAP)) {
    if (key.includes(mapKey) || mapKey.includes(key)) return path;
  }
  // No match — fall back to Jumuah as the default Khatani image
  return "/audio/khatani_webp/01katJumuah.webp";
};

const getReviewRibbonClass = (value: string) => {
  const normalized = value.toLowerCase();

  if (normalized.includes("jumuah")) return "bg-emerald-600/15 text-emerald-800 border-emerald-600/20";
  if (normalized.includes("morning")) return "bg-orange-600/15 text-orange-800 border-orange-600/20";
  if (normalized.includes("shubguz") || normalized.includes("after asr") || normalized.includes("after asar") || normalized.includes("after maghrib") || normalized.includes("hayatus") || normalized.includes("saturday") || normalized.includes("fajr")) {
    return "bg-amber-500/20 text-amber-900 border-amber-600/30 font-semibold";
  }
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

/** Maps iHilal category names to their closest Khatani category equivalent. */
const HILAL_TO_KHATANI_CATEGORY: Record<string, string> = {
  "morning":          "Fajr Advices",
  "morning program":  "Fajr Advices",
  "fajr":             "Fajr Advices",
  "fajr advices":     "Fajr Advices",
  "jumuah":           "Jumuah",
  "special":          "Special",
  "special program":  "Special",
  "ramadaan":         "Ramadaan",
  "ramadan":          "Ramadaan",
  "ijtima":           "Ijtima",
  "exclusive":        "Exclusive",
  "shubguzari":       "Fajr Advices",
  "shubguzri":        "Fajr Advices",
  "shub guzari":      "Fajr Advices",
  "shub guzri":       "Fajr Advices",
  "after asr":        "Fajr Advices",
  "after asar":       "Fajr Advices",
  "after maghrib":    "Fajr Advices",
  "hayatus sahaba":   "Fajr Advices",
  "saturday morning": "Fajr Advices",
};

type KhataniJsonRow = { Category: string; Albums: string };

/** Shared across ReviewCards so each card doesn't refetch the same JSON. */
let khataniJsonPromise: Promise<KhataniJsonRow[]> | null = null;

const loadKhataniJson = (): Promise<KhataniJsonRow[]> => {
  if (!khataniJsonPromise) {
    khataniJsonPromise = fetch("/audio/khatani_json.json")
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to load khatani_json (${res.status})`);
        return res.json() as Promise<KhataniJsonRow[]>;
      })
      .catch((err) => {
        khataniJsonPromise = null;
        throw err;
      });
  }
  return khataniJsonPromise;
};

/** Resolve the best Khatani category+album for a given iHilal category. */
const resolveKhataniMatch = (
  data: Array<{ Category: string; Albums: string }>,
  hilalCategory: string,
  hilalAlbum: string,
  hilalTitle = "",
): { Category: string; Albums: string } | null => {
  const catKey = normalizeProgrammeCategory(hilalCategory).trim().toLowerCase() || hilalCategory.trim().toLowerCase();
  const albKey = normalizeProgrammeCategory(hilalAlbum).trim().toLowerCase() || hilalAlbum.trim().toLowerCase();
  const titleKey = hilalTitle.trim().toLowerCase();

  const findByCategory = (wanted: string) =>
    data.find((k) => String(k.Category || "").trim().toLowerCase() === wanted.toLowerCase()) ?? null;

  // 1. Direct match by category or album in the JSON
  const direct = data.find((k) => {
    const c = String(k.Category || "").trim().toLowerCase();
    const a = String(k.Albums || "").trim().toLowerCase();
    return (c && c === catKey) || (a && a === albKey);
  });
  if (direct) return direct;

  // 2. Alias map — e.g. "morning" → "Fajr Advices"
  const mappedCategory = HILAL_TO_KHATANI_CATEGORY[catKey] || HILAL_TO_KHATANI_CATEGORY[albKey];
  if (mappedCategory) {
    const aliased = findByCategory(mappedCategory);
    if (aliased) return aliased;
  }

  // 3. Partial match (e.g. "Morning Program" contains "morning")
  for (const [mapKey, khataniCat] of Object.entries(HILAL_TO_KHATANI_CATEGORY)) {
    if (catKey.includes(mapKey) || albKey.includes(mapKey)) {
      const partial = findByCategory(khataniCat);
      if (partial) return partial;
    }
  }

  // 4. Title hints — Special Program topics often lack the word "special" in mid-title
  if (/special|eid|laylatul|milad|moulood|mawlid|isra|miraaj|miraj|muharram|ashura|independence/.test(titleKey)) {
    const special = findByCategory("Special");
    if (special) return special;
  }

  // 5. Last resort — prefer Special over Jumuah when album/category already say special
  if (/special/.test(`${catKey} ${albKey}`)) {
    return findByCategory("Special") ?? data[0] ?? null;
  }

  // 6. Fall back to first Khatani row (Jumuah) only when nothing else matched
  return data[0] ?? null;
};

export const ReviewCard = memo(function ReviewCard({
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
  onAfterPublish,
  onMetadataChange,
  onPrepareAudio,
  onPublishPrepared,
  publishDestinations = { cloudDriveEnabled: false, podcastEnabled: false },
  onToggleDestination,
  focused = false,
  onBindShortcutActions,
}: ReviewCardProps) {
  const [isEditingMetadata, setIsEditingMetadata] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [preparedBlob, setPreparedBlob] = useState<Blob | null>(null);
  const [preparedKhataniBlob, setPreparedKhataniBlob] = useState<Blob | null>(null);
  const [preparedForDraft, setPreparedForDraft] = useState<PendingMetadataDraft | null>(null);
  const [activeKhataniTab, setActiveKhataniTab] = useState<"hilal" | "khatani">("hilal");
  // Per-feed enable/disable — both on by default when dual-feed is active
  const [publishHilal, setPublishHilal] = useState(true);
  const [publishKhatani, setPublishKhatani] = useState(true);
  const makeDraft = (): PendingMetadataDraft => {
    const resolvedCategory =
      normalizeProgrammeCategory(category || album) || category || album || "Miscellaneous";
    return {
      title,
      speaker: artist,
      category: resolvedCategory,
      album: normalizeProgrammeCategory(album || category) || album || resolvedCategory,
      year,
      genre,
      bitrate: bitrate || DEFAULT_OUTPUT_BITRATE,
      thumbnail: thumbnail || getCategoryThumbnail(resolvedCategory),
    };
  };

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
    
    // Capture the current draft values at effect-trigger time via a snapshot
    // rather than closing over the full `draft` object (which would cause
    // re-triggers whenever any unrelated draft field changes).
    const { title: draftTitle, speaker: draftSpeaker, year: draftYear, genre: draftGenre, bitrate: draftBitrate } = draft;

    let cancelled = false;
    void loadKhataniJson()
      .then((data) => {
        if (cancelled) return;
        const metaCat = String(draft.category || "").trim().toLowerCase();
        const metaAlb = String(draft.album || "").trim().toLowerCase();
        const match = resolveKhataniMatch(data, metaCat, metaAlb, draftTitle);

        if (match) {
          const kd: PendingMetadataDraft = {
            title: draftTitle,
            speaker: draftSpeaker,
            year: draftYear,
            genre: draftGenre,
            bitrate: draftBitrate,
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
        if (cancelled) return;
        console.error("Failed to load khatani_json:", err);
        setKhataniDraft(null);
      });

    return () => {
      cancelled = true;
    };
  // Only re-run when the fields that drive the category/album lookup change,
  // not on every keystroke in an unrelated field.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isKhatani, draft.category, draft.album, draft.title]);

  useEffect(() => {
    const next = makeDraft();
    setDraft(next);
    setSavedDraft(next);
    setIsEditingMetadata(false);
    setPreparedBlob(null);
    setPreparedKhataniBlob(null);
    setPreparedForDraft(null);
  // Props changed — reset the card to a clean state. `makeDraft` is
  // intentionally excluded because it's an inline function that changes
  // on every render; the listed deps below are the actual signals.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [album, artist, bitrate, category, genre, thumbnail, title, year]);

  useEffect(() => {
    if (preparedForDraft && !draftsMatch(preparedForDraft, draft)) {
      setPreparedBlob(null);
      setPreparedKhataniBlob(null);
      setPreparedForDraft(null);
    }
  }, [draft, preparedForDraft]);



  // Track object URLs for cleanup — managed in an effect (not useMemo) so
  // re-renders don't revoke the URL mid-playback.
  const [playableAudioUrl, setPlayableAudioUrl] = useState<string | null>(() =>
    getProxiedAudioUrl(audioUrl) ?? null,
  );
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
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
      setPlayableAudioUrl(url);
      return () => {
        URL.revokeObjectURL(url);
        if (blobUrlRef.current === url) {
          blobUrlRef.current = null;
        }
      };
    }

    setPlayableAudioUrl(getProxiedAudioUrl(audioUrl) ?? null);
    return undefined;
  }, [preparedBlob, preparedKhataniBlob, audioUrl, activeKhataniTab]);




  const missingFields = getMissingRequiredMetadataFields(draft);
  const missingCount = missingFields.length;
  // Hilal artwork — always resolves to a valid path
  const artworkUrl = draft.thumbnail || getCategoryThumbnail(draft.album || draft.category || "miscellaneous");
  // Khatani artwork — use khataniDraft thumbnail if available, fall back to Jumuah default (never empty)
  const khataniArtworkUrl =
    (khataniDraft?.thumbnail) ||
    "/audio/khatani_webp/01katJumuah.webp";
  const artworkRibbonClass = getReviewRibbonClass(draft.category || draft.album || "miscellaneous");
  // Ready to publish when every enabled feed has a prepared blob
  const hilalReady = !publishHilal || Boolean(preparedBlob);
  const khataniReady = !isKhatani || !publishKhatani || Boolean(preparedKhataniBlob);
  const isPrepared = hilalReady && khataniReady && (Boolean(preparedBlob) || Boolean(preparedKhataniBlob));
  const canPublish =
    publishDestinations.cloudDriveEnabled || publishDestinations.podcastEnabled;
  const isBusy = isProcessing || isPublishing;

  const handleProcess = async () => {
    if (id === undefined || !onPrepareAudio) return;
    if (!audioUrl) {
      toast.error("Cannot process", { description: "Audio URL is missing. Please scan for real audio from sources." });
      return;
    }

    // At least one feed must be enabled
    if (isKhatani && !publishHilal && !publishKhatani) {
      toast.error("Cannot process", { description: "Enable at least one feed (Hilal or Khatani) before processing." });
      return;
    }
    
    const missingHilal = publishHilal ? getMissingRequiredMetadataFields(draft) : [];
    const missingKhatani = (khataniDraft && publishKhatani) ? getMissingRequiredMetadataFields(khataniDraft) : [];
    if (missingHilal.length > 0 || missingKhatani.length > 0) {
      toast.error("Cannot process", { description: `Please fill in all required fields.` });
      return;
    }

    setIsProcessing(true);
    try {
      // Only process enabled feeds
      const hilalPromise = publishHilal
        ? onPrepareAudio(id, draft, audioUrl)
        : Promise.resolve(null);
      const khataniPromise = (khataniDraft && publishKhatani)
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

      if ((blob || khataniBlob) && !publishDestinations.cloudDriveEnabled && !publishDestinations.podcastEnabled) {
        toast.info("Audio prepared — destinations off", {
          description: "Turn on Captivate and/or Dropbox on this card, then click Publish. Nothing is sent until then.",
          duration: 7000,
        });
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!preparedBlob && !preparedKhataniBlob) return;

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

    if (preparedBlob) {
      triggerDownload(preparedBlob, buildOutputAudioFileName(draft.title || "audio"));
    }

    if (preparedKhataniBlob && khataniDraft) {
      setTimeout(() => {
        triggerDownload(preparedKhataniBlob, buildOutputAudioFileName(khataniDraft.title || "khatani"));
      }, preparedBlob ? 500 : 0);
    }

    toast.success("Download Complete", {
      description: khataniDraft && preparedKhataniBlob && preparedBlob
        ? `Both audio files saved as MP3 with metadata.`
        : `${(preparedBlob ? draft.title : khataniDraft?.title) || "Audio"} saved as MP3 with metadata and artwork.`,
      duration: 5000,
    });
  };

  const handlePublish = async () => {
    if (id === undefined || !onPublishPrepared) return;

    const willPublishHilal = Boolean(publishHilal && preparedBlob);
    const willPublishKhatani = Boolean(khataniDraft && publishKhatani && preparedKhataniBlob);

    if (!willPublishHilal && !willPublishKhatani) {
      toast.error("Cannot publish", {
        description: "Process at least one enabled feed (Hilal and/or Khatani) before publishing.",
      });
      return;
    }

    // Dual publish: keep card until both Dropbox + sheet writes finish.
    const isDual = willPublishHilal && willPublishKhatani;
    const keepInReview = isDual;

    setIsPublishing(true);
    try {
      let hilalOk = true;
      let khataniOk = true;

      // Sequential so Dropbox + Sheets for each feed complete without racing the card away.
      if (willPublishHilal) {
        hilalOk =
          (await onPublishPrepared(id, draft, audioUrl, { keepInReview })) !== false;
      }

      // Pause between iHilal and Khatani so Dropbox/Captivate/Sheets don't collide.
      if (willPublishHilal && willPublishKhatani && khataniDraft && hilalOk) {
        const gapMs = 8_000;
        toast.info("Pausing 8s before Khatani…", {
          description: "Waiting so Dropbox and Captivate can finish the Hilal upload first.",
          duration: gapMs,
        });
        await new Promise((resolve) => setTimeout(resolve, gapMs));
      }

      if (willPublishKhatani && khataniDraft) {
        khataniOk =
          (await onPublishPrepared(`${id}-khatani`, khataniDraft, audioUrl, {
            keepInReview: false,
          })) !== false;
      }

      if (hilalOk && khataniOk) {
        onReject?.(id as string);
        if (isDual) {
          toast.success("Dual publish complete", {
            description: "iHilal and Khatani were both sent. Open Published to confirm.",
            duration: 7000,
          });
        }
        onAfterPublish?.();
      } else if (hilalOk || khataniOk) {
        onReject?.(id as string);
        toast.warning("Partial publish", {
          description: [
            hilalOk ? "iHilal OK" : "iHilal failed",
            khataniOk ? "Khatani OK" : "Khatani failed",
            "Open Published to review.",
          ].join(" · "),
          duration: 8000,
        });
        onAfterPublish?.();
      }
    } finally {
      setIsPublishing(false);
    }
  };

  const handleMouseEnter = useCallback(() => {
    if (!audioUrl) return;
    const win = window as unknown as { __prefetchedUrls?: Set<string> };
    win.__prefetchedUrls = win.__prefetchedUrls || new Set();
    if (win.__prefetchedUrls.has(audioUrl)) return;
    win.__prefetchedUrls.add(audioUrl);
    const proxied = getProxiedAudioUrl(audioUrl);
    if (proxied) {
      fetch(proxied, { method: "HEAD" }).catch(() => {});
    }
  }, [audioUrl]);

  const handleReject = useCallback((skipConfirm = false) => {
    void skipConfirm;
    if (id === undefined) {
      toast.error("Cannot reject", { description: "Item ID is missing." });
      return;
    }
    if (!onReject) {
      toast.error("Cannot reject", { description: "Reject handler is missing." });
      return;
    }

    const currentDraft = { ...draft };
    onReject(id);
    toast.error("Audio Rejected", {
      description: `${draft.title} was removed from the approve queue.`,
      duration: 6000,
      action: {
        label: "Undo",
        onClick: () => {
          if (onMetadataChange) {
            onMetadataChange(id, currentDraft);
          }
          toast.success("Restored", { description: `${currentDraft.title} returned to queue.` });
        },
      },
    });
  }, [id, onReject, draft, onMetadataChange]);

  const handleApprove = useCallback(() => {
    if (isPrepared) {
      void handlePublish();
      return;
    }
    void handleProcess();
  }, [isPrepared, handlePublish, handleProcess]);

  // Keep binder in a ref so parent re-renders (new inline callbacks) don't
  // re-fire this effect and thrash the card.
  const onBindShortcutActionsRef = useRef(onBindShortcutActions);
  onBindShortcutActionsRef.current = onBindShortcutActions;

  useEffect(() => {
    const bind = onBindShortcutActionsRef.current;
    if (!bind) {
      return;
    }

    bind({
      approve: handleApprove,
      reject: () => handleReject(true),
      isBlocked: () => isEditingMetadata || isBusy,
    });

    return () => {
      onBindShortcutActionsRef.current?.(null);
    };
  }, [handleApprove, handleReject, isEditingMetadata, isBusy]);

  const processLabel = isEditingMetadata
    ? "Save Metadata First"
    : missingCount > 0
      ? "Complete Metadata"
      : isProcessing
        ? "Processing…"
        : "Process";

  return (
    <div
      onMouseEnter={handleMouseEnter}
      className={cn(
        "glass-card !p-0 overflow-hidden queue-card-contain outline outline-2 outline-offset-2 transition-[outline-color,box-shadow] duration-200",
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
            {shouldShowShubguzariSaturdayToggle({
              title: draft.title || title || "",
              category: draft.category || "",
            }) && (
              <button
                type="button"
                onClick={() => {
                  const nextCat = draft.category === "Saturday Morning" ? "Morning" : "Saturday Morning";
                  const nextThumb = getCategoryThumbnail(nextCat);
                  const nextDraft = {
                    ...draft,
                    category: nextCat,
                    album: nextCat,
                    thumbnail: nextThumb,
                  };
                  setDraft(nextDraft);
                  setSavedDraft(nextDraft);
                  onMetadataChange?.(id as string, nextDraft);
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
              khataniArtworkUrl={khataniArtworkUrl}
              isKhatani={isKhatani}
              publishHilal={publishHilal}
              publishKhatani={publishKhatani}
              onTogglePublishHilal={() => {
                const next = !publishHilal;
                setPublishHilal(next);
                // If turning Hilal off while on Hilal tab, switch to Khatani
                if (!next && activeKhataniTab === "hilal") setActiveKhataniTab("khatani");
              }}
              onTogglePublishKhatani={() => {
                const next = !publishKhatani;
                setPublishKhatani(next);
                // If turning Khatani off while on Khatani tab, switch to Hilal
                if (!next && activeKhataniTab === "khatani") setActiveKhataniTab("hilal");
              }}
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
                  {(() => {
                    if (!khataniDraft) return processLabel;
                    if (publishHilal && publishKhatani) return "Process both";
                    if (publishHilal) return "Process Hilal";
                    if (publishKhatani) return "Process Khatani";
                    return "Select a feed";
                  })()}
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
                    {isPublishing ? "Publishing…" : canPublish ? (() => {
                      if (!khataniDraft) return "Publish";
                      if (publishHilal && publishKhatani) return "Publish both";
                      if (publishHilal) return "Publish Hilal";
                      if (publishKhatani) return "Publish Khatani";
                      return "Select a feed";
                    })() : "Publish (off)"}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
