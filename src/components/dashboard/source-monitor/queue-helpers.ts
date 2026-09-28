import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/index";
import type { AudioItem, Source } from "@/types/dashboard";
import type { SourceMonitorProps } from "./types";
import { sortSourceScanItemsByNewest, sourceLectureKey } from "@/lib/audio-sources/shared";
import { MEGA_SECTION_PRIORITY } from "./constants";
import {
  formatScanTimestamp,
  getMasjidSiteSection,
  getMegaSection,
  sortItemsByRecordedDateDesc,
} from "./utils";
import { getSourceScanItemDateToken } from "./utils-existing-match";

export const REVIEW_READY_PROVIDERS = new Set<Source["provider"]>(["masjid-site", "mega-drive", "mixlr"]);
const RERUNABLE_PROVIDERS = REVIEW_READY_PROVIDERS;

const IMPORT_PREVIEW_LIMIT = 10;

/** Import tab: newest N per programme section so Special is not crowded out by Morning/Jumuah. */
export const takeImportPreviewItems = (
  result: SourceScanSummary | undefined,
  limit = IMPORT_PREVIEW_LIMIT,
): SourceScanItem[] => {
  if (!result?.items.length) {
    return [];
  }

  const seenLectures = new Set<string>();
  const items = result.items.filter((item) => {
    const key = sourceLectureKey(item);
    if (!key) {
      return true;
    }
    if (seenLectures.has(key)) {
      return false;
    }
    seenLectures.add(key);
    return true;
  });
  const { provider } = result;

  if (provider === "mega-drive") {
    const bySection = new Map<string, SourceScanItem[]>();
    for (const item of items) {
      const section = getMegaSection(item);
      const bucket = bySection.get(section) ?? [];
      bucket.push(item);
      bySection.set(section, bucket);
    }

    const merged: SourceScanItem[] = [];
    const sectionOrder = [
      ...MEGA_SECTION_PRIORITY,
      ...[...bySection.keys()].filter(
        (section) => !MEGA_SECTION_PRIORITY.includes(section as (typeof MEGA_SECTION_PRIORITY)[number]),
      ),
    ];

    for (const section of sectionOrder) {
      const sectionItems = bySection.get(section);
      if (!sectionItems?.length) continue;
      merged.push(
        ...sortItemsByRecordedDateDesc(sectionItems, getSourceScanItemDateToken).slice(0, limit),
      );
    }

    return sortItemsByRecordedDateDesc(merged, getSourceScanItemDateToken);
  }

  if (provider === "masjid-site") {
    const bySection = new Map<string, SourceScanItem[]>();
    for (const item of items) {
      const section = getMasjidSiteSection(item) ?? "Other";
      const bucket = bySection.get(section) ?? [];
      bucket.push(item);
      bySection.set(section, bucket);
    }

    const merged: SourceScanItem[] = [];
    for (const sectionItems of bySection.values()) {
      merged.push(...sortSourceScanItemsByNewest(sectionItems).slice(0, limit));
    }

    return sortSourceScanItemsByNewest(merged);
  }

  return sortSourceScanItemsByNewest(items).slice(0, limit);
};

export const resolveSourceTab = (sourceView: SourceMonitorProps["sourceView"]) => {
  if (sourceView === "existing") {
    return "existing";
  }

  return "new";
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

/**
 * Keep MEGA programme section on the queued item so metadata/thumbs resolve
 * correctly when the filename is date-only (e.g. 16-July-2026.mp3).
 */
export const createPendingAudioItem = (result: SourceScanSummary, item: SourceScanItem): AudioItem => {
  const section = item.section?.trim();
  const source = section ? `${result.sourceName} · ${section}` : result.sourceName;

  let title = item.title?.trim() || "Untitled audio";
  // Always keep the MEGA/Masjid programme on the title so Special (and others) survive re-parse
  // even when the filename already contains an unrelated category word (e.g. "Program").
  if (section) {
    const alreadyPrefixed =
      title.includes("•") || new RegExp(`^${section}\\b`, "i").test(title);
    if (!alreadyPrefixed) {
      title = `${section} • ${title}`;
    }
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
