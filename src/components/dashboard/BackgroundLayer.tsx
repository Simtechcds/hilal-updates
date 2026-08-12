import React, { useCallback } from "react";
import { BACKGROUND_IMAGES, type BackgroundImageItem } from "@/config/background-images";
import { ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";

interface BackgroundLayerProps {
  currentBg: BackgroundImageItem;
  bgIndex: number;
  onNext: () => void;
  onPrev: () => void;
  onSelect: (index: number) => void;
  toastMessage: string | null;
}

export const BackgroundLayer: React.FC<BackgroundLayerProps> = ({
  currentBg,
  bgIndex,
  onNext,
  onPrev,
  onSelect,
  toastMessage,
}) => {
  // Handle click on background area
  const handleBackgroundClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      // Don't trigger if user clicked an interactive control or child container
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

  return (
    <>
      {/* Background Container - Stacked images for smooth cross-fade */}
      <div
        className="fixed inset-0 z-0 cursor-pointer select-none overflow-hidden"
        onClick={handleBackgroundClick}
        title="Click background to switch wallpaper"
      >
        {BACKGROUND_IMAGES.map((img, idx) => (
          <div
            key={img.id}
            className="absolute inset-0 transition-opacity duration-700 ease-in-out"
            style={{
              backgroundImage: `url(${img.url})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              opacity: idx === bgIndex ? 1 : 0,
              pointerEvents: idx === bgIndex ? "auto" : "none",
            }}
          />
        ))}
        {/* Soft dark overlay for text contrast */}
        <div className="absolute inset-0 bg-background/20 backdrop-brightness-[0.97]" />
      </div>

      {/* Floating Toast Notification on Change */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 pointer-events-none animate-in fade-in slide-in-from-top-3 duration-300">
          <div className="flex items-center gap-2.5 rounded-full bg-slate-950/85 backdrop-blur-md px-4 py-2 text-xs font-medium text-white shadow-2xl border border-white/15">
            <ImageIcon className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        </div>
      )}

      {/* Subtle Bottom-Right Control Widget */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-1 rounded-full bg-slate-950/70 backdrop-blur-md px-3 py-1.5 text-xs text-white/90 shadow-lg border border-white/10 hover:bg-slate-950/90 transition-all">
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

        <span
          onClick={(e) => {
            e.stopPropagation();
            onNext();
          }}
          className="cursor-pointer font-mono text-[11px] tracking-wider px-1.5 hover:text-amber-300 transition-colors"
          title="Click to cycle background wallpaper"
        >
          {bgIndex + 1}/{BACKGROUND_IMAGES.length}
        </span>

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
      </div>
    </>
  );
};
