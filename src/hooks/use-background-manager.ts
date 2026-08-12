import { useCallback, useEffect, useState } from "react";
import { BACKGROUND_IMAGES, type BackgroundImageItem } from "@/config/background-images";

const STORAGE_KEY = "hilal_bg_index_preference";

export function useBackgroundManager() {
  const [bgIndex, setBgIndex] = useState<number>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored !== null) {
        const parsed = parseInt(stored, 10);
        if (!isNaN(parsed) && parsed >= 0 && parsed < BACKGROUND_IMAGES.length) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return 0;
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const setIndex = useCallback((index: number) => {
    const validIndex = (index + BACKGROUND_IMAGES.length) % BACKGROUND_IMAGES.length;
    setBgIndex(validIndex);
    try {
      localStorage.setItem(STORAGE_KEY, validIndex.toString());
    } catch {}

    const item = BACKGROUND_IMAGES[validIndex];
    setToastMessage(`Background ${validIndex + 1}/${BACKGROUND_IMAGES.length}: ${item.description}`);
  }, []);

  const nextBg = useCallback(() => {
    setIndex(bgIndex + 1);
  }, [bgIndex, setIndex]);

  const prevBg = useCallback(() => {
    setIndex(bgIndex - 1);
  }, [bgIndex, setIndex]);

  // Auto-dismiss toast message after 2 seconds
  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => {
      setToastMessage(null);
    }, 2200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  return {
    bgIndex,
    currentBg: BACKGROUND_IMAGES[bgIndex] as BackgroundImageItem,
    allBgs: BACKGROUND_IMAGES,
    nextBg,
    prevBg,
    setIndex,
    toastMessage,
  };
}
