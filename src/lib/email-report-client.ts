import { apiFetch } from "@/lib/api-client";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/types";

const SOURCE_LABELS: Record<string, string> = {
  "masjid-site": "Masjid Site",
  "mega-drive": "MEGA",
  mixlr: "Mixlr",
  livemasjid: "Live Masjid",
};

const itemKey = (item: SourceScanItem) => {
  const audioUrl = item.audioUrl?.trim().toLowerCase().replace(/\/+$/, "");
  if (audioUrl) return `url:${audioUrl}`;
  const id = item.id?.trim().toLowerCase();
  return id ? `id:${id}` : "";
};

/** Tell the server about audio that this scan added. The first archive load stays quiet. */
export const reportNewlyFoundSourceAudio = (
  previous: SourceScanSummary[],
  merged: SourceScanSummary[],
) => {
  const hadArchive = previous.some((result) => result.items.length > 0);
  if (!hadArchive) return;

  const known = new Set(
    previous.flatMap((result) => result.items.map(itemKey)).filter(Boolean),
  );
  const fresh = [];
  const seen = new Set<string>();

  for (const result of merged) {
    for (const item of result.items) {
      const key = itemKey(item);
      const title = item.title?.trim();
      if (!key || !title || known.has(key) || seen.has(key)) continue;
      seen.add(key);
      fresh.push({
        key,
        title,
        source: SOURCE_LABELS[result.provider] || result.sourceName || result.provider,
      });
    }
  }

  if (!fresh.length) return;

  void apiFetch("/api/email-report", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "found", items: fresh.slice(0, 40) }),
  }).catch(() => undefined);
};
