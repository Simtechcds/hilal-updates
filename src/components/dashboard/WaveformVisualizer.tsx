import { useMemo } from "react";
import { cn } from "@/lib/utils";

interface WaveformVisualizerProps {
  progress?: number; // 0–100
  isPlaying?: boolean;
  className?: string;
  onClick?: (progress: number) => void;
}

// Stable bar heights seeded by index so they never re-randomise on re-render
const BAR_COUNT = 64;
const bars = Array.from({ length: BAR_COUNT }, (_, i) => {
  const wave1 = Math.sin((i / BAR_COUNT) * Math.PI * 4) * 28;
  const wave2 = Math.sin((i / BAR_COUNT) * Math.PI * 7 + 1.2) * 14;
  const wave3 = Math.sin((i / BAR_COUNT) * Math.PI * 2.5 + 0.5) * 10;
  const pseudo = ((i * 1731 + 42) % 100) / 100;
  const variation = pseudo * 16 - 8;
  return Math.max(8, Math.min(90, 45 + wave1 + wave2 + wave3 + variation));
});

export const WaveformVisualizer = ({
  progress = 0,
  isPlaying = false,
  className,
  onClick,
}: WaveformVisualizerProps) => {
  const progressIndex = useMemo(
    () => Math.floor((progress / 100) * BAR_COUNT),
    [progress],
  );

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onClick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    onClick(Math.max(0, Math.min(100, pct)));
  };

  return (
    <div
      className={cn(
        "flex items-center gap-[2.5px] h-14 w-full select-none",
        onClick && "cursor-pointer group",
        className,
      )}
      onClick={handleClick}
    >
      {bars.map((height, i) => {
        const played = progress > 0 && i < progressIndex;
        // At 0:00 don't treat bar 0 as the playhead — that caused a perpetual flash.
        const isHead = progress > 0 && i === progressIndex;
        const animDelay = `${(i % 8) * 90}ms`;

        return (
          <div
            key={i}
            className={cn(
              "flex-1 rounded-full transition-colors duration-150 group-hover:bg-primary/40",
              played
                ? "bg-primary shadow-xs shadow-primary/30"
                : isHead
                  ? "bg-primary/80 animate-pulse"
                  : "bg-primary/20",
              isPlaying && played && "animate-bounce",
            )}
            style={{
              height: `${height}%`,
              animationDuration: isPlaying ? "800ms" : undefined,
              animationDelay: isPlaying ? animDelay : undefined,
            }}
          />
        );
      })}
    </div>
  );
};
