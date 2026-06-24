import type { SourceScanSnapshot } from "@/lib/source-scan-snapshot";

export const getPendingEmptyStateDetail = (scanSnapshot: SourceScanSnapshot) => {
  if (scanSnapshot.isScanning) {
    return "A source scan is running now. New items will appear here when sent for tagging.";
  }

  if (scanSnapshot.lastScanLabel) {
    return `Last scan at ${scanSnapshot.lastScanLabel}. Send new recordings from Sources, or enable auto-process in Rules & triggers.`;
  }

  return "Run a scan and send audio to process, or enable auto-process in Rules & triggers.";
};

export const getReviewEmptyStateDetail = (scanSnapshot: SourceScanSnapshot) => {
  if (scanSnapshot.reviewSourceCount > 0) {
    return `${scanSnapshot.reviewSourceCount} new item${scanSnapshot.reviewSourceCount === 1 ? "" : "s"} waiting in Sources — send them to Approve from the review tab.`;
  }

  if (scanSnapshot.lastScanLabel) {
    return `No new recordings since the last scan at ${scanSnapshot.lastScanLabel}. Complete metadata on tagging items and send them to Approve.`;
  }

  return "Complete metadata on a tagging item and send it to process to populate this queue.";
};
