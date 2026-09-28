import type { SourceFetcher, SourceScanItem, SourceScanSummary } from "./types";

export const isBrowserRuntime = typeof globalThis.window !== "undefined";

const recordedAtMs = (value?: string) => {
  if (!value) {
    return Number.NaN;
  }

  const parsed = Date.parse(value.includes("T") ? value : value.replace(" ", "T"));
  return Number.isFinite(parsed) ? parsed : Number.NaN;
};

/** Newest recordings first (recordedAt, then megaTimestamp). Undated items sink to the bottom. */
export const sortSourceScanItemsByNewest = (items: SourceScanItem[]): SourceScanItem[] => {
  const dateMs = (item: SourceScanItem) => {
    const recorded = recordedAtMs(item.recordedAt);
    if (Number.isFinite(recorded)) {
      return recorded;
    }
    return item.megaTimestamp && Number.isFinite(item.megaTimestamp) ? item.megaTimestamp : 0;
  };

  return [...items].sort((a, b) => {
    const delta = dateMs(b) - dateMs(a);
    if (delta !== 0) {
      return delta;
    }
    return (b.megaTimestamp || 0) - (a.megaTimestamp || 0);
  });
};

export const defaultSourceFetcher: SourceFetcher = async (input: string) => {
  const response = await fetch(input);

  return {
    ok: response.ok,
    status: response.status,
    text: () => response.text(),
  };
};

export const getUniqueMatches = (pageContent: string, pattern: RegExp) =>
  Array.from(pageContent.matchAll(pattern))
    .map(match => match[0].trim())
    .map(value => value.replace(/\s+/g, ""))
    .filter((value, index, values) => values.indexOf(value) === index);

export const createSourceScanSummary = ({
  sourceName,
  provider,
  scanUrl,
  scannedAt,
  transport,
  status,
  message,
  items,
  partialErrors,
}: SourceScanSummary): SourceScanSummary => ({
  sourceName,
  provider,
  scanUrl,
  scannedAt,
  transport,
  status,
  message,
  items,
  ...(partialErrors && partialErrors.length > 0 ? { partialErrors } : {}),
});

export async function fetchSourcePage(
  url: string,
  fallbackPageContent: string,
  fetcher: SourceFetcher = defaultSourceFetcher,
) {
  if (isBrowserRuntime) {
    return {
      pageContent: fallbackPageContent,
      transport: "snapshot" as const,
      errorMessage: "Browser runtime uses a local snapshot because direct cross-site fetches are blocked.",
    };
  }

  try {
    const response = await fetcher(url);

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    return {
      pageContent: await response.text(),
      transport: "live" as const,
      errorMessage: undefined,
    };
  } catch (error) {
    return {
      pageContent: fallbackPageContent,
      transport: "snapshot" as const,
      errorMessage: error instanceof Error ? error.message : "Source fetch failed",
    };
  }
}
