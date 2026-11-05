import { sortSourceScanItemsByNewest } from "@/lib/audio-sources/shared";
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
