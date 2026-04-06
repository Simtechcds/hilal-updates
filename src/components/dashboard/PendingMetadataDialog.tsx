import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { WaveformVisualizer } from "./WaveformVisualizer";
import { cn } from "@/lib/utils";
import { getCategoryThumbnail } from "@/lib/constants";

export type PendingMetadataDraft = {
  title: string;
  speaker: string;
  category: string;
  album: string;
  year: string;
  genre: string;
  notes: string;
  thumbnail?: string;
};

type PendingMetadataDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  metadata: PendingMetadataDraft;
  onSave: (metadata: PendingMetadataDraft) => void;
  source: string;
  duration: string;
  size: string;
  detectedTime: string;
  audioUrl?: string;
};

const MetaItem = ({ label, value }: { label: string; value: string }) => (
  <div className="space-y-1">
    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">{label}</p>
    <p className="text-sm font-semibold text-foreground">{value}</p>
  </div>
);

const Field = ({
  label,
  value,
  onChange,
  textarea,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  textarea?: boolean;
}) => (
  <div className="space-y-2">
    <label className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-widest">{label}</label>
    {textarea ? (
      <Textarea
        value={value}
        onChange={e => onChange(e.target.value)}
        className="min-h-[100px] rounded-2xl border-border/60 bg-white/50 dark:bg-black/50 text-sm resize-none focus:bg-background shadow-sm"
      />
    ) : (
      <Input
        value={value}
        onChange={e => onChange(e.target.value)}
        className="h-11 rounded-full border-border/60 bg-white/50 dark:bg-black/50 px-4 text-sm focus:bg-background shadow-sm"
      />
    )}
  </div>
);

export const PendingMetadataDialog = ({
  open,
  onOpenChange,
  metadata,
  onSave,
  source,
  duration,
  size,
  detectedTime,
  audioUrl,
}: PendingMetadataDialogProps) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [draft, setDraft] = useState(metadata);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => { if (open) setDraft(metadata); }, [metadata, open]);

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

  useEffect(() => {
    if (!open) {
      audioRef.current?.pause();
      setIsPlaying(false);
      setCurrentTime(0);
    }
  }, [open]);

  const playbackProgress = useMemo(
    () => (totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0),
    [currentTime, totalDuration],
  );

  const set = <K extends keyof PendingMetadataDraft>(field: K, value: PendingMetadataDraft[K]) =>
    setDraft(cur => {
      const next = { ...cur, [field]: value };
      if (field === "category" || field === "album") {
        const basis = String(value);
        next.thumbnail = getCategoryThumbnail(basis);
      }
      return next;
    });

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

  const handleSliderSeek = (val: number[]) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = val[0];
    setCurrentTime(val[0]);
  };

  const handleVolume = (val: number[]) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = val[0];
    setVolume(val[0]);
    setIsMuted(val[0] === 0);
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isMuted) { audio.volume = volume || 0.5; setIsMuted(false); }
    else { audio.volume = 0; setIsMuted(true); }
  };

  const fmt = (s: number) => {
    if (!Number.isFinite(s)) return "0:00";
    return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border/50 bg-background p-0 shadow-2xl [&>button]:right-6 [&>button]:top-6">

        {/* Header */}
        <div className="px-8 pt-8 pb-4">
          <h2 className="text-xl font-bold text-foreground">View / Edit Metadata</h2>
          <p className="text-[15px] text-muted-foreground mt-1">Review and update details before processing.</p>
        </div>

        <div className="px-8 pb-8 space-y-6">

          {/* Audio Player */}
          <div className="rounded-[1.5rem] border border-border/40 bg-[#f6f8f7] dark:bg-secondary/20 p-6 space-y-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-foreground truncate">{draft.title || metadata.title}</p>
                <p className="text-[13px] text-muted-foreground mt-0.5">{source}</p>
              </div>
              <span className="shrink-0 text-[13px] font-medium text-muted-foreground">
                {duration}
              </span>
            </div>

            {audioUrl ? (
              <div className="space-y-4">
                <audio ref={audioRef} src={audioUrl} preload="metadata" />

                {/* Waveform — clickable */}
                <div className="h-16 flex items-center">
                  <WaveformVisualizer
                    progress={playbackProgress}
                    onClick={handleSeek}
                    className="px-0 w-full"
                  />
                </div>

                {/* Seek slider + times */}
                <div className="space-y-1">
                  <Slider
                    value={[currentTime]}
                    max={totalDuration || 100}
                    step={0.1}
                    onValueChange={handleSliderSeek}
                    className="cursor-pointer [&_[role=slider]]:border-green-500 [&_[role=slider]]:h-5 [&_[role=slider]]:w-5 [&_[role=slider]]:border-[2px] [&_[role=slider]]:bg-white [&_[data-orientation=horizontal]_span:last-child]:bg-green-500"
                  />
                  <div className="flex justify-between text-xs font-medium text-muted-foreground pt-1">
                    <span>{fmt(currentTime)}</span>
                    <span>{fmt(totalDuration)}</span>
                  </div>
                </div>

                {/* Controls row */}
                <div className="flex items-center gap-4 pt-1">
                  <Button
                    size="icon"
                    className="h-[42px] w-[42px] rounded-full shrink-0 bg-green-500 hover:bg-green-600 shadow-sm border-none text-white"
                    onClick={() => void togglePlay()}
                  >
                    {isPlaying
                      ? <Pause className="h-5 w-5" />
                      : <Play className="h-5 w-5 ml-0.5" />}
                  </Button>

                  <div className="flex items-center gap-3 w-48">
                    <button onClick={toggleMute} className="text-muted-foreground hover:text-foreground transition-colors shrink-0">
                      {isMuted ? <VolumeX className="h-[18px] w-[18px]" /> : <Volume2 className="h-[18px] w-[18px]" />}
                    </button>
                    <Slider
                      value={[isMuted ? 0 : volume]}
                      max={1}
                      step={0.01}
                      onValueChange={handleVolume}
                      className="flex-1 [&_[role=slider]]:border-green-500 [&_[role=slider]]:bg-white [&_[role=slider]]:h-4 [&_[role=slider]]:w-4 [&_[data-orientation=horizontal]_span:last-child]:bg-green-500"
                    />
                    <span className="text-xs font-medium text-muted-foreground w-9">
                      {Math.round((isMuted ? 0 : volume) * 100)}%
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border/60 bg-background/60 py-8 text-center text-sm text-muted-foreground">
                No audio preview available
              </div>
            )}
          </div>

          {/* File Info */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 rounded-[1.5rem] bg-[#f6f8f7] dark:bg-secondary/20 px-6 py-5">
            <MetaItem label="Detected" value={detectedTime} />
            <MetaItem label="File Size" value={size} />
            <MetaItem label="Duration" value={duration} />
            <MetaItem label="Source" value={source} />
          </div>
          
          {/* Thumbnail Preview */}
          {draft.thumbnail && (
            <div className="flex items-center gap-3">
              <img
                src={draft.thumbnail}
                alt="Category artwork"
                className="w-20 h-20 rounded-xl object-cover border border-border/40"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
              />
              <div className="text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">Matched Artwork</p>
                <p>Based on category/album</p>
              </div>
            </div>
          )
          }

          {/* Metadata Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
            <Field label="Title" value={draft.title} onChange={v => set("title", v)} />
            <Field label="Speaker" value={draft.speaker} onChange={v => set("speaker", v)} />
            <Field label="Category" value={draft.category} onChange={v => set("category", v)} />
            <Field label="Album" value={draft.album} onChange={v => set("album", v)} />
            <Field label="Year" value={draft.year} onChange={v => set("year", v)} />
            <Field label="Genre" value={draft.genre} onChange={v => set("genre", v)} />
          </div>

          <Field label="Notes" value={draft.notes} onChange={v => set("notes", v)} textarea />
        </div>

        {/* Footer */}
        <DialogFooter className="border-t border-border/40 px-8 py-5 flex flex-row gap-3 justify-end bg-background rounded-b-3xl">
          <Button
            variant="outline"
            className="rounded-full h-11 px-6 border-border/60 hover:bg-secondary/50 font-medium"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            className="rounded-full h-11 px-8 font-semibold shadow-md bg-green-600 hover:bg-green-700 text-white"
            onClick={() => { onSave(draft); onOpenChange(false); }}
          >
            Save Metadata
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
