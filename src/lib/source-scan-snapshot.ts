import type { SourceScanSummary } from "@/lib/audio-sources/index";

export type SourceScanSnapshot = {
  scanResults: SourceScanSummary[];
  lastScanLabel: string | null;
  existingMatchCounts: Record<string, number>;
  newSourceCount: number;
  reviewSourceCount: number;
  csvItemCount: number;
  rssItemCount: number;
  enabledRssFeedCount: number;
  isScanning: boolean;
  lastScanError: string | null;
};

export const emptySourceScanSnapshot = (): SourceScanSnapshot => ({
  scanResults: [],
  lastScanLabel: null,
  existingMatchCounts: {},
  newSourceCount: 0,
  reviewSourceCount: 0,
  csvItemCount: 0,
  rssItemCount: 0,
  enabledRssFeedCount: 0,
  isScanning: false,
  lastScanError: null,
});
