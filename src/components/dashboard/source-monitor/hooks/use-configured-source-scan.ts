import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui/sonner";
import type { SourceScanSummary } from "@/lib/audio-sources/index";
import type { MegaFolderLink } from "@/lib/mega-folder-links";
import { persistMegaFolderLinks, readMegaFolderLinks } from "@/lib/mega-folder-links";
import { runConfiguredSourceScan } from "../scan-actions";

type UseConfiguredSourceScanOptions = {
  onRegisterRunScan?: (runScan: () => Promise<void>) => void;
};

/** Survives component remounts (e.g. HMR, tab unmount) so we don't auto-scan in a loop. */
let hasPerformedInitialSourceScan = false;

export const useConfiguredSourceScan = ({ onRegisterRunScan }: UseConfiguredSourceScanOptions = {}) => {
  const scanInFlightRef = useRef(false);
  const megaFolderLinksRef = useRef<MegaFolderLink[]>(readMegaFolderLinks());
  const [scanResults, setScanResults] = useState<SourceScanSummary[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [lastScanLabel, setLastScanLabel] = useState<string | null>(null);
  const [megaFolderLinks, setMegaFolderLinks] = useState<MegaFolderLink[]>(() => readMegaFolderLinks());
  const [editingMegaLinks, setEditingMegaLinks] = useState(false);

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
      setScanNotice("Scanning Masjid Site, Mega Drive, Mixlr, and Live Masjid...");
      const { results, completedAt, loadedItems } = await runConfiguredSourceScan({
        megaFolderLinks: megaFolderLinksRef.current,
      });
      setScanResults(results);
      setLastScanLabel(completedAt);
      setScanNotice(`Scan completed at ${completedAt}`);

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
