import { MEGA_FOLDER_LINKS } from "./config";
import { createSourceScanSummary, isBrowserRuntime } from "./shared";
import type { SourceScanItem, SourceScanSummary } from "./types";

export async function scanMegaDriveSource({
  limit = 100,
}: { limit?: number } = {}): Promise<SourceScanSummary> {
  const allItems: SourceScanItem[] = [];
  const errors: string[] = [];

  const scanSingleFolder = async (folderConfig: { section: string; shareUrl: string }) => {
    try {
      if (!isBrowserRuntime) {
        const { scanMegaSharedFolder } = await import("../../../worker/mega-scan-service.js");
        const result = await scanMegaSharedFolder({ shareUrl: folderConfig.shareUrl, limit }) as SourceScanSummary;
        return result.items.map((item: SourceScanItem) => ({
          ...item,
          section: item.section || folderConfig.section,
        }));
      }

      const response = await fetch(
        `/api/scan-mega?shareUrl=${encodeURIComponent(folderConfig.shareUrl)}&limit=${limit}`,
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
        section: item.section || folderConfig.section,
      }));
    } catch (error) {
      errors.push(`${folderConfig.section}: ${error instanceof Error ? error.message : "scan failed"}`);
      return [];
    }
  };

  const results = await Promise.all(MEGA_FOLDER_LINKS.map(scanSingleFolder));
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

  const status = dedupedItems.length > 0 ? "success" : errors.length > 0 ? "error" : "empty";
  const message = dedupedItems.length > 0
    ? `Loaded ${dedupedItems.length} audio file${dedupedItems.length === 1 ? "" : "s"} from ${MEGA_FOLDER_LINKS.length} MEGA folder${MEGA_FOLDER_LINKS.length === 1 ? "" : "s"}.${errors.length > 0 ? ` (${errors.length} folder${errors.length === 1 ? "" : "s"} failed)` : ""}`
    : errors.length > 0
      ? `MEGA scan failed: ${errors.join("; ")}`
      : "No audio files found in MEGA folders.";

  return createSourceScanSummary({
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl: MEGA_FOLDER_LINKS[0]?.shareUrl ?? "",
    scannedAt: new Date().toISOString(),
    transport: "live",
    status: status as SourceScanSummary["status"],
    message,
    items: dedupedItems,
  });
}
