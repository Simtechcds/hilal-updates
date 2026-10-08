import type { MegaFolderLink } from "@/lib/mega-folder-links";
import { defaultMegaFolderLinks } from "@/lib/mega-folder-links";
import { apiFetch, readApiJson } from "../api-client";
import { createSourceScanSummary, isBrowserRuntime, sortSourceScanItemsByNewest } from "./shared";
import type { SourceScanItem, SourceScanSummary } from "./types";

// Held in a variable (not an inline string literal) so the bundler treats the
// Node-only worker import as fully dynamic and never pulls it into the client.
const MEGA_MANIFEST_WORKER_MODULE = "../../../worker/mega-manifest.js";

const dedupeAndSortMegaItems = (items: SourceScanItem[]) => {
  const seen = new Set<string>();
  const dedupedItems = items.filter((item) => {
    const key = item.title.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return sortSourceScanItemsByNewest(dedupedItems);
};

/** Keep only the folders still switched on in Settings. */
const onlyActiveFolders = (items: SourceScanItem[], activeFolderLinks: MegaFolderLink[]) => {
  const sections = new Set(activeFolderLinks.map((link) => link.section.trim().toLowerCase()));
  if (sections.size === 0) return items;
  const kept = items.filter((item) => sections.has(String(item.section ?? "").trim().toLowerCase()));
  return kept.length > 0 ? kept : items;
};

const readSavedMegaSummary = async (limit: number): Promise<SourceScanSummary> => {
  if (!isBrowserRuntime) {
    const { readMegaManifest, megaSummaryFromManifest } = await import(/* @vite-ignore */ MEGA_MANIFEST_WORKER_MODULE);
    return megaSummaryFromManifest(await readMegaManifest(), { limit }) as SourceScanSummary;
  }

  const response = await apiFetch(`/api/mega-manifest?summary=1&limit=${limit}`);
  const payload = await readApiJson<{ ok: boolean; error?: string; summary?: SourceScanSummary }>(response);
  if (!response.ok || !payload.ok || !payload.summary) {
    throw new Error(payload.error || "Saved MEGA list unavailable");
  }
  return payload.summary;
};

/**
 * MEGA items come from the saved list. While this page is open, a scan asks the
 * server to refresh that list at most every 15 minutes. The password is not sent.
 */
export async function scanMegaDriveSource({
  limit = 100,
  folderLinks = defaultMegaFolderLinks(),
}: {
  limit?: number;
  folderLinks?: MegaFolderLink[];
} = {}): Promise<SourceScanSummary> {
  const activeFolderLinks = folderLinks.length > 0 ? folderLinks : defaultMegaFolderLinks();
  const scanUrl = activeFolderLinks[0]?.shareUrl ?? "";

  try {
    if (isBrowserRuntime) {
      // The open dashboard may refresh the shared folders. The server skips this
      // when the list is under 15 minutes old, and it never sends the password.
      await apiFetch("/api/mega-refresh", { method: "POST" }).catch(() => undefined);
    }
    const saved = await readSavedMegaSummary(limit);
    const items = dedupeAndSortMegaItems(onlyActiveFolders(saved.items ?? [], activeFolderLinks));
    return createSourceScanSummary({
      ...saved,
      sourceName: "Mega Drive",
      provider: "mega-drive",
      scanUrl: saved.scanUrl || scanUrl,
      status: items.length > 0 ? "success" : saved.status,
      items,
    });
  } catch (error) {
    return createSourceScanSummary({
      sourceName: "Mega Drive",
      provider: "mega-drive",
      scanUrl,
      scannedAt: new Date().toISOString(),
      transport: "live",
      status: "error",
      message: `Saved MEGA list unavailable: ${error instanceof Error ? error.message : "request failed"}`,
      items: [],
    });
  }
}
