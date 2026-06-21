import { useCallback, useEffect, useRef, useState } from "react";
import type { AutomationSettings } from "@/lib/automation-settings";

type UseSourceScanSchedulerOptions = {
  scanInterval: AutomationSettings["scanInterval"];
  isScanning: boolean;
};

export const useSourceScanScheduler = ({ scanInterval, isScanning }: UseSourceScanSchedulerOptions) => {
  const runScanRef = useRef<(() => Promise<void>) | null>(null);
  const [scanPaused, setScanPaused] = useState(false);
  const [nextScanAt, setNextScanAt] = useState<number | null>(null);

  const registerRunScan = useCallback((runScan: () => Promise<void>) => {
    runScanRef.current = runScan;
  }, []);

  const triggerScanNow = useCallback(async () => {
    if (isScanning) {
      return;
    }

    await runScanRef.current?.();

    if (scanInterval !== "disabled") {
      const minutes = Number.parseInt(scanInterval, 10);
      if (Number.isFinite(minutes) && minutes > 0) {
        setNextScanAt(Date.now() + minutes * 60 * 1000);
      }
    }
  }, [isScanning, scanInterval]);

  const toggleScanPaused = useCallback(() => {
    setScanPaused((current) => !current);
  }, []);

  useEffect(() => {
    if (scanInterval === "disabled" || scanPaused) {
      setNextScanAt(null);
      return;
    }

    const minutes = Number.parseInt(scanInterval, 10);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      setNextScanAt(null);
      return;
    }

    const intervalMs = minutes * 60 * 1000;
    setNextScanAt(Date.now() + intervalMs);

    const timer = window.setInterval(() => {
      if (isScanning) {
        return;
      }

      void runScanRef.current?.();
      setNextScanAt(Date.now() + intervalMs);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [scanInterval, scanPaused, isScanning]);

  return {
    registerRunScan,
    triggerScanNow,
    scanPaused,
    toggleScanPaused,
    nextScanAt,
  };
};
