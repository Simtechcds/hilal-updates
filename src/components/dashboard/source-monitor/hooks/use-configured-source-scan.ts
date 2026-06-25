import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "@/components/ui/sonner";
import { mergeScanResult } from "@/lib/audio-sources/merge-scan-results";
import type { SourceScanSummary } from "@/lib/audio-sources/index";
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

      const { results, completedAt, loadedItems } = await runConfiguredSourceScan({
        megaFolderLinks: megaFolderLinksRef.current,
        onSourceResult: handleSourceResult,
      });
      const completedNotice = `Scan completed at ${completedAt}`;

      setScanResults(results);
      setLastScanLabel(completedAt);
      setScanNotice(completedNotice);
      persistSourceScanCache({
        results,
        lastScanLabel: completedAt,
        scanNotice: completedNotice,
      });

      if (loadedItems === 0) {
        const sourceHints = results
          .map((result) => `${result.sourceName}: ${result.message}`)
          .join(" · ");
        toast.warning("Scan finished with no audio files", {
          description:
            sourceHints ||
            "Run npm run dev and keep the terminal open so /api scan routes are available.",
        });
      } else {
        toast.success("Audio sources scan completed", {
          description: `${loadedItems} result${loadedItems === 1 ? "" : "s"} loaded across ${results.length} sources.`,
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

    if (readCachedSourceScanResults().length > 0) {
      return;
    }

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
  };
};
