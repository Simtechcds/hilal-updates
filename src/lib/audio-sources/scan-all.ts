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

export type ConfiguredSourceScanOptions = {
  limit?: number;
  megaLimit?: number;
  liveMasjidLimit?: number;
  megaFolderLinks?: MegaFolderLink[];
  /** Called as each source finishes so the UI can keep showing prior results until updated. */
  onSourceResult?: (result: SourceScanSummary) => void;
};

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

const buildLiveMasjidSummary = (
  liveMasjidResult: Awaited<ReturnType<typeof scanLiveMasjidSource>>,
): SourceScanSummary => ({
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
  items: liveMasjidResult.items.map((item) => ({
    id: item.dedupeKey,
    title: `${LIVE_MASJID_SOURCE_CONFIG.slug}-${item.recordedAt.replace(/[-: ]/g, "")}.mp3`,
    recordedAt: item.recordedAt,
    size: item.size,
    duration: item.duration,
    audioUrl: item.audioUrl,
  })),
});

const scanWithProgress = async (
  scanFn: () => Promise<SourceScanSummary>,
  fallback: Pick<SourceScanSummary, "sourceName" | "provider" | "scanUrl">,
  onSourceResult?: (result: SourceScanSummary) => void,
): Promise<SourceScanSummary> => {
  try {
    const summary = await scanFn();
    onSourceResult?.(summary);
    return summary;
  } catch (reason) {
    const summary = createSourceScanSummary({
      ...fallback,
      scannedAt: new Date().toISOString(),
      transport: "snapshot",
      status: "error",
      message: `${fallback.sourceName} scan failed: ${reasonToMessage(reason)}`,
      items: [],
    });
    onSourceResult?.(summary);
    return summary;
  }
};

export async function scanConfiguredAudioSources(
  options:
    | number
    | ConfiguredSourceScanOptions = DEFAULT_SCAN_LIMIT,
): Promise<SourceScanSummary[]> {
  const resolvedOptions: ConfiguredSourceScanOptions =
    typeof options === "number" ? { limit: options } : options ?? {};
  const limit = resolvedOptions.limit ?? DEFAULT_SCAN_LIMIT;
  const megaLimit = resolvedOptions.megaLimit ?? 100;
  const liveMasjidLimit = resolvedOptions.liveMasjidLimit ?? limit;
  const megaFolderLinks = resolvedOptions.megaFolderLinks;
  const onSourceResult = resolvedOptions.onSourceResult;

  const [masjidSiteSettled, megaDriveSettled, mixlrSettled, liveMasjidSettled] =
    await Promise.allSettled([
      scanWithProgress(
        () => scanMasjidSiteSource({ limit }),
        {
          sourceName: MASJID_SITE_SOURCE_CONFIG.name,
          provider: "masjid-site",
          scanUrl: MASJID_SITE_SOURCE_CONFIG.baseUrl,
        },
        onSourceResult,
      ),
      scanWithProgress(
        () => scanMegaDriveSource({ limit: megaLimit, folderLinks: megaFolderLinks }),
        {
          sourceName: "MEGA",
          provider: "mega-drive",
          scanUrl: "",
        },
        onSourceResult,
      ),
      scanWithProgress(
        () => scanMixlrSource(),
        {
          sourceName: MIXLR_SOURCE_CONFIG.name,
          provider: "mixlr",
          scanUrl: MIXLR_SOURCE_CONFIG.recordingsUrl,
        },
        onSourceResult,
      ),
      scanWithProgress(
        async () => buildLiveMasjidSummary(await scanLiveMasjidSource({ limit: liveMasjidLimit })),
        {
          sourceName: LIVE_MASJID_SOURCE_CONFIG.name,
          provider: "livemasjid",
          scanUrl: LIVE_MASJID_SOURCE_CONFIG.recordingsUrl,
        },
        onSourceResult,
      ),
    ]);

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
    settleSummary(liveMasjidSettled, {
      sourceName: LIVE_MASJID_SOURCE_CONFIG.name,
      provider: "livemasjid",
      scanUrl: LIVE_MASJID_SOURCE_CONFIG.recordingsUrl,
    }),
  ];
}
