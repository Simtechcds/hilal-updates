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
        <div className="flex items-center justify-between px-3 py-2 md:px-4 md:py-2.5 lg:px-5 lg:py-3 border-b border-border/30 bg-secondary/20">
          <h3 className="text-xs md:text-sm lg:text-sm font-medium text-muted-foreground">Awaiting review (1)</h3>
          <Badge className="bg-pink-500/10 text-pink-600 border-pink-500/30 hover:bg-pink-500/10 h-6 lg:h-auto text-[10px] md:text-xs lg:text-xs">
            <Check className="h-2.5 w-2.5 md:h-3 md:w-3 lg:h-3 lg:w-3 mr-1" />
            Ready for review
          </Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] lg:grid-cols-[240px_1fr] gap-0">
          
          {/* Left: Artwork + Metadata */}
          <div className="p-2 md:p-4 lg:p-5 md:border-r border-r border-border/30 bg-secondary/10">
            {/* Mobile: Horizontal compact layout */}
            <div className="md:hidden flex items-start gap-2.5">
              {/* Small artwork thumbnail */}
              <div className="rounded-xl overflow-hidden w-20 h-20 shrink-0 bg-primary/10 flex items-center justify-center border border-border/30">
                <img src={artworkUrl} alt="Artwork" className="w-full h-full object-cover" />
              </div>
              
              {/* Inline metadata badges */}
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex flex-wrap gap-1">
                  <Badge variant="outline" className="text-[10px] h-5 px-1.5 border-border/50 bg-background/60">
                    {draft.album || "No Album"}
                  </Badge>
                  <Badge variant="outline" className="text-[10px] h-5 px-1.5 border-border/50 bg-background/60">
                    {draft.category || "No Category"}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Badge variant="outline" className="text-[10px] h-5 px-1.5 border-border/50 bg-background/60">
                    {draft.year || "No Year"}
                  </Badge>
                  <Badge variant="outline" className="text-[10px] h-5 px-1.5 border-border/50 bg-background/60">
                    {draft.genre || "No Genre"}
                  </Badge>
                  <Badge variant="outline" className="text-[10px] h-5 px-1.5 border-border/50 bg-background/60">
                    {draft.bitrate || "No Bitrate"}
                  </Badge>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 rounded-lg border-blue-600/40 bg-blue-600/10 text-blue-700 hover:bg-blue-600/20 text-[10px] px-2"
                  onClick={() => setMetadataOpen(true)}
                >
                  <Edit className="h-3 w-3 mr-1" />
                  Edit
                </Button>
              </div>
            </div>

            {/* Tablet + Desktop: Vertical layout */}
            <div className="hidden md:block">
              {/* Artwork */}
              <div className="rounded-xl md:rounded-2xl overflow-hidden mb-3 md:mb-4 aspect-square bg-primary/10 flex items-center justify-center border border-border/30">
                <img src={artworkUrl} alt="Artwork" className="w-full h-full object-cover" />
              </div>

              {/* Publish Metadata */}
              <div className="space-y-2 md:space-y-3 mb-3 md:mb-4">
                <h4 className="text-[11px] md:text-xs font-bold uppercase tracking-wider text-muted-foreground">Publish Metadata</h4>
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
                className="w-full h-9 md:h-10 rounded-xl border-blue-600/40 bg-blue-600/10 text-blue-700 hover:bg-blue-600/20 text-xs md:text-sm"
                onClick={() => setMetadataOpen(true)}
              >
                <Edit className="h-3.5 w-3.5 md:h-4 md:w-4 mr-1.5 md:mr-2" />
                Edit metadata
              </Button>
            </div>
          </div>

          {/* Right: Player + Preview */}
          <div className="flex flex-col">
            <div className="p-2 md:p-3 lg:p-4 space-y-2 md:space-y-2.5 lg:space-y-3 flex-1">
              
              {/* Title + Duration */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm md:text-base lg:text-lg font-bold text-foreground truncate">{draft.title || "No title set"}</h2>
                  <p className="text-[11px] md:text-xs lg:text-sm text-muted-foreground">{draft.speaker || "Unknown speaker"} · {duration}</p>
                </div>
                <span className="text-[11px] md:text-xs lg:text-sm font-semibold text-muted-foreground shrink-0">{duration}</span>
              </div>

              {/* Audio Player */}
              <div className="rounded-xl md:rounded-2xl lg:rounded-2xl border border-border/30 bg-secondary/20 p-2 md:p-2.5 lg:p-3 space-y-1.5 md:space-y-2 lg:space-y-2">
                {audioUrl && <audio ref={audioRef} src={audioUrl} preload="metadata" />}
                
                {/* Waveform */}
                <WaveformVisualizer progress={progress} onClick={handleSeek} />

                {/* Time + Controls */}
                <div className="flex items-center justify-between gap-2 md:gap-3 lg:gap-4">
                  <span className="text-[10px] md:text-xs lg:text-xs text-muted-foreground">{fmt(currentTime)}</span>
                  
                  <div className="flex items-center gap-2">
                    <Button
                      size="icon"
                      className="h-8 w-8 md:h-9 md:w-9 lg:h-10 lg:w-10 rounded-full bg-primary shadow-md hover:bg-primary/90"
                      onClick={() => void togglePlay()}
                    >
                      {isPlaying ? <Pause className="h-3 w-3 md:h-3.5 md:w-3.5 lg:h-4 lg:w-4" /> : <Play className="h-3 w-3 md:h-3.5 md:w-3.5 lg:h-4 lg:w-4 ml-0.5" />}
                    </Button>
                  </div>

                  <div className="hidden md:flex items-center gap-2 w-28 lg:w-32">
                    <Volume2 className="h-3.5 w-3.5 md:h-4 md:w-4 text-muted-foreground shrink-0" />
                    <Slider
                      value={[volume]}
                      max={1}
                      step={0.01}
                      onValueChange={handleVolume}
                      className="flex-1"
                    />
                  </div>
                  
                  <span className="text-[10px] md:text-xs lg:text-xs text-muted-foreground">{fmt(totalDuration)}</span>
                </div>
              </div>

              {/* Podcast Preview - Visible on tablet + desktop */}
              <div className="hidden md:block rounded-xl md:rounded-2xl border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10 p-3 md:p-3.5 lg:p-4">
                <h4 className="text-[11px] md:text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2 md:mb-3">Podcast Publish Preview</h4>
                <div className="flex items-start gap-3 md:gap-4">
                  <div className="h-16 w-16 md:h-20 md:w-20 rounded-xl md:rounded-2xl bg-primary/20 flex items-center justify-center shrink-0 overflow-hidden border-2 border-primary/30 shadow-md">
                    <img src={artworkUrl} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm md:text-base font-bold text-foreground leading-tight line-clamp-2">{draft.title || "No title set"}</p>
                    <p className="text-xs md:text-sm text-muted-foreground truncate">{draft.speaker || "Unknown speaker"}</p>
                    <div className="flex flex-wrap gap-1.5 md:gap-2 pt-1">
                      <Badge variant="outline" className="text-[11px] md:text-xs border-border/50 bg-background/60">
                        {draft.album || "Miscellaneous"}
                      </Badge>
                      <Badge variant="outline" className="text-[11px] md:text-xs border-border/50 bg-background/60">
                        {draft.genre || "Lecture"}
                      </Badge>
                      <Badge variant="outline" className="text-[11px] md:text-xs border-border/50 bg-background/60">
                        {draft.year || "2026"}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mx-2 mb-2 md:mx-3 md:mb-3 lg:mx-4 lg:mb-4 rounded-xl md:rounded-2xl lg:rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-500/5 via-background/45 to-blue-500/5 p-2 md:p-3 lg:p-4 shadow-sm backdrop-blur-2xl">
              <div className="flex flex-col gap-1.5 md:gap-2 lg:gap-2">
                {missingCount > 0 && (
                  <Badge variant="outline" className="border-amber-600/40 bg-amber-600/10 text-amber-700 h-6 md:h-8 lg:h-10 px-2 md:px-3 lg:px-4 w-fit text-[10px] md:text-xs lg:text-sm">
                    <AlertTriangle className="h-2.5 w-2.5 md:h-3.5 md:w-3.5 lg:h-4 lg:w-4 mr-1 md:mr-1.5 lg:mr-2" />
                    {missingCount} fields missing
                  </Badge>
                )}
                
                {/* Destination Indicators */}
                {canApprovePublish && (
                  <div className="flex justify-center flex-wrap gap-1.5 md:gap-2 lg:gap-2.5">
                    <Badge 
                      variant="outline" 
                      className={cn(
                        "h-6 md:h-7 lg:h-7 px-2 md:px-2.5 lg:px-3 text-[10px] md:text-[11px] lg:text-xs font-medium",
                        publishDestinations.podcastEnabled 
                          ? "border-emerald-800/50 bg-emerald-900/15 text-emerald-900" 
                          : "border-slate-300/40 bg-slate-100/50 text-slate-500"
                      )}
                    >
                      <div className={cn("w-1.5 h-1.5 rounded-full mr-1.5", publishDestinations.podcastEnabled ? "bg-emerald-800" : "bg-slate-400")} />
                      Captivate Podcast – {publishDestinations.podcastEnabled ? "Active" : "Disabled"}
                    </Badge>
                    <Badge 
                      variant="outline" 
                      className={cn(
                        "h-6 md:h-7 lg:h-7 px-2 md:px-2.5 lg:px-3 text-[10px] md:text-[11px] lg:text-xs font-medium",
                        publishDestinations.cloudDriveEnabled 
                          ? "border-blue-800/50 bg-blue-900/15 text-blue-900" 
                          : "border-slate-300/40 bg-slate-100/50 text-slate-500"
                      )}
                    >
                      <div className={cn("w-1.5 h-1.5 rounded-full mr-1.5", publishDestinations.cloudDriveEnabled ? "bg-blue-800" : "bg-slate-400")} />
                      Dropbox Cloud Drive – {publishDestinations.cloudDriveEnabled ? "Active" : "Disabled"}
                    </Badge>
                  </div>
                )}
                
                {/* Mobile: 3-column compact buttons */}
                <div className="grid grid-cols-3 gap-1.5 md:hidden">
                  <Button
                    variant="outline"
                    className="h-9 rounded-lg border-red-600/40 bg-red-600/10 text-red-700 hover:bg-red-600/20 font-medium text-[11px] px-2"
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
                    <XCircle className="h-3.5 w-3.5 mr-1" />
                    Reject
                  </Button>
                  
                  <Button
                    variant="outline"
                    className="h-9 rounded-lg border-purple-600/40 bg-purple-600/10 text-purple-700 hover:bg-purple-600/20 font-medium text-[11px] px-2"
                    onClick={handleDownload}
                    disabled={isDownloading || !audioUrl}
                  >
                    {isDownloading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                  </Button>
                  
                  <Button
                    className="h-9 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md text-[11px] px-2"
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
                    <CheckCircle className="h-3.5 w-3.5 mr-1" />
                    Approve
                  </Button>
                </div>
                
                {/* Tablet + Desktop: 2-column + full-width approve button */}
                <div className="hidden md:block space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      variant="outline"
                      className="h-10 md:h-10 lg:h-11 rounded-xl border-red-600/40 bg-red-600/10 text-red-700 hover:bg-red-600/20 font-medium text-xs md:text-sm"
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
                      <XCircle className="h-3.5 w-3.5 md:h-4 md:w-4 mr-1.5 md:mr-2" />
                      Reject
                    </Button>
                    
                    <Button
                      variant="outline"
                      className="h-10 md:h-10 lg:h-11 rounded-xl border-purple-600/40 bg-purple-600/10 text-purple-700 hover:bg-purple-600/20 font-medium text-xs md:text-sm"
                      onClick={handleDownload}
                      disabled={isDownloading || !audioUrl}
                    >
                      {isDownloading ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 md:h-4 md:w-4 mr-1.5 md:mr-2 animate-spin" />
                          Downloading...
                        </>
                      ) : (
                        <>
                          <Download className="h-3.5 w-3.5 md:h-4 md:w-4 mr-1.5 md:mr-2" />
                          Download
                        </>
                      )}
                    </Button>
                  </div>
                  
                  <Button
                    className="w-full h-11 md:h-11 lg:h-12 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md text-sm md:text-base"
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
                    <CheckCircle className="h-4 w-4 md:h-5 md:w-5 mr-1.5 md:mr-2" />
                    {!canApprovePublish ? "Publishing Disabled" : missingCount > 0 ? "Complete Metadata" : "Approve & Publish"}
                  </Button>
                </div>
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
