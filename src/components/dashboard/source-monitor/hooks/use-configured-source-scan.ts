import { startTransition, useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "@/components/ui/sonner";
import { mergeScanResult } from "@/lib/audio-sources/merge-scan-results";
import { reportNewlyFoundSourceAudio } from "@/lib/email-report-client";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/index";
import {
  MEGA_SESSION_CONNECTED_EVENT,
  repairMegaItem,
  resolveMegaShareUrlForItem,
  verifyMegaShares,
  type MegaVerifyReport,
} from "@/lib/mega-health";
import type { MegaFolderLink } from "@/lib/mega-folder-links";
import { persistMegaFolderLinks, readMegaFolderLinks } from "@/lib/mega-folder-links";
import {
  hydrateSourceScanCacheFromDisk,
  persistSourceScanCache,
  readCachedSourceScanMeta,
  readCachedSourceScanResults,
} from "@/lib/source-scan-cache";
import { refreshCatalogueCache, runConfiguredSourceScan } from "../scan-actions";
import { notifyCatalogueUpdated } from "@/lib/catalogue-updated";
import { runWhenIdle } from "@/lib/run-when-idle";
import { claimInitialSourceScan, bumpSourceScanGeneration } from "@/lib/source-scan-session";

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

export const useConfiguredSourceScan = ({
  onRegisterRunScan,
}: UseConfiguredSourceScanOptions = {}): ConfiguredSourceScanApi => {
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
  const scanResultsRef = useRef(scanResults);
  useEffect(() => {
    scanResultsRef.current = scanResults;
  }, [scanResults]);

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
      setScanNotice("Checking for new files. The lists you are using stay as they are.");

      const { results, completedAt } = await runConfiguredSourceScan({
        megaFolderLinks: megaFolderLinksRef.current,
      });
      const completedNotice = `Scan completed at ${completedAt}`;
      const previousResults = scanResultsRef.current;
      const merged = results.reduce(
        (archive, result) => mergeScanResult(archive, result),
        previousResults,
      );
      reportNewlyFoundSourceAudio(previousResults, merged);
      scanResultsRef.current = merged;
      startTransition(() => {
        setScanResults(merged);
        setLastScanLabel(completedAt);
        setScanNotice(completedNotice);
      });
      bumpSourceScanGeneration();
      runWhenIdle(() => {
        persistSourceScanCache({
          results: merged,
          lastScanLabel: completedAt,
          scanNotice: completedNotice,
        });
        void refreshCatalogueCache()
          .then((catalogue) => {
            if (catalogue.length > 0) {
              notifyCatalogueUpdated();
            }
          })
          .catch(() => undefined);
      });

      const loadedItems = merged.reduce((total, result) => total + result.items.length, 0);
      if (loadedItems === 0) {
        const sourceHints = merged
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
    const onConnected = () => {
      void runScanRef.current();
    };
    window.addEventListener(MEGA_SESSION_CONNECTED_EVENT, onConnected);
    return () => window.removeEventListener(MEGA_SESSION_CONNECTED_EVENT, onConnected);
  }, []);

  useEffect(() => {
    // Site load reads the saved archive. A live check runs only from Scan
    // or the interval, and that check merges new files into the same JSON.
    // An empty archive gets one bootstrap scan.
    if (!claimInitialSourceScan()) {
      return;
    }

    void (async () => {
      const hadLocal = readCachedSourceScanResults().length > 0;
      if (!hadLocal) {
        const hydrated = await hydrateSourceScanCacheFromDisk();
        if (hydrated) {
          const results = readCachedSourceScanResults();
          const meta = readCachedSourceScanMeta();
          scanResultsRef.current = results;
          setScanResults(results);
          setLastScanLabel(meta.lastScanLabel);
          lastScanLabelRef.current = meta.lastScanLabel;
          setScanNotice(
            meta.scanNotice ??
              (meta.lastScanLabel
                ? `Showing saved scan (${meta.lastScanLabel})`
                : "Showing saved scan from disk"),
          );
        }
      }

      const cachedCount = readCachedSourceScanResults().length;
      if (cachedCount > 0) {
        const label = lastScanLabelRef.current;
        setScanNotice(
          label
            ? `Showing saved archive (${label}). Scan checks for new files only.`
            : "Showing saved archive. Scan checks for new files only.",
        );
        return;
      }

      void runScanRef.current();
    })();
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
