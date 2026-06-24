import type { SourceScanSummary } from "@/lib/audio-sources/index";
import { safeStorage } from "@/lib/safe-storage";

const SCAN_RESULTS_KEY = "ihilal.source-scan.results";
const SCAN_META_KEY = "ihilal.source-scan.meta";

type CachedSourceScanMeta = {
  lastScanLabel: string | null;
  scanNotice: string | null;
};

export const readCachedSourceScanResults = (): SourceScanSummary[] => {
  const parsed = safeStorage.getJSON<unknown>(SCAN_RESULTS_KEY, []);
  if (!Array.isArray(parsed)) {
    return [];
  }

  return parsed.filter(
    (entry): entry is SourceScanSummary =>
      Boolean(entry) &&
      typeof entry === "object" &&
      typeof (entry as SourceScanSummary).provider === "string" &&
      Array.isArray((entry as SourceScanSummary).items),
  );
};

export const readCachedSourceScanMeta = (): CachedSourceScanMeta => {
  const parsed = safeStorage.getJSON<Partial<CachedSourceScanMeta>>(SCAN_META_KEY, {});
  return {
    lastScanLabel: typeof parsed.lastScanLabel === "string" ? parsed.lastScanLabel : null,
    scanNotice: typeof parsed.scanNotice === "string" ? parsed.scanNotice : null,
  };
};

export const persistSourceScanCache = ({
  results,
  lastScanLabel,
  scanNotice,
}: {
  results: SourceScanSummary[];
  lastScanLabel: string | null;
  scanNotice: string | null;
}) => {
  safeStorage.setJSON(SCAN_RESULTS_KEY, results);
  safeStorage.setJSON(SCAN_META_KEY, { lastScanLabel, scanNotice });
};

export const clearSourceScanCache = () => {
  safeStorage.set(SCAN_RESULTS_KEY, "");
  safeStorage.set(SCAN_META_KEY, "");
};
