import React, { useCallback, useEffect, useRef, useState } from "react";
import { BACKGROUND_IMAGES, type BackgroundImageItem } from "@/config/background-images";
import type { BgMode } from "@/hooks/use-background-manager";
import { ChevronLeft, ChevronRight, Clock, ImageIcon, Play, Pause } from "lucide-react";

interface BackgroundLayerProps {
  currentBg: BackgroundImageItem;
  bgIndex: number;
  mode: BgMode;
  onNext: () => void;
  onPrev: () => void;
  onSyncTime: () => void;
  onToggleSlideshow: () => void;
  toastMessage: string | null;
}

export const BackgroundLayer: React.FC<BackgroundLayerProps> = ({
  currentBg,
  bgIndex,
  mode,
  onNext,
  onPrev,
  onSyncTime,
  onToggleSlideshow,
  toastMessage,
}) => {
  // Keep only the outgoing layer mounted so we cross-fade without downloading all eight.
  const [outgoingIndex, setOutgoingIndex] = useState<number | null>(null);
  const shownIndexRef = useRef(bgIndex);

  useEffect(() => {
    if (shownIndexRef.current === bgIndex) return;
    setOutgoingIndex(shownIndexRef.current);
    shownIndexRef.current = bgIndex;
    const timer = window.setTimeout(() => setOutgoingIndex(null), 1050);
    return () => window.clearTimeout(timer);
  }, [bgIndex]);

  const handleBackgroundClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement;
      if (
        target.closest("button") ||
        target.closest("a") ||
        target.closest("input") ||
        target.closest("textarea") ||
        target.closest("select") ||
        target.closest("[role='button']") ||
        target.closest("[data-no-bg-click='true']")
      ) {
        return;
      }
      onNext();
    },
    [onNext],
  );

  const layerIndexes =
    outgoingIndex !== null && outgoingIndex !== bgIndex
      ? [outgoingIndex, bgIndex]
      : [bgIndex];

  return (
    <>
      <div
        className="fixed inset-0 z-0 cursor-pointer select-none overflow-hidden"
        onClick={handleBackgroundClick}
        title="Click background to switch wallpaper"
      >
        {layerIndexes.map((idx) => {
          const img = BACKGROUND_IMAGES[idx];
          return (
            <div
              key={img.id}
              className="absolute inset-0 transition-opacity duration-1000 ease-in-out"
              style={{
                backgroundImage: `url(${img.url})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                opacity: idx === bgIndex ? 1 : 0,
                pointerEvents: idx === bgIndex ? "auto" : "none",
              }}
            />
          );
        })}
        <div className="absolute inset-0 bg-background/20 backdrop-brightness-[0.97]" />
      </div>

      {/* Floating Toast Notification on Change */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 pointer-events-none animate-in fade-in slide-in-from-top-3 duration-300">
          <div className="flex items-center gap-2.5 rounded-full bg-slate-950/90 backdrop-blur-md px-4 py-2 text-xs font-medium text-white shadow-2xl border border-white/20">
            <ImageIcon className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Subtle Bottom-Right Control Widget */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-1.5 rounded-full bg-slate-950/80 backdrop-blur-md px-3 py-1.5 text-xs text-white/90 shadow-2xl border border-white/15 hover:bg-slate-950/95 transition-all">
        {/* Previous Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPrev();
          }}
          className="p-1 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition-colors"
          title="Previous Background"
          aria-label="Previous Background"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>

        {/* Counter & Description */}
        <span
          onClick={(e) => {
            e.stopPropagation();
            onNext();
          }}
          className="cursor-pointer font-mono text-[11px] tracking-wider px-1 text-white/90 hover:text-amber-300 transition-colors"
          title={`Click to cycle wallpaper (${currentBg.timeSlot})`}
        >
          {bgIndex + 1}/{BACKGROUND_IMAGES.length}
        </span>

        {/* Next Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onNext();
          }}
          className="p-1 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition-colors"
          title="Next Background"
          aria-label="Next Background"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>

        <div className="h-3 w-[1px] bg-white/20 mx-0.5" />

        {/* Time-of-Day Sync Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSyncTime();
          }}
          className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium transition-all ${
            mode === "time"
              ? "bg-amber-500/25 text-amber-300 border border-amber-500/40"
              : "text-white/70 hover:text-white hover:bg-white/15"
          }`}
          title="Sync wallpaper to current time of day"
        >
          <Clock className="h-3 w-3" />
          <span>{mode === "time" ? "Time-Synced" : "Sync Time"}</span>
        </button>

        {/* Auto Slideshow Toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSlideshow();
          }}
          className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium transition-all ${
            mode === "slideshow"
              ? "bg-green-500/25 text-green-300 border border-green-500/40"
              : "text-white/70 hover:text-white hover:bg-white/15"
          }`}
          title="Toggle 5-minute auto slideshow"
        >
          {mode === "slideshow" ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          <span>{mode === "slideshow" ? "Auto (5m)" : "Slideshow"}</span>
        </button>
      </div>
    </>
  );
};
