import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, RotateCcw, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/components/ui/sonner";
import { WaveformVisualizer } from "./WaveformVisualizer";

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

// Persists the user's chosen playback speed across card switches within the
// same session. Lives outside the component so it survives re-mounts.
let persistedSpeed = 1;

export const ReviewAudioPlayer = ({ playableAudioUrl }: { playableAudioUrl: string | null }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [playbackSpeed, setPlaybackSpeed] = useState(persistedSpeed);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrentTime(audio.currentTime);
    const onMeta = () => {
      setTotalDuration(audio.duration);
      setIsLoading(false);
      setHasError(false);
    };
    const onEnd = () => setIsPlaying(false);
    const onWaiting = () => setIsLoading(true);
    const onCanPlay = () => {
      setIsLoading(false);
      setHasError(false);
    };
    const onError = () => {
      setIsLoading(false);
      setIsPlaying(false);
      setHasError(true);
    };
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnd);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("canplay", onCanPlay);
    audio.addEventListener("error", onError);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnd);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("canplay", onCanPlay);
      audio.removeEventListener("error", onError);
    };
  }, []);

  // Reset position when audio source changes — but preserve user's speed preference
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setTotalDuration(0);
    setIsLoading(false);
    setHasError(false);
    if (audioRef.current) {
      audioRef.current.playbackRate = persistedSpeed;
      audioRef.current.load();
    }
  }, [playableAudioUrl]);

  const progressPct = totalDuration > 0 ? (currentTime / totalDuration) * 100 : 0;
  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !playableAudioUrl) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    setIsLoading(true);
    setHasError(false);
    try {
      await audio.play();
      setIsPlaying(true);
    } catch (error) {
      setIsPlaying(false);
      setHasError(true);
      const message = error instanceof Error ? error.message : "Playback failed.";
      toast.error("No audio playback", {
        description:
          message.includes("NotSupportedError") || message.includes("no supported")
            ? "This file could not be decoded. Try Process first, or re-scan the source."
            : "Could not play this file. Check the source URL / proxy, or Process to prepare a local copy.",
        duration: 7000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSeek = (pct: number) => {
    const audio = audioRef.current;
    if (!audio || !totalDuration) return;
    const t = (pct / 100) * totalDuration;
    audio.currentTime = t;
    setCurrentTime(t);
  };

  const handleSkip = (seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const nextTime = Math.max(0, Math.min(audio.duration || 0, audio.currentTime + seconds));
    audio.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleCycleSpeed = () => {
    const audio = audioRef.current;
    const currentIndex = SPEED_OPTIONS.indexOf(playbackSpeed);
    const nextSpeed = SPEED_OPTIONS[(currentIndex + 1) % SPEED_OPTIONS.length];
    persistedSpeed = nextSpeed;
    setPlaybackSpeed(nextSpeed);
    if (audio) {
      audio.playbackRate = nextSpeed;
    }
  };

  const handleVolume = (val: number[]) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = val[0];
    setVolume(val[0]);
  };

  return (
    <div className="px-3 pb-2 pt-2.5 border-b border-border/30">
      {playableAudioUrl && <audio ref={audioRef} src={playableAudioUrl} preload="metadata" />}
      <div className="flex items-center gap-2">
        <Button
          size="icon"
          className="h-8 w-8 shrink-0 rounded-full bg-green-600 text-white shadow-md hover:bg-green-700"
          onClick={() => void togglePlay()}
          disabled={!playableAudioUrl || isLoading}
          aria-label={isLoading ? "Loading audio" : isPlaying ? "Pause preview" : "Play preview"}
        >
          {isLoading
            ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
            : isPlaying
              ? <Pause className="h-3.5 w-3.5" />
              : <Play className="ml-0.5 h-3.5 w-3.5" />}
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
          onClick={() => handleSkip(-10)}
          disabled={!playableAudioUrl}
          title="Rewind 10 seconds"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
          onClick={() => handleSkip(10)}
          disabled={!playableAudioUrl}
          title="Forward 10 seconds"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </Button>

        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{fmt(currentTime)}</span>
        <div className="min-w-0 flex-1">
          <WaveformVisualizer progress={progressPct} onClick={handleSeek} />
        </div>
        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{fmt(totalDuration)}</span>

        <Button
          variant="outline"
          size="sm"
          className="h-7 px-2 text-[11px] font-mono font-medium shrink-0 text-muted-foreground hover:text-foreground border-border/50"
          onClick={handleCycleSpeed}
          disabled={!playableAudioUrl}
          title="Cycle playback speed"
        >
          {playbackSpeed}x
        </Button>

        <div className="hidden items-center gap-2 md:flex">
          <Volume2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <Slider value={[volume]} max={1} step={0.01} onValueChange={handleVolume} className="w-20" />
        </div>
      </div>
      {hasError && (
        <p className="mt-1.5 text-[11px] text-destructive">
          Audio failed to load — Process the card to prepare a local copy, or re-scan the source.
        </p>
      )}
    </div>
  );
};
