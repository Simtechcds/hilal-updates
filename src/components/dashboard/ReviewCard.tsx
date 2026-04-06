import { 
  CheckCircle, 
  Edit, 
  XCircle, 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Volume2,
  Download,
  Music,
  Check
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import masjidLogo from "@/assets/masjid-logo.jpg";
import { Badge } from "@/components/ui/badge";
import { WaveformVisualizer } from "./WaveformVisualizer";
import { PendingMetadataDialog, type PendingMetadataDraft } from "./PendingMetadataDialog";
import { toast } from "@/components/ui/sonner";
import { Slider } from "@/components/ui/slider";
import { getCategoryThumbnail } from "@/lib/constants";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

const softSlateButtonClass = "border-slate-300/80 bg-slate-100 text-slate-700 hover:bg-slate-200/80";
const polishedPrimaryButtonClass =
  "border border-green-600/70 bg-green-600 text-white shadow-sm hover:bg-green-700 hover:shadow-md";

const encodeLatin1 = (value: string) => Uint8Array.from(Array.from(value).map(char => char.charCodeAt(0) & 0xff));

const createFrame = (id: string, payload: Uint8Array) => {
  const frame = new Uint8Array(10 + payload.length);
  frame.set(encodeLatin1(id), 0);
  frame[4] = (payload.length >>> 24) & 0xff;
  frame[5] = (payload.length >>> 16) & 0xff;
  frame[6] = (payload.length >>> 8) & 0xff;
  frame[7] = payload.length & 0xff;
  frame.set(payload, 10);
  return frame;
};

const createTextFrame = (id: string, value: string) => createFrame(id, Uint8Array.from([0x00, ...encodeLatin1(value)]));

const toSyncSafe = (size: number) =>
  Uint8Array.from([
    (size >> 21) & 0x7f,
    (size >> 14) & 0x7f,
    (size >> 7) & 0x7f,
    size & 0x7f,
  ]);

const stripExistingId3 = (bytes: Uint8Array) => {
  if (bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return bytes;
  }

  const tagSize =
    ((bytes[6] & 0x7f) << 21) |
    ((bytes[7] & 0x7f) << 14) |
    ((bytes[8] & 0x7f) << 7) |
    (bytes[9] & 0x7f);

  return bytes.slice(10 + tagSize);
};

const guessMimeType = (url: string) => {
  if (url.endsWith(".png")) return "image/png";
  if (url.endsWith(".jpg") || url.endsWith(".jpeg")) return "image/jpeg";
  if (url.endsWith(".gif")) return "image/gif";
  return "image/webp";
};

const sanitizeFileName = (value: string) => value.replace(/[<>:"/\\|?*]+/g, "").trim() || "audio";

const concatBytes = (...parts: Uint8Array[]) => {
  const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
  const merged = new Uint8Array(totalLength);
  let offset = 0;

  parts.forEach((part) => {
    merged.set(part, offset);
    offset += part.length;
  });

  return merged;
};

const buildTaggedMp3 = ({
  audioBytes,
  title,
  artist,
  album,
  year,
  genre,
  imageBytes,
  imageMimeType,
}: {
  audioBytes: Uint8Array;
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  imageBytes?: Uint8Array;
  imageMimeType?: string;
}) => {
  const frames = [
    createTextFrame("TIT2", title),
    createTextFrame("TPE1", artist),
    createTextFrame("TALB", album),
    createTextFrame("TYER", year),
    createTextFrame("TCON", genre),
  ];

  if (imageBytes && imageMimeType) {
    const apicPayload = concatBytes(
      Uint8Array.from([0x00]),
      encodeLatin1(imageMimeType),
      Uint8Array.from([0x00, 0x03, 0x00]),
      imageBytes,
    );
    frames.push(createFrame("APIC", apicPayload));
  }

  const tagBody = concatBytes(...frames);
  const header = concatBytes(
    encodeLatin1("ID3"),
    Uint8Array.from([0x03, 0x00, 0x00]),
    toSyncSafe(tagBody.length),
  );

  return concatBytes(header, tagBody, stripExistingId3(audioBytes));
};

interface ReviewCardProps {
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  bitrate: string;
  duration: string;
  currentTime: string;
  audioUrl?: string;
  id?: string | number;
  onReject?: (id: string | number) => void;
  onApprovePublish?: (id: string | number, metadata: PendingMetadataDraft, audioUrl?: string) => void;
  canApprovePublish?: boolean;
}

export const ReviewCard = ({
  title,
  artist,
  album,
  year,
  genre,
  bitrate,
  duration,
  currentTime,
  audioUrl,
  id,
  onReject,
  onApprovePublish,
  canApprovePublish = true,
}: ReviewCardProps) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const [metadataOpen, setMetadataOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [draft, setDraft] = useState<PendingMetadataDraft>({
    title,
    speaker: artist,
    category: album || "Miscellaneous",
    album,
    year,
    genre,
    notes: "Edited during review",
    thumbnail: getCategoryThumbnail(album || genre || "miscellaneous"),
  });
  const [playerCurrent, setPlayerCurrent] = useState(0);
  const [playerDuration, setPlayerDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [audioRefEl, setAudioRefEl] = useState<HTMLAudioElement | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const progressPct = playerDuration > 0 ? (playerCurrent / playerDuration) * 100 : 0;

  const togglePlay = async () => {
    if (!audioRefEl) return;
    if (isPlaying) {
      audioRefEl.pause();
      setIsPlaying(false);
    } else {
      await audioRefEl.play();
      setIsPlaying(true);
    }
  };

  const handleSeekPct = (pct: number) => {
    if (!audioRefEl || !playerDuration) return;
    const t = (pct / 100) * playerDuration;
    audioRefEl.currentTime = t;
    setPlayerCurrent(t);
  };

  const handleVolume = (val: number[]) => {
    if (!audioRefEl) return;
    const v = val[0];
    audioRefEl.volume = v;
    setVolume(v);
    setIsMuted(v === 0);
  };

  const toggleMute = () => {
    if (!audioRefEl) return;
    if (isMuted) {
      audioRefEl.volume = volume || 0.5;
      setIsMuted(false);
    } else {
      audioRefEl.volume = 0;
      setIsMuted(true);
    }
  };

  const artworkUrl = draft.thumbnail || getCategoryThumbnail(draft.album || draft.category || "miscellaneous");

  const handleApprovePublish = () => {
    if (!canApprovePublish || id === undefined) {
      return;
    }

    setIsApproved(true);
    onApprovePublish?.(id, draft, audioUrl);
  };

  const handleDownload = async () => {
    if (!audioUrl || isDownloading) {
      return;
    }

    try {
      setIsDownloading(true);
      const [audioResponse, imageResponse] = await Promise.all([
        fetch(audioUrl),
        artworkUrl ? fetch(artworkUrl).catch(() => null) : Promise.resolve(null),
      ]);

      if (!audioResponse.ok) {
        throw new Error("Unable to download audio.");
      }

      const audioBytes = new Uint8Array(await audioResponse.arrayBuffer());
      const imageBytes = imageResponse?.ok ? new Uint8Array(await imageResponse.arrayBuffer()) : undefined;
      const taggedMp3 = buildTaggedMp3({
        audioBytes,
        title: draft.title,
        artist: draft.speaker,
        album: draft.album || draft.category,
        year: draft.year,
        genre: draft.genre,
        imageBytes,
        imageMimeType: imageBytes ? guessMimeType(artworkUrl) : undefined,
      });

      const blob = new Blob([taggedMp3], { type: "audio/mpeg" });
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = `${sanitizeFileName(draft.title)}.mp3`;
      anchor.click();
      URL.revokeObjectURL(downloadUrl);

      toast.success("Download ready", {
        description: `${draft.title} downloaded with updated metadata and artwork.`,
      });
    } catch (error) {
      toast.error("Download failed", {
        description: error instanceof Error ? error.message : "Unable to prepare the tagged download.",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="glass-card">
      {/* Header with title, artist, and status badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-primary/10 shrink-0">
            <Music className="h-4 w-4 text-primary" />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-foreground truncate">{draft.title}</h3>
            <p className="text-sm text-muted-foreground">{draft.speaker}</p>
          </div>
        </div>
        <Badge 
          variant="outline" 
          className={`shrink-0 ${isApproved 
            ? "border-success/30 bg-success/10 text-success" 
            : "border-pink-500/30 bg-pink-500/10 text-pink-600"
          }`}
        >
          <Check className="h-3 w-3 mr-1" />
          {isApproved ? "Approved" : "Ready for Review"}
        </Badge>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Large Artwork */}
        <div className="lg:col-span-1">
          <div className="relative group">
            <img 
              src={artworkUrl} 
              onError={(e) => { e.currentTarget.src = masjidLogo; }}
              alt="Album artwork" 
              className="w-full aspect-square rounded-2xl object-cover bg-white shadow-lg"
            />
            <button className="absolute inset-0 flex items-center justify-center bg-foreground/50 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="text-white text-sm font-medium px-4 py-2 rounded-xl bg-white/20 backdrop-blur-sm">
                Change Artwork
              </span>
            </button>
          </div>
          
          {/* Metadata below artwork */}
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Album</span>
              <span className="text-foreground font-medium text-right truncate ml-2">{draft.album}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Year</span>
              <span className="text-foreground">{draft.year}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Genre</span>
              <span className="text-foreground">{draft.genre}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Bitrate</span>
              <span className="text-green-800 font-semibold">{bitrate} ✓</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full mt-3 rounded-xl gap-2 border-blue-600/30 bg-blue-600/10 text-blue-700 hover:bg-blue-600/15 hover:text-blue-800"
              onClick={() => setMetadataOpen(true)}
            >
              <Edit className="h-3.5 w-3.5" />
              Edit Metadata
            </Button>
          </div>
        </div>

        {/* Right Column - Player, Quality, References */}
        <div className="lg:col-span-2 space-y-5">
          {/* Audio Player with Waveform */}
          <div className="p-5 rounded-2xl bg-secondary/30 border border-border/30">
            {/* Audio element */}
            {audioUrl && (
              <audio
                ref={(el) => {
                  if (el && el !== audioRefEl) {
                    setAudioRefEl(el);
                    el.addEventListener("timeupdate", () => setPlayerCurrent(el.currentTime));
                    el.addEventListener("loadedmetadata", () => setPlayerDuration(el.duration));
                    el.addEventListener("ended", () => setIsPlaying(false));
                  }
                }}
                src={audioUrl}
                preload="metadata"
              />
            )}

            {/* Waveform */}
            <WaveformVisualizer progress={progressPct} onClick={handleSeekPct} className="mb-4" />
            
            {/* Time display */}
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
              <span>{audioUrl ? fmt(playerCurrent) : currentTime}</span>
              <span>{audioUrl ? fmt(playerDuration) : duration}</span>
            </div>
            
            {/* Controls */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Button size="icon" variant="ghost" className="h-9 w-9 rounded-xl hover:bg-white/50">
                  <SkipBack className="h-4 w-4" />
                </Button>
                <Button 
                  size="icon" 
                  className="h-12 w-12 rounded-full bg-primary hover:bg-primary/90 shadow-lg"
                  onClick={() => void togglePlay()}
                >
                  {isPlaying ? (
                    <Pause className="h-5 w-5 text-primary-foreground" />
                  ) : (
                    <Play className="h-5 w-5 text-primary-foreground ml-0.5" />
                  )}
                </Button>
                <Button size="icon" variant="ghost" className="h-9 w-9 rounded-xl hover:bg-white/50">
                  <SkipForward className="h-4 w-4" />
                </Button>
              </div>
              
              <div className="flex items-center gap-3">
                <button onClick={toggleMute} className="hidden sm:flex items-center gap-2 text-muted-foreground hover:text-foreground">
                  <Volume2 className="h-4 w-4" />
                </button>
                <Slider
                  value={[isMuted ? 0 : volume]}
                  max={1}
                  step={0.01}
                  onValueChange={handleVolume}
                  className="w-28"
                />
                {audioUrl ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl gap-2 border-violet-600/30 bg-violet-600/10 text-violet-700 hover:bg-violet-600/15 hover:text-violet-800"
                    onClick={() => void handleDownload()}
                    disabled={isDownloading}
                  >
                    <Download className="h-4 w-4" />
                    <span className="hidden sm:inline">{isDownloading ? "Preparing..." : "Download"}</span>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl gap-2 border-violet-600/30 bg-violet-600/10 text-violet-700 opacity-60"
                    disabled
                  >
                    <Download className="h-4 w-4" />
                    <span className="hidden sm:inline">Download</span>
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Quality Check - Horizontal */}
          <div className="p-4 rounded-2xl bg-secondary/30 border border-border/30">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Quality Check</p>
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-green-600/30 bg-green-600/10 text-green-700 text-sm">
                <CheckCircle className="h-3.5 w-3.5" />
                <span>Audio Quality</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-green-600/30 bg-green-600/10 text-green-700 text-sm">
                <CheckCircle className="h-3.5 w-3.5" />
                <span>Silence Trimmed</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-green-600/30 bg-green-600/10 text-green-700 text-sm">
                <CheckCircle className="h-3.5 w-3.5" />
                <span>Normalized</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-green-600/30 bg-green-600/10 text-green-700 text-sm">
                <CheckCircle className="h-3.5 w-3.5" />
                <span>Metadata Complete</span>
              </div>
            </div>
          </div>

          {/* Live Source References — removed per request */}
        </div>
      </div>

      {/* Actions - Full width buttons */}
      <div className="flex flex-col sm:flex-row gap-3 mt-6 pt-5 border-t border-border/50">
        <Button 
          className={`rounded-xl gap-2 flex-1 h-11 text-base font-medium ${
            canApprovePublish
              ? polishedPrimaryButtonClass
              : "border border-slate-700/60 bg-slate-700 text-slate-200 shadow-none hover:bg-slate-700 disabled:opacity-100"
          }`}
          onClick={handleApprovePublish}
          disabled={!canApprovePublish}
        >
          <CheckCircle className="h-4 w-4" />
          Approve & Publish
        </Button>
        <Button
          variant="outline"
          className="rounded-xl gap-2 h-11 border-blue-600/30 bg-blue-600/10 text-blue-700 hover:bg-blue-600/15 hover:text-blue-800"
          onClick={() => setMetadataOpen(true)}
        >
          <Edit className="h-4 w-4" />
          Edit & Reprocess
        </Button>
        <Button
          variant="outline"
          className="rounded-xl gap-2 h-11 border-red-700/30 bg-red-700/10 text-red-800 hover:bg-red-700/15 hover:text-red-900"
          onClick={() => setConfirmOpen(true)}
        >
          <XCircle className="h-4 w-4" />
          Reject
        </Button>
      </div>
      
      <PendingMetadataDialog
        open={metadataOpen}
        onOpenChange={(open) => {
          setMetadataOpen(open);
        }}
        metadata={draft}
        onSave={(updated) => {
          setDraft(updated);
          toast.success("Metadata updated", { description: `${updated.title} ready to reprocess.` });
        }}
        source="Review"
        duration={duration}
        size="—"
        detectedTime="—"
        audioUrl={audioUrl}
      />
      
      {/* Confirm Reject */}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent className="max-w-xl rounded-3xl border border-white/30 bg-slate-900/90 p-0 text-white shadow-2xl backdrop-blur-md">
          <AlertDialogHeader className="px-7 pt-7 pb-3 text-left">
            <AlertDialogTitle className="text-2xl font-bold text-white">Are you sure?</AlertDialogTitle>
            <AlertDialogDescription className="max-w-lg pt-2 text-base leading-7 text-white/80">
              This will remove the item from Review. You can re-add it later from Sources if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="px-7 pb-7 pt-2 sm:justify-end sm:space-x-3">
            <AlertDialogCancel className="mt-0 rounded-2xl border border-white/20 bg-white/10 px-6 text-white hover:bg-white/15 hover:text-white">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-2xl border border-red-300/20 bg-red-700 px-6 text-white hover:bg-red-800"
              onClick={() => {
                setConfirmOpen(false);
                if (id !== undefined && onReject) {
                  onReject(id);
                }
                toast.success("Rejected", {
                  description: `${draft.title} was removed from the Review queue.`,
                });
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
