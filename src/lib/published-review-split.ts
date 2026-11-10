import { lectureDateMs, sortSourceScanItemsByNewest } from "@/lib/audio-sources/shared";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/types";
import type { AutoRunRow } from "@/hooks/use-auto-publish-review";

const SOURCES = [
  { provider: "masjid-site", label: "Masjid Site" },
  { provider: "mega-drive", label: "MEGA" },
] as const;

const lectureWhen = (item: SourceScanItem) => {
  const recorded = item.recordedAt?.trim();
  if (!recorded) return "";
  return recorded.length > 10 ? recorded.slice(0, 10) : recorded;
};

/** Published lectures from the latest MEGA and Masjid Site scan, and the ones still not published. */
export const publishedReviewSplit = (results: SourceScanSummary[]) => {
  const seen = new Set<string>();
  const updated: AutoRunRow[] = [];
  const notUpdated: AutoRunRow[] = [];

  for (const source of SOURCES) {
    const result = results.find((entry) => entry.provider === source.provider);
    const items = sortSourceScanItemsByNewest(result?.items ?? []);
    for (const item of items) {
      const title = item.title?.trim();
      if (!title) continue;
      const published = item.state === "duplicate" && Boolean(item.matchReason);
      const unpublished = item.state === "new";
      if (!published && !unpublished) continue;
      const key = title.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const row = {
        title,
        source: [source.label, item.section?.trim()].filter(Boolean).join(" · "),
        reason: unpublished ? "Not published" : lectureWhen(item),
        audioUrl: item.audioUrl || "",
        section: item.section?.trim() || "",
        recordedAt: lectureWhen(item),
      };
      if (unpublished) notUpdated.push(row);
      else updated.push(row);
    }
  }

  return { updated, notUpdated };
};

const DAY_MS = 24 * 60 * 60 * 1000;
/** About a month of lectures. Each Load more step adds another one. */
export const REVIEW_MONTH_DAYS = 31;

const reviewRowMs = (row: { recordedAt?: string; title?: string }) => {
  const recorded = lectureDateMs(row.recordedAt);
  if (Number.isFinite(recorded)) return recorded;
  return lectureDateMs(row.title);
};

/** Keep the latest months. Lectures with no date stay in the first window. */
export const reviewWindow = (rows: AutoRunRow[], months: number, now = new Date()) => {
  const days = Math.max(1, months) * REVIEW_MONTH_DAYS;
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - (days - 1) * DAY_MS;
  const visible: AutoRunRow[] = [];
  let older = 0;
  for (const row of rows) {
    const ms = reviewRowMs(row);
    if (!Number.isFinite(ms) || ms >= start) visible.push(row);
    else older += 1;
  }
  return { visible, older };
};
