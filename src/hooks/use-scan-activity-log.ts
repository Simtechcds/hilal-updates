import { useEffect, useRef } from "react";
import type { SourceScanSnapshot } from "@/lib/source-scan-snapshot";

type RecordActivityFn = (input: {
  category: "publish" | "queue" | "scan" | "system";
  level: "success" | "error" | "info" | "warning";
  title: string;
  message: string;
  notify?: boolean;
  notificationCategory?: "system" | "source" | "review";
  notificationTitle?: string;
  notificationDescription?: string;
}) => void;

type UseScanActivityLogParams = {
  scanSnapshot: SourceScanSnapshot;
  recordActivity: RecordActivityFn;
};

export const useScanActivityLog = ({ scanSnapshot, recordActivity }: UseScanActivityLogParams) => {
  const wasScanningRef = useRef(false);
  const lastLoggedScanRef = useRef<string | null>(null);

  useEffect(() => {
    const wasScanning = wasScanningRef.current;
    wasScanningRef.current = scanSnapshot.isScanning;

    if (!wasScanning || scanSnapshot.isScanning) {
      return;
    }

    const scanKey = scanSnapshot.lastScanError
      ? `error:${scanSnapshot.lastScanError}`
      : scanSnapshot.lastScanLabel
        ? `success:${scanSnapshot.lastScanLabel}`
        : null;
    if (!scanKey || scanKey === lastLoggedScanRef.current) {
      return;
    }

    lastLoggedScanRef.current = scanKey;

    if (scanSnapshot.lastScanError) {
      recordActivity({
        category: "scan",
        level: "error",
        title: "Source scan failed",
        message: scanSnapshot.lastScanError,
        notify: true,
        notificationCategory: "system",
        notificationTitle: "Source scan failed",
        notificationDescription: scanSnapshot.lastScanError,
      });
      return;
    }

    const loadedItems = scanSnapshot.scanResults.reduce(
      (total, result) => total + result.items.length,
      0,
    );
    const sourceCount = scanSnapshot.scanResults.length;

    recordActivity({
      category: "scan",
      level: "success",
      title: "Source scan completed",
      message: `${loadedItems} result${loadedItems === 1 ? "" : "s"} loaded across ${sourceCount} source${sourceCount === 1 ? "" : "s"}.`,
    });

    if (scanSnapshot.newSourceCount > 0) {
      recordActivity({
        category: "scan",
        level: "info",
        title: "New audio found",
        message: `${scanSnapshot.newSourceCount} new item${scanSnapshot.newSourceCount === 1 ? "" : "s"} ready in Audio Sources.`,
        notify: true,
        notificationCategory: "source",
        notificationTitle: "Source scan found new audio",
        notificationDescription: `${scanSnapshot.newSourceCount} new item${scanSnapshot.newSourceCount === 1 ? "" : "s"} are ready to queue from Audio Sources.`,
      });
    }
  }, [recordActivity, scanSnapshot]);
};
