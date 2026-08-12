import { useCallback, useEffect, useState } from "react";
import {
  BACKGROUND_IMAGES,
  getTimeBasedBackgroundIndex,
  type BackgroundImageItem,
} from "@/config/background-images";

const STORAGE_KEY_INDEX = "hilal_bg_index_preference";
const STORAGE_KEY_MODE = "hilal_bg_mode_preference"; // "time" | "manual" | "slideshow"

export type BgMode = "time" | "manual" | "slideshow";

export function useBackgroundManager() {
  const [mode, setMode] = useState<BgMode>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_MODE);
      if (stored === "time" || stored === "manual" || stored === "slideshow") {
        return stored;
      }
    } catch {}
    return "time";
  });

  const [bgIndex, setBgIndex] = useState<number>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_INDEX);
      if (stored !== null) {
        const parsed = parseInt(stored, 10);
        if (!isNaN(parsed) && parsed >= 0 && parsed < BACKGROUND_IMAGES.length) {
          return parsed;
        }
      }
    } catch {}
    return getTimeBasedBackgroundIndex();
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync to solar time-of-day automatically when in "time" mode
  useEffect(() => {
    if (mode !== "time") return;

    const syncTimeBg = () => {
      const timeIndex = getTimeBasedBackgroundIndex();
      setBgIndex((current) => {
        if (current !== timeIndex) {
          return timeIndex;
        }
        return current;
      });
    };

    syncTimeBg();
    const interval = setInterval(syncTimeBg, 60000); // Check every minute
    return () => clearInterval(interval);
  }, [mode]);

  // Slideshow auto-rotation (every 5 minutes) when mode === "slideshow"
  useEffect(() => {
    if (mode !== "slideshow") return;

    const interval = setInterval(() => {
      setBgIndex((prev) => (prev + 1) % BACKGROUND_IMAGES.length);
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [mode]);

  // Handle manual selection (e.g. click anywhere on wallpaper or click arrows)
  const selectIndex = useCallback((index: number, newMode: BgMode = "manual") => {
    const validIndex = (index + BACKGROUND_IMAGES.length) % BACKGROUND_IMAGES.length;
    setBgIndex(validIndex);
    setMode(newMode);

    try {
      localStorage.setItem(STORAGE_KEY_INDEX, validIndex.toString());
      localStorage.setItem(STORAGE_KEY_MODE, newMode);
    } catch {}

    const item = BACKGROUND_IMAGES[validIndex];
    if (newMode === "time") {
      setToastMessage(`🕒 Time-Synced: ${item.timeSlot} — ${item.description}`);
    } else if (newMode === "slideshow") {
      setToastMessage(`⚡ Auto-Slideshow Active: ${item.description}`);
    } else {
      setToastMessage(`Background ${validIndex + 1}/${BACKGROUND_IMAGES.length}: ${item.description}`);
    }
  }, []);

  const nextBg = useCallback(() => {
    selectIndex(bgIndex + 1, "manual");
  }, [bgIndex, selectIndex]);

  const prevBg = useCallback(() => {
    selectIndex(bgIndex - 1, "manual");
  }, [bgIndex, selectIndex]);

  const syncToTimeMode = useCallback(() => {
    const timeIndex = getTimeBasedBackgroundIndex();
    selectIndex(timeIndex, "time");
  }, [selectIndex]);

  const toggleSlideshowMode = useCallback(() => {
    if (mode === "slideshow") {
      selectIndex(bgIndex, "manual");
    } else {
      selectIndex(bgIndex, "slideshow");
    }
  }, [mode, bgIndex, selectIndex]);

  // Auto-dismiss toast notification after 2.5 seconds
  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => {
      setToastMessage(null);
    }, 2500);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  return {
    bgIndex,
    mode,
    currentBg: BACKGROUND_IMAGES[bgIndex] as BackgroundImageItem,
    allBgs: BACKGROUND_IMAGES,
    nextBg,
    prevBg,
    selectIndex,
    syncToTimeMode,
    toggleSlideshowMode,
    toastMessage,
  };
}
