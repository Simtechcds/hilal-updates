import { MIXLR_EMPTY_PAGE_CONTENT, MIXLR_SOURCE_CONFIG } from "./config";
import { createSourceScanSummary, fetchSourcePage, getUniqueMatches } from "./shared";
import type { ScanSourceOptions, SourceScanSummary } from "./types";

export async function scanMixlrSource({ fetcher }: ScanSourceOptions = {}): Promise<SourceScanSummary> {
  const { pageContent, transport, errorMessage } = await fetchSourcePage(
    MIXLR_SOURCE_CONFIG.recordingsUrl,
    MIXLR_EMPTY_PAGE_CONTENT,
    fetcher,
  );
  const hasNoRecordings = /does not have any recordings/i.test(pageContent);

  if (hasNoRecordings) {
    return createSourceScanSummary({
      sourceName: MIXLR_SOURCE_CONFIG.name,
      provider: "mixlr",
      scanUrl: MIXLR_SOURCE_CONFIG.recordingsUrl,
      scannedAt: new Date().toISOString(),
      transport,
      status: "empty",
      message:
        transport === "live"
          ? "No archived recordings found on Mixlr."
          : `Showing browser-safe Mixlr snapshot${errorMessage ? ` (${errorMessage})` : ""}.`,
      items: [],
    });
  }

  const items = getUniqueMatches(pageContent, /https?:\/\/[^\s"'`]+\.mp3/gi)
    .slice(0, 5)
    .map(audioUrl => ({
      id: audioUrl,
      title: audioUrl.split("/").pop() ?? audioUrl,
      audioUrl,
    }));

  return createSourceScanSummary({
    sourceName: MIXLR_SOURCE_CONFIG.name,
    provider: "mixlr",
    scanUrl: MIXLR_SOURCE_CONFIG.recordingsUrl,
    scannedAt: new Date().toISOString(),
    transport,
    status: items.length > 0 ? "success" : "empty",
    message:
      items.length > 0
        ? `${transport === "live" ? "Found" : "Loaded"} ${items.length} Mixlr recording URL${items.length === 1 ? "" : "s"}.`
        : transport === "live"
          ? "Recordings page responded, but no downloadable URLs were detected."
          : `Showing browser-safe Mixlr snapshot${errorMessage ? ` (${errorMessage})` : ""}.`,
    items,
  });
}
