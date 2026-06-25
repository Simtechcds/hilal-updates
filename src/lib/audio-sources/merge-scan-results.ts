import type { SourceScanSummary } from "./types";

export const mergeScanResult = (
  current: SourceScanSummary[],
  next: SourceScanSummary,
): SourceScanSummary[] => {
  const index = current.findIndex((result) => result.provider === next.provider);
  if (index === -1) {
    return [...current, next];
  }

  const updated = current.slice();
  updated[index] = next;
  return updated;
};
