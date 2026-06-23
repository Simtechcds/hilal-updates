import type { MegaFolderLink } from "@/lib/mega-folder-links";
import { defaultMegaFolderLinks } from "@/lib/mega-folder-links";
import { getApiUrl } from "../api-client";
import { createSourceScanSummary, isBrowserRuntime } from "./shared";
import type { SourceScanItem, SourceScanSummary } from "./types";

// Held in a variable (not an inline string literal) so the bundler treats the
// Node-only worker import as fully dynamic and never pulls it into the client.
const MEGA_SCAN_WORKER_MODULE = "../../../worker/mega-scan-service.js";

export async function scanMegaDriveSource({
  limit = 100,
  folderLinks = defaultMegaFolderLinks(),
}: {
  limit?: number;
  folderLinks?: MegaFolderLink[];
} = {}): Promise<SourceScanSummary> {
  const allItems: SourceScanItem[] = [];
  const errors: string[] = [];
  const activeFolderLinks = folderLinks.length > 0 ? folderLinks : defaultMegaFolderLinks();

  // ── Authenticated scan: try account tree first (server and browser) ──────────
  try {
    if (!isBrowserRuntime) {
      // Server-side: direct Node.js call. The specifier is held in a variable so
      // Rollup does not statically bundle server-only worker code into the client.
      const { scanMegaAccountFolders } = await import(/* @vite-ignore */ MEGA_SCAN_WORKER_MODULE);
      const authResult = await scanMegaAccountFolders({ limit: limit * activeFolderLinks.length }) as SourceScanSummary | null;
      // Only short-circuit when the authenticated scan actually found files;
      // an empty result (e.g. wrong year folder) should fall through to share URLs.
      if (authResult && authResult.items.length > 0) return createSourceScanSummary(authResult);
    } else {
      // Browser: call the dedicated all-folders endpoint
      const response = await fetch(getApiUrl(`/api/scan-mega-all?limit=${limit * activeFolderLinks.length}`));
      if (response.ok) {
        const payload = (await response.json()) as { ok: boolean; summary?: SourceScanSummary };
        if (payload.ok && payload.summary && payload.summary.items.length > 0) {
          return createSourceScanSummary(payload.summary);
        }
      }
    }
  } catch {
    // authenticated scan unavailable — fall through to per-folder share URL scan
  }

  // ── Per-folder scan (browser or auth not available) ──────────────────────────
  const scanSingleFolder = async (folderConfig: { section: string; shareUrl: string }) => {
    try {
      if (!isBrowserRuntime) {
        const { scanMegaSharedFolder } = await import(/* @vite-ignore */ MEGA_SCAN_WORKER_MODULE);
        const result = await scanMegaSharedFolder({ shareUrl: folderConfig.shareUrl, limit }) as SourceScanSummary;
        return result.items.map((item: SourceScanItem) => ({
          ...item,
          section: folderConfig.section,
        }));
      }

      const response = await fetch(
        getApiUrl(`/api/scan-mega?shareUrl=${encodeURIComponent(folderConfig.shareUrl)}&limit=${limit}`),
      );
      const payload = (await response.json()) as {
        ok: boolean;
        error?: string;
        summary?: SourceScanSummary;
      };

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

  const seen = new Set<string>();
  const dedupedItems = allItems.filter((item) => {
    const key = item.title.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  dedupedItems.sort((a, b) => {
    const ta = a.recordedAt ? new Date(a.recordedAt).getTime() : 0;
    const tb = b.recordedAt ? new Date(b.recordedAt).getTime() : 0;
    return tb - ta;
  });

  const failedFolderMessage = errors.length > 0
    ? `Could not read ${errors.length} folder${errors.length === 1 ? "" : "s"}: ${errors.join("; ")}. `
    : "";

  const status = dedupedItems.length > 0
    ? errors.length > 0
      ? "error"
      : "success"
    : errors.length > 0
      ? "error"
      : "empty";
  const message = dedupedItems.length > 0
    ? `${failedFolderMessage}Loaded ${dedupedItems.length} audio file${dedupedItems.length === 1 ? "" : "s"} from ${activeFolderLinks.length - errors.length}/${activeFolderLinks.length} MEGA folder${activeFolderLinks.length === 1 ? "" : "s"}. Latest files on MEGA are from ${dedupedItems[0]?.recordedAt ? new Date(dedupedItems[0].recordedAt).toLocaleDateString("en-ZA", { day: "numeric", month: "short", year: "numeric" }) : "unknown date"}.`
    : errors.length > 0
      ? `MEGA scan failed: ${errors.join("; ")}`
      : "No audio files found in MEGA folders.";

  return createSourceScanSummary({
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl: activeFolderLinks[0]?.shareUrl ?? "",
    scannedAt: new Date().toISOString(),
    transport: "live",
    status: status as SourceScanSummary["status"],
    message,
    items: dedupedItems,
  });
}
