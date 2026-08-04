/**
 * Session-level scan coordination so login pre-scan and Index mount
 * never run two full source scans at the same time (causes UI flashing).
 */

let initialScanClaimed = false;
let scanGeneration = 0;

/** Claim the one-shot initial scan. Returns false if already claimed. */
export const claimInitialSourceScan = (): boolean => {
  if (initialScanClaimed) {
    return false;
  }
  initialScanClaimed = true;
  return true;
};

/** Allow the next Index mount (e.g. after logout → login) to run one initial scan. */
export const resetInitialSourceScanClaim = (): void => {
  initialScanClaimed = false;
};

export const hasClaimedInitialSourceScan = (): boolean => initialScanClaimed;

/** Bump whenever a scan cycle finishes — useful for UI identity checks. */
export const bumpSourceScanGeneration = (): number => {
  scanGeneration += 1;
  return scanGeneration;
};

export const getSourceScanGeneration = (): number => scanGeneration;

/** Stable key so snapshot setState can no-op when counts/items did not change. */
export const buildSourceScanSnapshotKey = (snapshot: {
  newSourceCount: number;
  reviewSourceCount: number;
  csvItemCount: number;
  rssItemCount: number;
  isScanning: boolean;
  lastScanLabel: string | null;
  lastScanError: string | null;
  scanResults: Array<{
    provider: string;
    items: Array<{ id: string; state?: string }>;
  }>;
}): string => {
  const parts = snapshot.scanResults.map((result) => {
    const newCount = result.items.filter((item) => item.state === "new").length;
    return `${result.provider}:${result.items.length}:${newCount}`;
  });
  return [
    snapshot.newSourceCount,
    snapshot.reviewSourceCount,
    snapshot.csvItemCount,
    snapshot.rssItemCount,
    snapshot.isScanning ? 1 : 0,
    snapshot.lastScanLabel ?? "",
    snapshot.lastScanError ?? "",
    parts.join(","),
  ].join("|");
};
