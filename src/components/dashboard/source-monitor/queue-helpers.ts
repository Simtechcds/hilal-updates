import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/index";
import type { AudioItem, Source } from "@/types/dashboard";
import type { SourceMonitorProps } from "./types";
import { formatScanTimestamp } from "./utils";

export const REVIEW_READY_PROVIDERS = new Set<Source["provider"]>(["masjid-site", "mega-drive", "mixlr"]);
const RERUNABLE_PROVIDERS = REVIEW_READY_PROVIDERS;

export const resolveSourceTab = (sourceView: SourceMonitorProps["sourceView"]) => {
  if (sourceView === "existing") {
    return "existing";
  }

  if (sourceView === "new") {
    return "new";
  }

  return "review";
};

export const canQueueScanItem = (
  provider: Source["provider"],
  item: SourceScanItem,
  queuedIds: Set<string>,
) => {
  const queueId = `${provider}:${item.id}`;

  if (queuedIds.has(queueId)) {
    return false;
  }

  if (item.state === "new") {
    return true;
  }

  return item.state === "duplicate" && RERUNABLE_PROVIDERS.has(provider);
};

export const createPendingAudioItem = (result: SourceScanSummary, item: SourceScanItem): AudioItem => ({
  id: `${result.provider}:${item.id}`,
  title: item.title,
  source: result.sourceName,
  duration: item.duration ?? "—",
  size: item.size ?? "—",
  detectedTime: item.recordedAt ? `Recorded ${item.recordedAt}` : `Scanned ${formatScanTimestamp(result.scannedAt)}`,
  status: "pending",
  audioUrl: item.audioUrl,
});
