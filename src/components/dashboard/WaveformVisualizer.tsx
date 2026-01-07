import { cn } from "@/lib/utils";

interface WaveformVisualizerProps {
  progress?: number; // 0-100
  className?: string;
}

export const WaveformVisualizer = ({ progress = 33, className }: WaveformVisualizerProps) => {
  // Generate random bar heights for waveform visualization
  const bars = Array.from({ length: 60 }, (_, i) => {
    // Create a wave-like pattern with some randomness
    const baseHeight = Math.sin((i / 60) * Math.PI * 3) * 30 + 40;
    const randomVariation = Math.random() * 20 - 10;
    return Math.max(15, Math.min(80, baseHeight + randomVariation));
  });

  const progressIndex = Math.floor((progress / 100) * bars.length);

  return (
    <div className={cn("flex items-center gap-[2px] h-12", className)}>
      {bars.map((height, index) => (
        <div
          key={index}
          className={cn(
            "w-1 rounded-full transition-colors",
            index < progressIndex ? "bg-primary" : "bg-primary/20"
          )}
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  );
};
