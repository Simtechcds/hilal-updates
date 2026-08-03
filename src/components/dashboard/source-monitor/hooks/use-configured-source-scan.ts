import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "@/components/ui/sonner";
import { mergeScanResult } from "@/lib/audio-sources/merge-scan-results";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/index";
import {
  repairMegaItem,
  resolveMegaShareUrlForItem,
  verifyMegaShares,
  type MegaVerifyReport,
} from "@/lib/mega-health";
import type { MegaFolderLink } from "@/lib/mega-folder-links";
import { persistMegaFolderLinks, readMegaFolderLinks } from "@/lib/mega-folder-links";
import {
  persistSourceScanCache,
  readCachedSourceScanMeta,
  readCachedSourceScanResults,
} from "@/lib/source-scan-cache";
import { runConfiguredSourceScan } from "../scan-actions";

type UseConfiguredSourceScanOptions = {
  onRegisterRunScan?: (runScan: () => Promise<void>) => void;
};

export type ConfiguredSourceScanApi = {
  scanResults: SourceScanSummary[];
  scanError: string | null;
  isScanning: boolean;
  scanNotice: string | null;
  lastScanLabel: string | null;
  megaFolderLinks: MegaFolderLink[];
  editingMegaLinks: boolean;
  setEditingMegaLinks: Dispatch<SetStateAction<boolean>>;
  updateMegaFolderLink: (section: string, shareUrl: string) => void;
  runScan: () => Promise<void>;
  megaVerifyReport: MegaVerifyReport | null;
  isMegaVerifying: boolean;
  repairingMegaItemIds: Set<string>;
  repairMegaScanItem: (item: SourceScanItem) => Promise<void>;
  verifyMegaSharedLinks: () => Promise<void>;
};

/** Survives component remounts (e.g. HMR) so we don't auto-scan in a loop. */
let hasPerformedInitialSourceScan = false;

export const useConfiguredSourceScan = ({ onRegisterRunScan }: UseConfiguredSourceScanOptions = {}): ConfiguredSourceScanApi => {
  const scanInFlightRef = useRef(false);
  const megaFolderLinksRef = useRef<MegaFolderLink[]>(readMegaFolderLinks());
  const lastScanLabelRef = useRef<string | null>(readCachedSourceScanMeta().lastScanLabel);
  const [scanResults, setScanResults] = useState<SourceScanSummary[]>(() => readCachedSourceScanResults());
  const [scanError, setScanError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(() => readCachedSourceScanMeta().scanNotice);
  const [lastScanLabel, setLastScanLabel] = useState<string | null>(() => readCachedSourceScanMeta().lastScanLabel);
  const [megaFolderLinks, setMegaFolderLinks] = useState<MegaFolderLink[]>(() => readMegaFolderLinks());
  const [editingMegaLinks, setEditingMegaLinks] = useState(false);
  const [megaVerifyReport, setMegaVerifyReport] = useState<MegaVerifyReport | null>(null);
  const [isMegaVerifying, setIsMegaVerifying] = useState(false);
  const [repairingMegaItemIds, setRepairingMegaItemIds] = useState<Set<string>>(() => new Set());

  lastScanLabelRef.current = lastScanLabel;
  megaFolderLinksRef.current = megaFolderLinks;

  useEffect(() => {
    persistMegaFolderLinks(megaFolderLinks);
  }, [megaFolderLinks]);

  const updateMegaFolderLink = useCallback((section: string, shareUrl: string) => {
    setMegaFolderLinks((current) =>
      current.map((folder) => (folder.section === section ? { ...folder, shareUrl } : folder)),
    );
  }, []);

  const applyRepairedMegaItem = useCallback((itemId: string, repaired: Awaited<ReturnType<typeof repairMegaItem>>) => {
    setScanResults((current) => {
      const updated = current.map((result) => {
        if (result.provider !== "mega-drive") {
          return result;
        }

        return {
          ...result,
          items: result.items.map((item) =>
            item.id === itemId
              ? {
                  ...item,
                  id: repaired.audioUrl ?? item.id,
                  title: repaired.title,
                  audioUrl: repaired.audioUrl,
                  needsRepair: false,
                }
              : item,
          ),
        };
      });

      persistSourceScanCache({
        results: updated,
        lastScanLabel: lastScanLabelRef.current,
        scanNotice: repaired.message,
      });
      return updated;
    });
  }, []);

  const repairMegaScanItem = useCallback(async (item: SourceScanItem) => {
    const shareUrl = resolveMegaShareUrlForItem(item, megaFolderLinksRef.current);
    if (!shareUrl) {
      toast.error("MEGA repair failed", { description: "No share URL found for this item." });
      return;
    }

    setRepairingMegaItemIds((current) => new Set(current).add(item.id));

    try {
      const repaired = await repairMegaItem({
        shareUrl,
        section: item.section,
        audioUrl: item.audioUrl,
        megaFileId: item.megaFileId,
        megaTimestamp: item.megaTimestamp,
      });

      applyRepairedMegaItem(item.id, repaired);
    } catch (error) {
      const message = error instanceof Error ? error.message : "MEGA repair failed.";
      toast.error("MEGA repair failed", { description: message });
    } finally {
      setRepairingMegaItemIds((current) => {
        const next = new Set(current);
        next.delete(item.id);
        return next;
      });
    }
  }, [applyRepairedMegaItem]);

  const verifyMegaSharedLinks = useCallback(async () => {
    setIsMegaVerifying(true);

    try {
      const report = await verifyMegaShares({ folderLinks: megaFolderLinksRef.current });
      setMegaVerifyReport(report);

      if (report.needsRepairCount > 0) {
        toast.warning("MEGA verify: repair needed", { description: report.message });
      } else if (report.mismatchCount > 0) {
        toast.warning("MEGA verify: count mismatch", { description: report.message });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "MEGA verify failed.";
      toast.error("MEGA verify failed", { description: message });
    } finally {
      setIsMegaVerifying(false);
    }
  }, []);

  const runScan = useCallback(async () => {
    if (scanInFlightRef.current) {
      return;
    }

    scanInFlightRef.current = true;

    try {
      setIsScanning(true);
      setScanError(null);
      setScanNotice("Refreshing sources — previous results stay visible until each source updates...");

      const handleSourceResult = (result: SourceScanSummary) => {
        setScanResults((current) => {
          const merged = mergeScanResult(current, result);
          persistSourceScanCache({
            results: merged,
            lastScanLabel: lastScanLabelRef.current,
            scanNotice: `Updated ${result.sourceName} (${result.items.length} item${result.items.length === 1 ? "" : "s"})`,
          });
          return merged;
        });
        setScanNotice(
          `Updated ${result.sourceName} (${result.items.length} item${result.items.length === 1 ? "" : "s"})...`,
        );
      };

      const { results, completedAt } = await runConfiguredSourceScan({
        megaFolderLinks: megaFolderLinksRef.current,
        onSourceResult: handleSourceResult,
      });
      const completedNotice = `Scan completed at ${completedAt}`;

      // Fold raw scan outcomes onto current state so empty errors do not wipe cache.
      let mergedForToast: SourceScanSummary[] = results;
      setScanResults((current) => {
        const merged = results.reduce(
          (acc, result) => mergeScanResult(acc, result),
          current,
        );
        mergedForToast = merged;
        persistSourceScanCache({
          results: merged,
          lastScanLabel: completedAt,
          scanNotice: completedNotice,
        });
        return merged;
      });
      setLastScanLabel(completedAt);
      setScanNotice(completedNotice);

      const loadedItems = mergedForToast.reduce((total, result) => total + result.items.length, 0);
      if (loadedItems === 0) {
        const sourceHints = mergedForToast
          .map((result) => `${result.sourceName}: ${result.message}`)
          .join(" · ");
        toast.warning("Scan finished with no audio files", {
          description:
            sourceHints ||
            "Run npm run dev and keep the terminal open so /api scan routes are available.",
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to scan audio sources.";
      setScanError(message);
      setScanNotice("Scan failed. Please try again.");
      toast.error("Audio sources scan failed", {
        description: message,
      });
    } finally {
      scanInFlightRef.current = false;
      setIsScanning(false);
    }
  }, []);

  const runScanRef = useRef(runScan);
  runScanRef.current = runScan;

  useEffect(() => {
    if (hasPerformedInitialSourceScan) {
      return;
    }

    hasPerformedInitialSourceScan = true;

    // Always run a fresh scan on mount so Sources, Existing and New
    // always reflect the latest audio — cached results stay visible
    // during the scan while each source updates in the background.
    void runScanRef.current();
  }, []);

  useEffect(() => {
    onRegisterRunScan?.(() => runScanRef.current());
  }, [onRegisterRunScan]);

  return {
    scanResults,
    scanError,
    isScanning,
    scanNotice,
    lastScanLabel,
    megaFolderLinks,
    editingMegaLinks,
    setEditingMegaLinks,
    updateMegaFolderLink,
    runScan,
    megaVerifyReport,
    isMegaVerifying,
    repairingMegaItemIds,
    repairMegaScanItem,
    verifyMegaSharedLinks,
  };
};
