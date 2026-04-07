import { useState, useRef, useEffect } from "react";
import { CheckCircle, Edit, XCircle, Play, Pause, Volume2, Check, AlertTriangle, Download } from "lucide-react";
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
  onApprovePublish?: (id: string | number, metadata: PendingMetadataDraft) => void;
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
}: ReviewCardProps) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [metadataOpen, setMetadataOpen] = useState(false);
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
          <div className="p-5 border-r border-border/30 bg-secondary/10">
            {/* Artwork */}
            <div className="rounded-2xl overflow-hidden mb-4 aspect-square bg-primary/10 flex items-center justify-center border border-border/30">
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
            <div className="p-4 space-y-3 flex-1">
              
              {/* Title + Duration */}
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold text-foreground truncate">{draft.title || "No title set"}</h2>
                  <p className="text-sm text-muted-foreground">{draft.speaker || "Unknown speaker"} · {duration}</p>
                </div>
                <span className="text-sm font-semibold text-muted-foreground shrink-0">{duration}</span>
              </div>

              {/* Audio Player */}
              <div className="rounded-2xl border border-border/30 bg-secondary/20 p-3 space-y-2.5">
                {audioUrl && <audio ref={audioRef} src={audioUrl} preload="metadata" />}
                
                {/* Waveform */}
                <WaveformVisualizer progress={progress} onClick={handleSeek} />

                {/* Time + Controls */}
                <div className="flex items-center justify-between gap-4">
                  <span className="text-xs text-muted-foreground">{fmt(currentTime)}</span>
                  
                  <div className="flex items-center gap-2">
                    <Button
                      size="icon"
                      className="h-10 w-10 rounded-full bg-primary shadow-md hover:bg-primary/90"
                      onClick={() => void togglePlay()}
                    >
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                    </Button>
                  </div>

                  <div className="flex items-center gap-2 w-32">
                    <Volume2 className="h-4 w-4 text-muted-foreground shrink-0" />
                    <Slider
                      value={[volume]}
                      max={1}
                      step={0.01}
                      onValueChange={handleVolume}
                      className="flex-1"
                    />
                  </div>
                  
                  <span className="text-xs text-muted-foreground">{fmt(totalDuration)}</span>
                </div>
              </div>

              {/* Podcast Preview - Larger */}
              <div className="rounded-2xl border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-primary/10 p-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Podcast Publish Preview</h4>
                <div className="flex items-start gap-4">
                  <div className="h-20 w-20 rounded-2xl bg-primary/20 flex items-center justify-center shrink-0 overflow-hidden border-2 border-primary/30 shadow-md">
                    <img src={artworkUrl} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="text-base font-bold text-foreground leading-tight">{draft.title || "No title set"}</p>
                    <p className="text-sm text-muted-foreground">{draft.speaker || "Unknown speaker"}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Badge variant="outline" className="text-xs border-border/50 bg-background/60">
                        {draft.album || "Miscellaneous"}
                      </Badge>
                      <Badge variant="outline" className="text-xs border-border/50 bg-background/60">
                        {draft.genre || "Lecture"}
                      </Badge>
                      <Badge variant="outline" className="text-xs border-border/50 bg-background/60">
                        {draft.year || "2026"}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mx-4 mb-4 rounded-2xl border border-violet-300/20 bg-gradient-to-br from-violet-500/5 via-background/45 to-blue-500/5 p-4 shadow-sm backdrop-blur-2xl">
              <div className="flex flex-col gap-2">
                {missingCount > 0 && (
                  <Badge variant="outline" className="border-amber-600/40 bg-amber-600/10 text-amber-700 h-10 px-4 w-fit">
                    <AlertTriangle className="h-4 w-4 mr-2" />
                    {missingCount} fields missing
                  </Badge>
                )}
                
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    className="h-11 rounded-xl border-red-600/40 bg-red-600/10 text-red-700 hover:bg-red-600/20 font-medium"
                    onClick={() => {
                      if (id !== undefined && onReject) {
                        onReject(id);
                        toast.success("Rejected");
                      }
                    }}
                  >
                    <XCircle className="h-4 w-4 mr-2" />
                    Reject
                  </Button>
                  
                  <Button
                    variant="outline"
                    className="h-11 rounded-xl border-purple-600/40 bg-purple-600/10 text-purple-700 hover:bg-purple-600/20 font-medium"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    Download
                  </Button>
                </div>
                
                <Button
                  className="w-full h-12 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shadow-md text-base"
                  onClick={() => {
                    if (id !== undefined && onApprovePublish) {
                      onApprovePublish(id, draft);
                      toast.success("Approved");
                    }
                  }}
                >
                  <CheckCircle className="h-5 w-5 mr-2" />
                  Approve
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
