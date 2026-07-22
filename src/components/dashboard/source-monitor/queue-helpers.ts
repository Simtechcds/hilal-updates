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

const CATEGORY_WORD_PATTERN =
  /\b(morning|jumuah|jummah|jummuah|special|shubguzari|shubguzri|shubguzarie|jalsa|ramadaan|ramadan|taraweeh|nikah|fajr|eid|after\s*as[ar]r?|after\s*maghrib|haya+tus|saturday)\b/i;

/**
 * Keep MEGA programme section on the queued item so metadata/thumbs resolve
 * correctly when the filename is date-only (e.g. 16-July-2026.mp3).
 */
export const createPendingAudioItem = (result: SourceScanSummary, item: SourceScanItem): AudioItem => {
  const section = item.section?.trim();
  const source = section ? `${result.sourceName} · ${section}` : result.sourceName;

  let title = item.title?.trim() || "Untitled audio";
  if (section && !title.includes("•") && !CATEGORY_WORD_PATTERN.test(title)) {
    title = `${section} • ${title}`;
  }

  return {
    id: `${result.provider}:${item.id}`,
    title,
    source,
    duration: item.duration ?? "—",
    size: item.size ?? "—",
    detectedTime: item.recordedAt
      ? `Recorded ${item.recordedAt}`
      : `Scanned ${formatScanTimestamp(result.scannedAt)}`,
    status: "pending",
    audioUrl: item.audioUrl,
  };
};
