import { useCallback, useRef } from "react";

type UseSourceScanSchedulerOptions = {
  isScanning: boolean;
};

/** Manual "Scan now" in this browser. Automatic runs belong to the Modal worker. */
export const useSourceScanScheduler = ({ isScanning }: UseSourceScanSchedulerOptions) => {
  const runScanRef = useRef<(() => Promise<void>) | null>(null);
  const isScanningRef = useRef(isScanning);

  isScanningRef.current = isScanning;

  const registerRunScan = useCallback((runScan: () => Promise<void>) => {
    runScanRef.current = runScan;
  }, []);

  const triggerScanNow = useCallback(async () => {
    if (isScanningRef.current) {
      return;
    }

    await runScanRef.current?.();
  }, []);

  return {
    registerRunScan,
    triggerScanNow,
  };
};
