import type { MegaFolderLink } from "@/lib/mega-folder-links";
import {
  DEFAULT_SCAN_LIMIT,
  LIVE_MASJID_SOURCE_CONFIG,
  MASJID_SITE_SOURCE_CONFIG,
  MIXLR_SOURCE_CONFIG,
} from "./config";
import { scanLiveMasjidSource } from "./live-masjid";
import { scanMasjidSiteSource } from "./masjid-site";
import { scanMegaDriveSource } from "./mega-drive";
import { scanMixlrSource } from "./mixlr";
import { createSourceScanSummary } from "./shared";
import type { SourceScanSummary } from "./types";

const reasonToMessage = (reason: unknown) =>
  reason instanceof Error ? reason.message : String(reason);

/** Resolve a settled summary scan, producing an error summary if the scanner threw. */
function settleSummary(
  settled: PromiseSettledResult<SourceScanSummary>,
  fallback: Pick<SourceScanSummary, "sourceName" | "provider" | "scanUrl">,
): SourceScanSummary {
  if (settled.status === "fulfilled") {
    return settled.value;
  }
  return createSourceScanSummary({
    ...fallback,
    scannedAt: new Date().toISOString(),
    transport: "snapshot",
    status: "error",
    message: `${fallback.sourceName} scan failed: ${reasonToMessage(settled.reason)}`,
    items: [],
  });
}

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
  // allSettled so one source's network/parse failure never blocks the others.
  const [masjidSiteSettled, megaDriveSettled, mixlrSettled, liveMasjidSettled] =
    await Promise.allSettled([
      scanMasjidSiteSource({ limit }),
      scanMegaDriveSource({ limit: megaLimit, folderLinks: megaFolderLinks }),
      scanMixlrSource(),
      scanLiveMasjidSource({ limit: liveMasjidLimit }),
    ]);

  const liveMasjidSummary: SourceScanSummary =
    liveMasjidSettled.status === "rejected"
      ? createSourceScanSummary({
          sourceName: LIVE_MASJID_SOURCE_CONFIG.name,
          provider: "livemasjid",
          scanUrl: LIVE_MASJID_SOURCE_CONFIG.recordingsUrl,
          scannedAt: new Date().toISOString(),
          transport: "snapshot",
          status: "error",
          message: `Live Masjid scan failed: ${reasonToMessage(liveMasjidSettled.reason)}`,
          items: [],
        })
      : (() => {
          const liveMasjidResult = liveMasjidSettled.value;
          return {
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
              title: `${LIVE_MASJID_SOURCE_CONFIG.slug}-${item.recordedAt.replace(/[-: ]/g, "")}.mp3`,
              recordedAt: item.recordedAt,
              size: item.size,
              duration: item.duration,
              audioUrl: item.audioUrl,
            })),
          } satisfies SourceScanSummary;
        })();

  return [
    settleSummary(masjidSiteSettled, {
      sourceName: MASJID_SITE_SOURCE_CONFIG.name,
      provider: "masjid-site",
      scanUrl: MASJID_SITE_SOURCE_CONFIG.baseUrl,
    }),
    settleSummary(megaDriveSettled, {
      sourceName: "MEGA",
      provider: "mega-drive",
      scanUrl: "",
    }),
    settleSummary(mixlrSettled, {
      sourceName: MIXLR_SOURCE_CONFIG.name,
      provider: "mixlr",
      scanUrl: MIXLR_SOURCE_CONFIG.recordingsUrl,
    }),
    liveMasjidSummary,
  ];
}
