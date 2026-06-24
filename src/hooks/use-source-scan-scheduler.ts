import { useCallback, useEffect, useRef, useState } from "react";
import type { AutomationSettings } from "@/lib/automation-settings";

type UseSourceScanSchedulerOptions = {
  scanInterval: AutomationSettings["scanInterval"];
  isScanning: boolean;
};

export const useSourceScanScheduler = ({ scanInterval, isScanning }: UseSourceScanSchedulerOptions) => {
  const runScanRef = useRef<(() => Promise<void>) | null>(null);
  const isScanningRef = useRef(isScanning);
  const [scanPaused, setScanPaused] = useState(false);
  const [nextScanAt, setNextScanAt] = useState<number | null>(null);

  isScanningRef.current = isScanning;

  const registerRunScan = useCallback((runScan: () => Promise<void>) => {
    runScanRef.current = runScan;
  }, []);

  const triggerScanNow = useCallback(async () => {
    if (isScanningRef.current) {
      return;
    }

    await runScanRef.current?.();

    if (scanInterval !== "disabled") {
      const minutes = Number.parseInt(scanInterval, 10);
      if (Number.isFinite(minutes) && minutes > 0) {
        setNextScanAt(Date.now() + minutes * 60 * 1000);
      }
    }
  }, [scanInterval]);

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
      if (isScanningRef.current) {
        return;
      }

      void runScanRef.current?.();
      setNextScanAt(Date.now() + intervalMs);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [scanInterval, scanPaused]);

  return {
    registerRunScan,
    triggerScanNow,
    scanPaused,
    toggleScanPaused,
    nextScanAt,
  };
};
