import type { SourceFetcher, SourceScanItem, SourceScanSummary } from "./types";

export const isBrowserRuntime = typeof globalThis.window !== "undefined";

const MONTH_INDEX: Record<string, number> = {
  january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2,
  april: 3, apr: 3, may: 4, june: 5, jun: 5, july: 6, jul: 6,
  august: 7, aug: 7, september: 8, sep: 8, sept: 8, october: 9, oct: 9,
  november: 10, nov: 10, december: 11, dec: 11,
};

/** Lecture day from a filename or title. Publish timestamps are ignored. */
export const lectureDateMs = (value?: string) => {
  if (!value) {
    return Number.NaN;
  }

  const iso = value.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const ms = Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isFinite(ms) ? ms : Number.NaN;
  }

  const long = value.match(/\b(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](\d{2,4})\b/);
  if (!long) {
    return Number.NaN;
  }

  const month = MONTH_INDEX[long[2].toLowerCase()];
  if (month === undefined) {
    return Number.NaN;
  }

  const year = long[3].length === 2 ? 2000 + Number(long[3]) : Number(long[3]);
  const ms = Date.UTC(year, month, Number(long[1]));
  return Number.isFinite(ms) ? ms : Number.NaN;
};

const fileNameFromUrl = (audioUrl?: string) => {
  const raw = audioUrl?.split("/").pop() ?? "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

const normalizeLectureText = (value: string) =>
  value
    .toLowerCase()
    .replace(/\.mp3\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Same lecture even when the URL, hyphenation, or title wording differs. */
export const sourceLectureKey = (item: { title?: string; audioUrl?: string; section?: string }) => {
  const file = normalizeLectureText(fileNameFromUrl(item.audioUrl));
  const title = normalizeLectureText(item.title ?? "");
  const section = normalizeLectureText(item.section ?? "");
  const body = title || file;
  if (!body) {
    return "";
  }
  if (!section || body === section || body.startsWith(`${section} `)) {
    return body;
  }
  return `${section} ${body}`;
};

/** Newest recordings first. The date in the filename wins over page order. */
export const sortSourceScanItemsByNewest = (items: SourceScanItem[]): SourceScanItem[] => {
  const dateMs = (item: SourceScanItem) => {
    const recorded = lectureDateMs(item.recordedAt);
    if (Number.isFinite(recorded)) {
      return recorded;
    }
    const titled = lectureDateMs(item.title);
    if (Number.isFinite(titled)) {
      return titled;
    }
    const fromFile = lectureDateMs(fileNameFromUrl(item.audioUrl));
    if (Number.isFinite(fromFile)) {
      return fromFile;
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
