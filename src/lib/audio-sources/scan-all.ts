import type { MegaFolderLink } from "@/lib/mega-folder-links";
import { DEFAULT_SCAN_LIMIT, LIVE_MASJID_SOURCE_CONFIG } from "./config";
import { scanLiveMasjidSource } from "./live-masjid";
import { scanMasjidSiteSource } from "./masjid-site";
import { scanMegaDriveSource } from "./mega-drive";
import { scanMixlrSource } from "./mixlr";
import type { SourceScanSummary } from "./types";

export async function scanConfiguredAudioSources(
  options:
    | number
    | {
        limit?: number;
        megaLimit?: number;
        liveMasjidLimit?: number;
        megaFolderLinks?: MegaFolderLink[];
      } = DEFAULT_SCAN_LIMIT,
): Promise<SourceScanSummary[]> {
  const limit = typeof options === "number" ? options : options.limit ?? DEFAULT_SCAN_LIMIT;
  const megaLimit = typeof options === "number" ? options : options.megaLimit ?? 100;
  const liveMasjidLimit = typeof options === "number" ? options : options.liveMasjidLimit ?? limit;
  const megaFolderLinks = typeof options === "number" ? undefined : options.megaFolderLinks;
  const [masjidSiteResult, megaDriveResult, mixlrResult, liveMasjidResult] = await Promise.all([
    scanMasjidSiteSource({ limit }),
    scanMegaDriveSource({ limit: megaLimit, folderLinks: megaFolderLinks }),
    scanMixlrSource(),
    scanLiveMasjidSource({ limit: liveMasjidLimit }),
  ]);

  return [
    masjidSiteResult,
    megaDriveResult,
    mixlrResult,
    {
      sourceName: LIVE_MASJID_SOURCE_CONFIG.name,
      provider: "livemasjid",
      scanUrl: LIVE_MASJID_SOURCE_CONFIG.recordingsUrl,
      scannedAt: liveMasjidResult.scannedAt,
      transport: liveMasjidResult.transport,
      status: liveMasjidResult.items.length > 0 ? "success" : liveMasjidResult.errorMessage ? "error" : "empty",
      message:
        liveMasjidResult.items.length > 0
          ? `${liveMasjidResult.transport === "live" ? "Loaded" : "Showing"} ${liveMasjidResult.items.length} audio URL${liveMasjidResult.items.length === 1 ? "" : "s"} from the latest Live Masjid feed${liveMasjidResult.errorMessage ? ` (${liveMasjidResult.errorMessage})` : ""}.`
          : liveMasjidResult.errorMessage
            ? `Live Masjid scan failed: ${liveMasjidResult.errorMessage}`
            : "No new Live Masjid recordings were detected.",
      items: liveMasjidResult.items.map(item => ({
        id: item.dedupeKey,
        title: `${LIVE_MASJID_SOURCE_CONFIG.slug}-${item.recordedAt.replace(/[-:\s]/g, "")}.mp3`,
        recordedAt: item.recordedAt,
        size: item.size,
        duration: item.duration,
        audioUrl: item.audioUrl,
      })),
    },
  ];
}
