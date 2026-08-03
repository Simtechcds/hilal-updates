import type { SourceScanSummary } from "./types";

/**
 * Merge a per-provider scan into the current list.
 * Empty error results keep the previous items so a failed refresh does not wipe
 * last-known latest data from Import / New.
 */
export const mergeScanResult = (
  current: SourceScanSummary[],
  next: SourceScanSummary,
): SourceScanSummary[] => {
  const index = current.findIndex((result) => result.provider === next.provider);
  if (index === -1) {
    return [...current, next];
  }

  const previous = current[index];
  const keepPreviousItems =
    next.status === "error" && next.items.length === 0 && previous.items.length > 0;

  const updated = current.slice();
  updated[index] = keepPreviousItems
    ? {
        ...next,
        items: previous.items,
        transport: previous.transport,
        message: `${next.message} Showing last successful scan (${previous.items.length} item${
          previous.items.length === 1 ? "" : "s"
        }).`,
      }
    : next;
  return updated;
};
