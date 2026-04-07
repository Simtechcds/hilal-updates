import { useState, useRef, useEffect } from "react";
import { CheckCircle, Edit, XCircle, Play, Pause, Volume2, Check, AlertTriangle, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { WaveformVisualizer } from "./WaveformVisualizer";
import { PendingMetadataDialog, type PendingMetadataDraft } from "./PendingMetadataDialog";
import { toast } from "@/components/ui/sonner";
import { getCategoryThumbnail } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface ReviewCardProps {
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  duration: string;
  bitrate: string;
  audioUrl?: string;
  id?: string | number;
  onReject?: (id: string | number) => void;
  onApprovePublish?: (id: string | number, metadata: PendingMetadataDraft, audioUrl?: string) => void;
  canApprovePublish?: boolean;
  publishDestinations?: {
    cloudDriveEnabled: boolean;
    podcastEnabled: boolean;
  };
}

const MetaRow = ({ label, value }: { label: string; value: string }) => {
  const missing = !value || value.trim() === "";
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={cn("text-sm font-semibold", missing ? "italic text-red-600" : "text-foreground")}>
        {missing ? "Missing" : value}
      </span>
    </div>
  );
};

export const ReviewCard = ({
  title,
  artist,
  album,
  year,
  genre,
  duration,
  bitrate,
  audioUrl,
  id,
  onReject,
  onApprovePublish,
  canApprovePublish = true,
  publishDestinations = { cloudDriveEnabled: false, podcastEnabled: false },
}: ReviewCardProps) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [metadataOpen, setMetadataOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [draft, setDraft] = useState<PendingMetadataDraft>({
    title,
    speaker: artist,
    category: album || "Miscellaneous",
    album,
    year,
    genre,
    bitrate,
  });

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

  const progress = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;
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

  const handleDownload = async () => {
    if (!audioUrl) {
      toast.error("Download Failed", {
        description: "No audio file available to download.",
        duration: 4000,
      });
      return;
    }

    setIsDownloading(true);
    const downloadToast = toast.loading("Preparing Download", {
      description: "Embedding metadata and artwork into audio file...",
    });

    try {
      // Fetch the audio file with no-cors mode for external URLs
      let audioBlob: Blob;
      try {
        const audioResponse = await fetch(audioUrl, { mode: 'no-cors' });
        audioBlob = await audioResponse.blob();
      } catch (fetchError) {
        // If fetch fails, try downloading directly without metadata embedding
        console.warn("Failed to fetch audio for metadata embedding, downloading directly:", fetchError);
        const link = document.createElement("a");
        link.href = audioUrl;
        link.download = `${draft.title || "audio"}.mp3`.replace(/[^a-z0-9\s\-_]/gi, "");
        link.target = "_blank";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        toast.dismiss(downloadToast);
        toast.success("Download Started", {
          description: `${draft.title} download started. Note: Metadata embedding skipped due to CORS restrictions.`,
          duration: 5000,
        });
        setIsDownloading(false);
        return;
      }
      
      // Fetch the artwork
      const artworkUrl = getCategoryThumbnail(draft.album || draft.category || "miscellaneous");
      let artworkBlob: Blob | null = null;
      
      try {
        const artworkResponse = await fetch(artworkUrl);
        if (artworkResponse.ok) {
          artworkBlob = await artworkResponse.blob();
        }
      } catch (err) {
        console.warn("Failed to fetch artwork:", err);
      }

      // Create FormData to send to backend for ID3 tagging
      const formData = new FormData();
      formData.append("audio", audioBlob, "audio.mp3");
      formData.append("title", draft.title || "Unknown Title");
      formData.append("artist", draft.speaker || "Unknown Speaker");
      formData.append("album", draft.album || "Unknown Album");
      formData.append("year", draft.year || new Date().getFullYear().toString());
      formData.append("genre", draft.genre || "Lecture");
      formData.append("category", draft.category || "Miscellaneous");
      
      if (artworkBlob) {
        formData.append("artwork", artworkBlob, "artwork.webp");
      }

      // Call backend API to embed metadata
      const response = await fetch("/api/embed-metadata", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Failed to embed metadata");
      }

      const taggedBlob = await response.blob();
      
      // Create download link
      const url = URL.createObjectURL(taggedBlob);
      const link = document.createElement("a");
      link.href = url;
      
      // Generate filename from title
      const filename = `${draft.title || "audio"}.mp3`.replace(/[^a-z0-9\s\-_]/gi, "");
      link.download = filename;
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.dismiss(downloadToast);
      toast.success("Download Complete", {
        description: `${draft.title} downloaded with embedded metadata and artwork.`,
        duration: 5000,
      });
    } catch (error) {
      toast.dismiss(downloadToast);
      toast.error("Download Failed", {
        description: error instanceof Error ? error.message : "Unable to download audio with metadata.",
        duration: 6000,
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const missingFields = [
    { label: "Title", value: draft.title },
    { label: "Speaker", value: draft.speaker },
    { label: "Category", value: draft.category },
  ].filter(f => !f.value || f.value.trim() === "");
  
  const missingCount = missingFields.length;
  const artworkUrl = getCategoryThumbnail(draft.album || draft.category || "miscellaneous");

  return (
    <>
      <div className="glass-card overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border/30 bg-secondary/20">
          <h3 className="text-sm font-medium text-muted-foreground">Awaiting review (1)</h3>
          <Badge className="bg-pink-500/10 text-pink-600 border-pink-500/30 hover:bg-pink-500/10">
            <Check className="h-3 w-3 mr-1" />
            Ready for review
          </Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-0">
          
          {/* Left: Artwork + Metadata */}
          <div className="p-3 sm:p-5 border-r border-border/30 bg-secondary/10">
            {/* Artwork - Smaller on mobile */}
            <div className="rounded-2xl overflow-hidden mb-3 sm:mb-4 aspect-square max-w-[180px] sm:max-w-none mx-auto bg-primary/10 flex items-center justify-center border border-border/30">
              <img src={artworkUrl} alt="Artwork" className="w-full h-full object-cover" />
            </div>

            {/* Publish Metadata */}
            <div className="space-y-3 mb-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Publish Metadata</h4>
              <div className="space-y-0">
                <MetaRow label="Album" value={draft.album} />
                <MetaRow label="Category" value={draft.category} />
                <MetaRow label="Year" value={draft.year} />
                <MetaRow label="Genre" value={draft.genre} />
                <MetaRow label="Bitrate" value={draft.bitrate} />
              </div>
            </div>

            {/* Edit Metadata Button */}
            <Button
              variant="outline"
              className="w-full h-10 rounded-xl border-blue-600/40 bg-blue-600/10 text-blue-700 hover:bg-blue-600/20"
              onClick={() => setMetadataOpen(true)}
            >
              <Edit className="h-4 w-4 mr-2" />
              Edit metadata
            </Button>
          </div>

          {/* Right: Player + Preview */}
          <div className="flex flex-col">
            <div className="p-3 sm:p-4 space-y-2 sm:space-y-3 flex-1">
              
              {/* Title + Duration */}
              <div className="flex items-start justify-between gap-2 sm:gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-base sm:text-lg font-bold text-foreground truncate">{draft.title || "No title set"}</h2>
                  <p className="text-xs sm:text-sm text-muted-foreground">{draft.speaker || "Unknown speaker"} · {duration}</p>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-muted-foreground shrink-0">{duration}</span>
              </div>

              {/* Audio Player */}
              <div className="rounded-2xl border border-border/30 bg-secondary/20 p-2.5 sm:p-3 space-y-2">
                {audioUrl && <audio ref={audioRef} src={audioUrl} preload="metadata" />}
                
                {/* Waveform */}
                <WaveformVisualizer progress={progress} onClick={handleSeek} />

                {/* Time + Controls */}
                <div className="flex items-center justify-between gap-2 sm:gap-4">
                  <span className="text-[10px] sm:text-xs text-muted-foreground">{fmt(currentTime)}</span>
                  
                  <div className="flex items-center gap-2">
                    <Button
                      size="icon"
                      className="h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-primary shadow-md hover:bg-primary/90"
                      onClick={() => void togglePlay()}
                    >
                      {isPlaying ? <Pause className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4 ml-0.5" />}
                    </Button>
                  </div>

                  <div className="hidden sm:flex items-center gap-2 w-32">
                    <Volume2 className="h-4 w-4 text-muted-foreground shrink-0" />
                    <Slider
                      value={[volume]}
                      max={1}
                      step={0.01}
                      onValueChange={handleVolume}
                      className="flex-1"
                    />
                  </div>
                  
                  <span className="text-[10px] sm:text-xs text-muted-foreground">{fmt(totalDuration)}</span>
                </div>
              </div>

              {/* Podcast Preview - Compact on mobile */}
              <div className="rounded-2xl border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10 p-3 sm:p-4">
                <h4 className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2 sm:mb-3">Podcast Publish Preview</h4>
                <div className="flex items-start gap-2.5 sm:gap-4">
                  <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-primary/20 flex items-center justify-center shrink-0 overflow-hidden border-2 border-primary/30 shadow-md">
                    <img src={artworkUrl} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm sm:text-base font-bold text-foreground leading-tight line-clamp-2">{draft.title || "No title set"}</p>
                    <p className="text-xs sm:text-sm text-muted-foreground truncate">{draft.speaker || "Unknown speaker"}</p>
                    <div className="flex flex-wrap gap-1.5 sm:gap-2 pt-0.5 sm:pt-1">
                      <Badge variant="outline" className="text-[10px] sm:text-xs border-border/50 bg-background/60 h-5 sm:h-auto px-1.5 sm:px-2">
                        {draft.album || "Miscellaneous"}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] sm:text-xs border-border/50 bg-background/60 h-5 sm:h-auto px-1.5 sm:px-2">
                        {draft.genre || "Lecture"}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] sm:text-xs border-border/50 bg-background/60 h-5 sm:h-auto px-1.5 sm:px-2">
                        {draft.year || "2026"}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mx-3 sm:mx-4 mb-3 sm:mb-4 rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-500/5 via-background/45 to-blue-500/5 p-3 sm:p-4 shadow-sm backdrop-blur-2xl">
              <div className="flex flex-col gap-2">
                {missingCount > 0 && (
                  <Badge variant="outline" className="border-amber-600/40 bg-amber-600/10 text-amber-700 h-8 sm:h-10 px-3 sm:px-4 w-fit text-xs sm:text-sm">
                    <AlertTriangle className="h-3 w-3 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
                    {missingCount} fields missing
                  </Badge>
                )}
                
                {/* Destination Indicators */}
                {canApprovePublish && (
                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
                    <Badge 
                      variant="outline" 
                      className={cn(
                        "h-7 px-2.5 text-[11px] font-medium",
                        publishDestinations.podcastEnabled 
                          ? "border-green-600/40 bg-green-600/10 text-green-700" 
                          : "border-slate-300/40 bg-slate-100/50 text-slate-500"
                      )}
                    >
                      <div className={cn("w-1.5 h-1.5 rounded-full mr-1.5", publishDestinations.podcastEnabled ? "bg-green-600" : "bg-slate-400")} />
                      Podcast
                    </Badge>
                    <Badge 
                      variant="outline" 
                      className={cn(
                        "h-7 px-2.5 text-[11px] font-medium",
                        publishDestinations.cloudDriveEnabled 
                          ? "border-blue-600/40 bg-blue-600/10 text-blue-700" 
                          : "border-slate-300/40 bg-slate-100/50 text-slate-500"
                      )}
                    >
                      <div className={cn("w-1.5 h-1.5 rounded-full mr-1.5", publishDestinations.cloudDriveEnabled ? "bg-blue-600" : "bg-slate-400")} />
                      Cloud Drive
                    </Badge>
                  </div>
                )}
                
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    className="h-10 sm:h-11 rounded-xl border-red-600/40 bg-red-600/10 text-red-700 hover:bg-red-600/20 font-medium text-sm"
                    onClick={() => {
                      if (id !== undefined && onReject) {
                        onReject(id);
                        toast.error("Audio Rejected", {
                          description: `${draft.title} was removed from the review queue.`,
                          duration: 4000,
                        });
                      }
                    }}
                  >
                    <XCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
                    Reject
                  </Button>
                  
                  <Button
                    variant="outline"
                    className="h-10 sm:h-11 rounded-xl border-purple-600/40 bg-purple-600/10 text-purple-700 hover:bg-purple-600/20 font-medium text-sm"
                    onClick={handleDownload}
                    disabled={isDownloading || !audioUrl}
                  >
                    {isDownloading ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2 animate-spin" />
                        <span className="hidden sm:inline">Downloading...</span>
                        <span className="sm:hidden">...</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
                        Download
                      </>
                    )}
                  </Button>
                </div>
                
                <Button
                  className="w-full h-11 sm:h-12 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md text-sm sm:text-base"
                  disabled={!canApprovePublish || missingCount > 0}
                  onClick={() => {
                    if (id !== undefined && onApprovePublish) {
                      if (!audioUrl) {
                        toast.error("Cannot publish", {
                          description: "Audio URL is missing. Please scan for real audio from sources.",
                        });
                        return;
                      }
                      if (missingCount > 0) {
                        toast.error("Cannot publish", {
                          description: `Please fill in all required fields: ${missingFields.map(f => f.label).join(", ")}`,
                        });
                        return;
                      }
                      onApprovePublish(id, draft, audioUrl);
                    }
                  }}
                >
                  <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 mr-2" />
                  {!canApprovePublish ? "Publishing Disabled" : missingCount > 0 ? "Complete Metadata" : "Approve & Publish"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <PendingMetadataDialog
        open={metadataOpen}
        onOpenChange={setMetadataOpen}
        metadata={draft}
        onSave={(updated) => {
          setDraft(updated);
          toast.success("Metadata updated");
        }}
        source="Review"
        duration={duration}
        size="—"
        detectedTime="—"
        audioUrl={audioUrl}
      />
    </>
  );
};
