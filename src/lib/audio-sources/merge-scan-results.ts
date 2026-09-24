import { sortSourceScanItemsByNewest } from "./shared";
import type { SourceScanItem, SourceScanSummary } from "./types";

const archiveItemKey = (item: SourceScanItem) => {
  const audioUrl = item.audioUrl?.trim().toLowerCase().replace(/\/+$/, "");
  if (audioUrl) {
    return `url:${audioUrl}`;
  }

  const id = item.id?.trim().toLowerCase();
  return id ? `id:${id}` : "";
};

/** Keep every file already saved, and let this check add or refresh matches. */
export const mergeArchiveItems = (previous: SourceScanItem[] = [], incoming: SourceScanItem[] = []) => {
  const merged = new Map<string, SourceScanItem>();

  for (const item of previous) {
    const key = archiveItemKey(item);
    if (key) {
      merged.set(key, item);
    }
  }

  let added = 0;
  for (const item of incoming) {
    const key = archiveItemKey(item);
    if (!key) {
      continue;
    }
    if (!merged.has(key)) {
      added += 1;
    }
    const prior = merged.get(key);
    merged.set(key, prior ? { ...prior, ...item } : item);
  }

  return {
    items: sortSourceScanItemsByNewest([...merged.values()]),
    added,
  };
};

const archiveMessage = (added: number, total: number) =>
  added > 0
    ? `Added ${added} new file${added === 1 ? "" : "s"}. Archive has ${total}.`
    : `No new files. Archive has ${total}.`;

/**
 * Fold one source check into the saved archive.
 * A failed or empty check keeps the files already stored.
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
    (next.status === "error" || next.items.length === 0) && previous.items.length > 0;

  const updated = current.slice();
  if (keepPreviousItems) {
    updated[index] = {
      ...next,
      items: previous.items,
      transport: previous.transport,
      status: previous.items.length > 0 ? "success" : next.status,
      message:
        next.status === "error"
          ? `${next.message} Archive still has ${previous.items.length} file${
              previous.items.length === 1 ? "" : "s"
            }.`
          : archiveMessage(0, previous.items.length),
    };
    return updated;
  }

  const { items, added } = mergeArchiveItems(previous.items, next.items);
  updated[index] = {
    ...next,
    items,
    status: items.length > 0 ? "success" : next.status,
    message: archiveMessage(added, items.length),
  };
  return updated;
};
