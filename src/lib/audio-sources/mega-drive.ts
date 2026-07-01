import type { MegaFolderLink } from "@/lib/mega-folder-links";
import { defaultMegaFolderLinks } from "@/lib/mega-folder-links";
import { apiFetch, readApiJson } from "../api-client";
import { createSourceScanSummary, isBrowserRuntime } from "./shared";
import type { SourceScanItem, SourceScanSummary } from "./types";

// Held in a variable (not an inline string literal) so the bundler treats the
// Node-only worker import as fully dynamic and never pulls it into the client.
const MEGA_SCAN_WORKER_MODULE = "../../../worker/mega-scan-service.js";
const MEGA_ENRICH_WORKER_MODULE = "../../../worker/mega-enrich-service.js";

const dedupeAndSortMegaItems = (items: SourceScanItem[]) => {
  const seen = new Set<string>();
  const dedupedItems = items.filter((item) => {
    const key = item.title.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  dedupedItems.sort((a, b) => {
    const ta = a.recordedAt ? new Date(a.recordedAt).getTime() : 0;
    const tb = b.recordedAt ? new Date(b.recordedAt).getTime() : 0;
    if (ta !== tb) return tb - ta;
    
    const aTs = a.megaTimestamp || 0;
    const bTs = b.megaTimestamp || 0;
    return bTs - aTs;
  });

  return dedupedItems;
};

const buildMegaScanSummary = ({
  items,
  errors,
  activeFolderLinks,
  scanUrl,
  scanMethod,
  enrichedCount = 0,
}: {
  items: SourceScanItem[];
  errors: string[];
  activeFolderLinks: MegaFolderLink[];
  scanUrl: string;
  scanMethod: "shared" | "authenticated";
  enrichedCount?: number;
}) => {
  const failedFolderMessage =
    errors.length > 0
      ? `Could not read ${errors.length} folder${errors.length === 1 ? "" : "s"}: ${errors.join("; ")}. `
      : "";
  const methodLabel = scanMethod === "shared" ? "shared folder links" : "authenticated account";

  const status = items.length > 0
    ? "success"  // If we have items, show success — partial folder errors shown in message
    : errors.length > 0
      ? "error"
      : "empty";
  const message = items.length > 0
    ? `${failedFolderMessage}Loaded ${items.length} audio file${items.length === 1 ? "" : "s"} via ${methodLabel}${scanMethod === "shared" ? ` from ${activeFolderLinks.length - errors.length}/${activeFolderLinks.length} MEGA folder${activeFolderLinks.length === 1 ? "" : "s"}` : ""}.${enrichedCount > 0 ? ` Resolved ${enrichedCount} undisclosed filename${enrichedCount === 1 ? "" : "s"} from MEGA account.` : ""} Latest files on MEGA are from ${items[0]?.recordedAt ? new Date(items[0].recordedAt).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "unknown date"}.`
    : errors.length > 0
      ? `MEGA scan failed: ${errors.join("; ")}`
      : "No audio files found in MEGA folders.";

  return createSourceScanSummary({
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl,
    scannedAt: new Date().toISOString(),
    transport: "live",
    status: status as SourceScanSummary["status"],
    message,
    items,
    partialErrors: errors.length > 0 ? errors : undefined,
  });
};

const scanMegaSharedFolders = async ({
  activeFolderLinks,
  limit,
}: {
  activeFolderLinks: MegaFolderLink[];
  limit: number;
}) => {
  const errors: string[] = [];
  const allItems: SourceScanItem[] = [];

  const scanSingleFolder = async (folderConfig: { section: string; shareUrl: string }) => {
    try {
      if (!isBrowserRuntime) {
        const { scanMegaSharedFolder } = await import(/* @vite-ignore */ MEGA_SCAN_WORKER_MODULE);
        const result = (await scanMegaSharedFolder({
          shareUrl: folderConfig.shareUrl,
          limit,
        })) as SourceScanSummary;
        return result.items.map((item: SourceScanItem) => ({
          ...item,
          section: folderConfig.section,
        }));
      }

      const response = await apiFetch(
        `/api/scan-mega?shareUrl=${encodeURIComponent(folderConfig.shareUrl)}&limit=${limit}`,
      );
      const payload = await readApiJson<{
        ok: boolean;
        error?: string;
        summary?: SourceScanSummary;
      }>(response);

      if (!response.ok || !payload.ok || !payload.summary) {
        throw new Error(payload.error || `Unable to scan MEGA folder: ${folderConfig.section}`);
      }

      return payload.summary.items.map((item: SourceScanItem) => ({
        ...item,
        section: folderConfig.section,
      }));
    } catch (error) {
      errors.push(`${folderConfig.section}: ${error instanceof Error ? error.message : "scan failed"}`);
      return [];
    }
  };

  const results = await Promise.all(activeFolderLinks.map(scanSingleFolder));
  results.forEach((items) => allItems.push(...items));

  return {
    items: dedupeAndSortMegaItems(allItems),
    errors,
  };
};

const scanMegaAuthenticated = async ({
  activeFolderLinks,
  limit,
}: {
  activeFolderLinks: MegaFolderLink[];
  limit: number;
}): Promise<SourceScanSummary | null> => {
  try {
    if (!isBrowserRuntime) {
      const { scanMegaAccountFolders } = await import(/* @vite-ignore */ MEGA_SCAN_WORKER_MODULE);
      const authResult = (await scanMegaAccountFolders({
        limit: limit * activeFolderLinks.length,
      })) as SourceScanSummary | null;
      if (authResult && authResult.items.length > 0) {
        return createSourceScanSummary(authResult);
      }
      return null;
    }

    const response = await apiFetch(
      `/api/scan-mega-all?limit=${limit * activeFolderLinks.length}`,
    );
    if (!response.ok) {
      return null;
    }

    const payload = await readApiJson<{ ok: boolean; summary?: SourceScanSummary }>(response);
    if (payload.ok && payload.summary && payload.summary.items.length > 0) {
      return createSourceScanSummary(payload.summary);
    }
  } catch {
    return null;
  }

  return null;
};

const enrichUndisclosedMegaItems = async (
  items: SourceScanItem[],
): Promise<{ items: SourceScanItem[]; enrichedCount: number }> => {
  const hasUndisclosed = items.some(
    (item) =>
      item.needsRepair || /^undecrypted mega audio/i.test(item.title ?? ""),
  );
  if (!hasUndisclosed) {
    return { items, enrichedCount: 0 };
  }

  try {
    if (!isBrowserRuntime) {
      const { enrichMegaScanItems } = await import(/* @vite-ignore */ MEGA_ENRICH_WORKER_MODULE);
      return await enrichMegaScanItems(items);
    }

    const response = await apiFetch("/api/mega-enrich", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    const payload = await readApiJson<{
      ok: boolean;
      items?: SourceScanItem[];
      enrichedCount?: number;
      error?: string;
    }>(response);

    if (!response.ok || !payload.ok || !payload.items) {
      return { items, enrichedCount: 0 };
    }

    return {
      items: payload.items,
      enrichedCount: payload.enrichedCount ?? 0,
    };
  } catch {
    return { items, enrichedCount: 0 };
  }
};

export async function scanMegaDriveSource({
  limit = 100,
  folderLinks = defaultMegaFolderLinks(),
}: {
  limit?: number;
  folderLinks?: MegaFolderLink[];
} = {}): Promise<SourceScanSummary> {
  const activeFolderLinks = folderLinks.length > 0 ? folderLinks : defaultMegaFolderLinks();

  const [sharedResult, authResult] = await Promise.all([
    scanMegaSharedFolders({ activeFolderLinks, limit }),
    scanMegaAuthenticated({ activeFolderLinks, limit })
  ]);

  const allItems = [...sharedResult.items];
  if (authResult?.items) {
    allItems.push(...authResult.items);
  }

  if (allItems.length > 0) {
    const deduped = dedupeAndSortMegaItems(allItems);
    const enriched = await enrichUndisclosedMegaItems(deduped);
    return buildMegaScanSummary({
      items: enriched.items,
      errors: sharedResult.errors,
      activeFolderLinks,
      scanUrl: activeFolderLinks[0]?.shareUrl ?? "",
      scanMethod: authResult ? "authenticated" : "shared",
      enrichedCount: enriched.enrichedCount,
    });
  }

  return buildMegaScanSummary({
    items: [],
    errors: sharedResult.errors,
    activeFolderLinks,
    scanUrl: activeFolderLinks[0]?.shareUrl ?? "",
    scanMethod: "shared",
  });
}
