import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { WaveformVisualizer } from "./WaveformVisualizer";

export const ReviewAudioPlayer = ({ playableAudioUrl }: { playableAudioUrl: string | null }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [volume, setVolume] = useState(1);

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

  return (
    <div className="px-3 pb-2 pt-2.5 border-b border-border/30">
      {playableAudioUrl && <audio ref={audioRef} src={playableAudioUrl} preload="auto" />}
      <div className="flex items-center gap-2">
        <Button
          size="icon"
          className="h-8 w-8 shrink-0 rounded-full bg-green-600 text-white shadow-md hover:bg-green-700"
          onClick={() => void togglePlay()}
          disabled={!playableAudioUrl}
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
  );
};
