import { useMemo } from "react";
import { cn } from "@/lib/utils";

interface WaveformVisualizerProps {
  progress?: number; // 0–100
  className?: string;
  onClick?: (progress: number) => void;
}

// Stable bar heights seeded by index so they never re-randomise on re-render
const BAR_COUNT = 64;
const bars = Array.from({ length: BAR_COUNT }, (_, i) => {
  const wave1 = Math.sin((i / BAR_COUNT) * Math.PI * 4) * 28;
  const wave2 = Math.sin((i / BAR_COUNT) * Math.PI * 7 + 1.2) * 14;
  const wave3 = Math.sin((i / BAR_COUNT) * Math.PI * 2.5 + 0.5) * 10;
  // deterministic "random" variation using index
  const pseudo = ((i * 1731 + 42) % 100) / 100;
  const variation = pseudo * 16 - 8;
  return Math.max(8, Math.min(90, 45 + wave1 + wave2 + wave3 + variation));
});

export const WaveformVisualizer = ({ progress = 0, className, onClick }: WaveformVisualizerProps) => {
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
        "flex items-center gap-[2.5px] h-14 w-full",
        onClick && "cursor-pointer",
        className,
      )}
      onClick={handleClick}
    >
      {bars.map((height, i) => {
        const played = i < progressIndex;
        const isHead = i === progressIndex;
        return (
          <div
            key={i}
            className={cn(
              "flex-1 rounded-full transition-colors duration-75",
              played
                ? "bg-primary"
                : isHead
                  ? "bg-primary/70"
                  : "bg-primary/15",
            )}
            style={{ height: `${height}%` }}
          />
        );
      })}
    </div>
  );
};
