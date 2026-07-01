import type { SourceFetcher, SourceScanSummary } from "./types";

export const isBrowserRuntime = typeof globalThis.window !== "undefined";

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
