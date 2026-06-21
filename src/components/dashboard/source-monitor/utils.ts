import type { SourceScanItem } from "@/lib/audio-sources";
import type { Source } from "@/types/dashboard";
import { DATE_MONTH_INDEX, MASJID_SITE_SECTION_LABELS, type CsvCategoryTabId, type RssFeedTabId } from "./constants";
import type {
  ExistingAudioFeed,
  ExistingAudioMatchOutcome,
  ExistingAudioScanResult,
  ExistingMatchRecord,
  LikelyLiveMasjidType,
  MasjidSiteSectionLabel,
  SpeakerMatchProfile,
} from "./types";

export const formatSourceDetail = (source: Source) => {
  if (source.audioUrlPattern) {
    return "Timestamp → CDN mp3 pattern";
  }

  if (source.scanUrl) {
    return source.scanUrl.replace(/^https?:\/\//, "");
  }

  return source.status === "monitoring" ? "Monitoring enabled" : "Source connected";
};

export const formatScanTimestamp = (value: string) =>
  new Date(value).toLocaleString("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export const formatDateBadge = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const normalizedDate = normalizeDateForMatch(value);

  if (!normalizedDate) {
    return value;
  }

  const parsedDate = new Date(`${normalizedDate}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) {
    return value;
  }

  return parsedDate.toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const parseSizeToMb = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const matchedValue = value.trim().match(/^(\d+(?:\.\d+)?)\s*(KB|MB|GB)$/i);

  if (!matchedValue) {
    return undefined;
  }

  const numericValue = Number(matchedValue[1]);
  const unit = matchedValue[2].toUpperCase();

  if (unit === "KB") {
    return numericValue / 1024;
  }

  if (unit === "GB") {
    return numericValue * 1024;
  }

  return numericValue;
};

export const parseDurationToSeconds = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const parts = value.split(":").map(Number);

  if (parts.some(Number.isNaN)) {
    return undefined;
  }

  if (parts.length === 3) {
    const [hours, minutes, seconds] = parts;
    return (hours * 60 * 60) + (minutes * 60) + seconds;
  }

  if (parts.length === 2) {
    const [minutes, seconds] = parts;
    return (minutes * 60) + seconds;
  }

  return undefined;
};

export const getLikelyLiveMasjidType = (item: SourceScanItem): LikelyLiveMasjidType | undefined => {
  const sizeInMb = parseSizeToMb(item.size);
  const durationInSeconds = parseDurationToSeconds(item.duration);

  if (sizeInMb !== undefined && sizeInMb < 2) {
    return "Likely Adhan";
  }

  if (
    (sizeInMb !== undefined && sizeInMb >= 2 && sizeInMb <= 4) ||
    (durationInSeconds !== undefined && durationInSeconds < 4 * 60)
  ) {
    return "Likely Salaah";
  }

  if (
    (sizeInMb !== undefined && sizeInMb > 4) ||
    (durationInSeconds !== undefined && durationInSeconds >= 4 * 60)
  ) {
    return "Likely Program";
  }

  return undefined;
};

export const getMegaSection = (item: SourceScanItem) => item.section?.trim() || "Other";

export const getRssFeedTab = (feed: ExistingAudioFeed): RssFeedTabId => {
  const category = feed.category.trim().toLowerCase();
  const id = feed.id.trim().toLowerCase();

  if (id.startsWith("ramadaan-") || category.includes("ramadaan") || category.includes("ramadan")) {
    return "ramadaan";
  }

  if (id.startsWith("shubguzari-") || category.includes("shubguzari") || category.includes("shub guzari")) {
    return "shubguzari";
  }

  if (id === "morning-program" || category.includes("morning")) {
    return "morning";
  }

  if (id === "jumuah" || category.includes("jumuah") || category.includes("jummuah")) {
    return "jumuah";
  }

  if (id === "special-program" || (category.includes("special") && !category.includes("ramadaan"))) {
    return "special";
  }

  if (id === "nikah-collection" || category.includes("nikah")) {
    return "nikah";
  }

  return "other";
};

export const getCsvCategoryTab = (category?: string): CsvCategoryTabId => {
  const value = (category ?? "").trim().toLowerCase();

  if (value.includes("ramadaan") || value.includes("ramadan") || value.includes("taraweeh")) {
    return "ramadaan";
  }

  if (value.includes("shubguzari") || value.includes("shub guzari")) {
    return "shubguzari";
  }

  if (value.includes("morning")) {
    return "morning";
  }

  if (value.includes("jumuah") || value.includes("jummuah") || value.includes("jumu")) {
    return "jumuah";
  }

  if (value.includes("nikah")) {
    return "nikah";
  }

  if (value.includes("jalsa")) {
    return "jalsa";
  }

  if (value.includes("special")) {
    return "special";
  }

  return "other";
};

export const isCustomExistingAudioFeed = (feedId: string) => feedId.startsWith("custom-feed-");

export const isValidHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

export const parseCsvLine = (line: string) =>
  (line.match(/("([^"]|"")*"|[^,]+)/g) ?? [])
    .map(value => value.trim().replace(/^"|"$/g, "").replace(/""/g, "\""));

export const normalizeCsvHeader = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

export const findCsvColumnIndex = (headers: string[], aliases: string[]) =>
  headers.findIndex(header => aliases.some(alias => header.includes(alias)));

export const extractDateFromText = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const trimmedValue = value.trim();
  const matchedDate =
    trimmedValue.match(/^\d{1,2}-[A-Za-z]{3}-\d{2,4}/)?.[0] ??
    trimmedValue.match(/^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}/)?.[0];

  return matchedDate?.trim();
};

export const stripLeadingDate = (value?: string) => {
  if (!value) {
    return undefined;
  }

  return value
    .replace(/^\d{1,2}-[A-Za-z]{3}-\d{2,4}\s*[-–—:]?\s*/i, "")
    .replace(/^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\s*[-–—:]?\s*/i, "")
    .trim();
};

export const stripCategoryPrefix = (value?: string) => {
  if (!value) {
    return undefined;
  }

  return value.includes("•") ? value.split("•").slice(-1)[0]?.trim() : value.trim();
};

export const getMasjidSiteSection = (item: SourceScanItem): MasjidSiteSectionLabel | undefined => {
  const rawSection = item.section ?? item.title.split("•")[0]?.trim();

  if (!rawSection) {
    return undefined;
  }

  return MASJID_SITE_SECTION_LABELS.find((label) => label.toLowerCase() === rawSection.toLowerCase());
};

export const getMasjidSiteRecordedDate = (item: SourceScanItem) =>
  normalizeDateForMatch(item.recordedAt) ??
  normalizeDateForMatch(item.title) ??
  normalizeDateForMatch(extractFileName(item.audioUrl));

export const sortItemsByRecordedDateDesc = (
  items: SourceScanItem[],
  getRecordedDate: (item: SourceScanItem) => string | undefined,
) =>
  [...items].sort((left, right) => {
    const leftDate = getRecordedDate(left) ?? "";
    const rightDate = getRecordedDate(right) ?? "";

    if (leftDate !== rightDate) {
      return rightDate.localeCompare(leftDate);
    }

    return left.title.localeCompare(right.title);
  });

export const extractFileName = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const urlSegment = value.split("/").pop();

  if (!urlSegment) {
    return undefined;
  }

  try {
    return decodeURIComponent(urlSegment);
  } catch {
    return urlSegment;
  }
};

export const normalizeDateForMatch = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const isoDateMatch = value.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);

  if (isoDateMatch) {
    return `${isoDateMatch[1]}-${isoDateMatch[2]}-${isoDateMatch[3]}`;
  }

  const longDateMatch = value.match(/\b(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](\d{2,4})\b/);

  if (longDateMatch) {
    const [, dayValue, monthValue, yearValue] = longDateMatch;
    const monthIndex = DATE_MONTH_INDEX[monthValue.toLowerCase()];

    if (monthIndex !== undefined) {
      const normalizedYear = yearValue.length === 2 ? `20${yearValue}` : yearValue;

      return `${normalizedYear}-${String(monthIndex + 1).padStart(2, "0")}-${dayValue.padStart(2, "0")}`;
    }
  }

  const parsedDate = new Date(value);

  if (!Number.isNaN(parsedDate.getTime())) {
    return parsedDate.toISOString().slice(0, 10);
  }

  return undefined;
};

/** Prefer the sheet YEAR column when DATE uses an ambiguous DD-Mon-YY suffix. */
export const normalizeCsvDateForMatch = (value?: string, yearHint?: string) => {
  if (!value) {
    return undefined;
  }

  const authoritativeYear = yearHint?.trim().match(/^(\d{4})$/)?.[1];

  const isoDateMatch = value.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);

  if (isoDateMatch) {
    return `${isoDateMatch[1]}-${isoDateMatch[2]}-${isoDateMatch[3]}`;
  }

  const shortDateMatch = value.match(/\b(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](\d{2,4})\b/);

  if (shortDateMatch) {
    const [, dayValue, monthValue, yearValue] = shortDateMatch;
    const monthIndex = DATE_MONTH_INDEX[monthValue.toLowerCase()];

    if (monthIndex !== undefined) {
      const normalizedYear =
        yearValue.length === 4
          ? yearValue
          : authoritativeYear ?? (yearValue.length === 2 ? `20${yearValue}` : yearValue);

      return `${normalizedYear}-${String(monthIndex + 1).padStart(2, "0")}-${dayValue.padStart(2, "0")}`;
    }
  }

  return normalizeDateForMatch(value);
};

const CAPTIVATE_EPISODE_PATTERN = /captivate\.fm\/episode\/([a-f0-9-]{20,})/i;

export const extractCaptivateEpisodeId = (value?: string) => {
  const match = value?.match(CAPTIVATE_EPISODE_PATTERN);

  return match?.[1]?.toLowerCase();
};

const PROGRAMME_PREFIX_PATTERN =
  /^(?:fajr|zohr|zuhr|dhur|dhuhr|asr|maghrib|esha|isha|salaah|salah|adhan|adhaan|azaan|morning|jumuah|jumu'?ah|nikah|special|taraweeh|shubguzari)\b[\s:–—-]*/i;

/** Strips programme/salaah prefixes and trailing boilerplate from MEGA-style filenames. */
export const stripProgrammePrefix = (value?: string) => {
  if (!value) {
    return undefined;
  }

  let cleaned = value.replace(/\.[a-z0-9]{2,4}$/i, "").trim();
  let previous: string;

  do {
    previous = cleaned;
    cleaned = cleaned.replace(PROGRAMME_PREFIX_PATTERN, "").trim();
  } while (cleaned !== previous && cleaned.length > 0);

  return cleaned || value;
};

export const normalizeCategoryForMatch = (value?: string) => {
  const normalized = normalizeMatchValue(value);

  if (!normalized) {
    return "";
  }

  return normalized
    .replace(/\b(program|programme|collection|discourse|discourses|bayaan|bayan|salaah|salah)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

export const extractSpeakerFromText = (value?: string) => {
  if (!value) {
    return undefined;
  }

  const sanitizedValue = value.replace(/\.mp3$/i, "").trim();
  const bySpeakerMatch = sanitizedValue.match(/\bby\s+((?:ml|moulana|maulana|mufti|molana|shaykh|sheikh)\b[\w.\s'-]*)$/i);

  if (bySpeakerMatch?.[1]) {
    return bySpeakerMatch[1].trim();
  }

  const trailingSpeakerMatch = sanitizedValue.match(/(?:[-–—]\s*)((?:ml|moulana|maulana|mufti|molana|shaykh|sheikh)\b[\w.\s'-]*)$/i);

  return trailingSpeakerMatch?.[1]?.trim();
};

export const normalizeSpeakerForMatch = (value?: string) => {
  const normalizedValue = normalizeMatchValue(value);

  if (!normalizedValue) {
    return "";
  }

  return normalizedValue
    .replace(/^(ml|moulana|maulana|mufti|molana|shaykh|sheikh)\s+/i, "")
    .replace(/\b(ex|cpt)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

export const createSpeakerMatchProfile = (value?: string): SpeakerMatchProfile => {
  const normalized = normalizeSpeakerForMatch(value);
  const tokens = normalized
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length >= 2);

  return {
    normalized,
    tokens,
    surname: tokens.at(-1),
  };
};

export const countSharedSpeakerTokens = (leftTokens: string[], rightTokens: string[]) =>
  leftTokens.filter((token) => rightTokens.includes(token)).length;

export const hasSpeakerSurnameFallbackMatch = (leftValue?: string, rightValue?: string) => {
  const leftProfile = createSpeakerMatchProfile(leftValue);
  const rightProfile = createSpeakerMatchProfile(rightValue);

  if (leftProfile.tokens.length === 0 || rightProfile.tokens.length === 0) {
    return false;
  }

  if (!leftProfile.surname || !rightProfile.surname || leftProfile.surname !== rightProfile.surname) {
    return false;
  }

  const sharedTokenCount = countSharedSpeakerTokens(leftProfile.tokens, rightProfile.tokens);
  return (
    sharedTokenCount >= 2 ||
    (sharedTokenCount >= 1 && (leftProfile.tokens.length <= 2 || rightProfile.tokens.length <= 2))
  );
};

export const hasSpeakerTokenMatch = (leftValue?: string, rightValue?: string) => {
  const leftProfile = createSpeakerMatchProfile(leftValue);
  const rightProfile = createSpeakerMatchProfile(rightValue);

  if (!leftProfile.normalized || !rightProfile.normalized) {
    return false;
  }

  if (
    leftProfile.normalized === rightProfile.normalized ||
    leftProfile.normalized.includes(rightProfile.normalized) ||
    rightProfile.normalized.includes(leftProfile.normalized)
  ) {
    return true;
  }

  const sharedTokenCount = countSharedSpeakerTokens(leftProfile.tokens, rightProfile.tokens);

  return sharedTokenCount >= Math.min(2, leftProfile.tokens.length, rightProfile.tokens.length);
};

export const hasSpeakerIdentityMatch = (leftValue?: string, rightValue?: string) =>
  hasSpeakerTokenMatch(leftValue, rightValue) || hasSpeakerSurnameFallbackMatch(leftValue, rightValue);

export const formatResultCountLabel = (count: number) => `${count} result${count === 1 ? "" : "s"}`;

export const normalizeMatchValue = (value?: string) => {
  if (!value) {
    return "";
  }

  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/^\d{8,14}\s*/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
};

export const buildMatchVariants = (...values: Array<string | undefined>) => {
  const variants = new Set<string>();

  values.forEach((value) => {
    if (!value) {
      return;
    }

    const trimmedValue = value.trim();
    const withoutCategory = stripCategoryPrefix(trimmedValue);
    const withoutDate = stripLeadingDate(withoutCategory);

    [trimmedValue, withoutCategory, withoutDate].forEach((candidate) => {
      const normalizedCandidate = normalizeMatchValue(candidate);

      if (normalizedCandidate) {
        variants.add(normalizedCandidate);
      }
    });
  });

  return Array.from(variants);
};

export const buildExistingMatchRecords = (results: ExistingAudioScanResult[]): ExistingMatchRecord[] =>
  results.flatMap((result) =>
    result.items.map((item) => {
      const topicOrTitle = item.topic ?? item.title;

      return {
        variants: buildMatchVariants(
          item.title,
          item.topic,
          item.date ? `${item.date} ${topicOrTitle}` : undefined,
          item.category ? `${item.category} ${topicOrTitle}` : undefined,
          item.speaker ? `${item.speaker} ${topicOrTitle}` : undefined,
        ),
        dateToken: normalizeDateForMatch(item.date) ?? normalizeDateForMatch(item.title),
        speakerToken: normalizeSpeakerForMatch(item.speaker ?? extractSpeakerFromText(topicOrTitle)),
        categoryToken: normalizeCategoryForMatch(item.category),
        episodeId: item.episodeId ?? extractCaptivateEpisodeId(item.audioUrl),
      };
    }),
  );

export const getLatestCsvExistingAudioDate = (results: ExistingAudioScanResult[]) =>
  results
    .filter((result) => result.type === "csv")
    .flatMap((result) => result.items)
    .map((item) => normalizeDateForMatch(item.date) ?? normalizeDateForMatch(item.title))
    .filter((value): value is string => Boolean(value))
    .sort((left, right) => right.localeCompare(left))[0];

export const buildExistingAudioReference = (results: ExistingAudioScanResult[]) => ({
  matchRecords: buildExistingMatchRecords(results),
  latestCsvDate: getLatestCsvExistingAudioDate(results),
});

export const getSourceScanItemDateToken = (item: SourceScanItem) =>
  normalizeDateForMatch(item.title) ??
  normalizeDateForMatch(extractFileName(item.audioUrl)) ??
  normalizeDateForMatch(item.recordedAt);

export const getExistingAudioMatch = (
  item: SourceScanItem,
  existingMatchRecords: ExistingMatchRecord[],
): ExistingAudioMatchOutcome => {
  if (existingMatchRecords.length === 0) {
    return { matched: false };
  }

  const sourceEpisodeId = extractCaptivateEpisodeId(item.audioUrl);

  if (sourceEpisodeId && existingMatchRecords.some((record) => record.episodeId === sourceEpisodeId)) {
    return { matched: true, reason: "episode-id" };
  }

  const sourceCandidates = buildMatchVariants(
    item.title,
    stripCategoryPrefix(item.title),
    stripProgrammePrefix(item.title),
    extractFileName(item.audioUrl),
    stripProgrammePrefix(extractFileName(item.audioUrl)),
  );
  const sourceDateToken = getSourceScanItemDateToken(item);
  const sourceSpeakerToken = normalizeSpeakerForMatch(
    extractSpeakerFromText(item.title) ?? extractSpeakerFromText(extractFileName(item.audioUrl)),
  );
  const sourceCategoryToken = normalizeCategoryForMatch(item.section);

  if (sourceCandidates.length === 0) {
    return { matched: false };
  }

  for (const existingRecord of existingMatchRecords) {
    const hasVariantMatch = sourceCandidates.some((candidate) =>
      existingRecord.variants.some((existingValue) =>
        candidate === existingValue ||
        (candidate.length >= 18 && candidate.includes(existingValue)) ||
        (existingValue.length >= 18 && existingValue.includes(candidate)),
      ),
    );

    if (hasVariantMatch) {
      if (sourceDateToken && existingRecord.dateToken) {
        if (sourceDateToken === existingRecord.dateToken) {
          return { matched: true, reason: "date-category-name" };
        }
        continue;
      }

      return { matched: true, reason: "name" };
    }

    const hasDateSpeakerMatch = Boolean(
      sourceSpeakerToken &&
      sourceDateToken &&
      existingRecord.speakerToken &&
      existingRecord.dateToken &&
      hasSpeakerIdentityMatch(sourceSpeakerToken, existingRecord.speakerToken) &&
      sourceDateToken === existingRecord.dateToken,
    );

    if (hasDateSpeakerMatch) {
      return { matched: true, reason: "date-speaker" };
    }

    const hasDateCategoryMatch = Boolean(
      sourceDateToken &&
      existingRecord.dateToken &&
      sourceDateToken === existingRecord.dateToken &&
      sourceCategoryToken &&
      existingRecord.categoryToken &&
      (sourceCategoryToken === existingRecord.categoryToken ||
        sourceCategoryToken.includes(existingRecord.categoryToken) ||
        existingRecord.categoryToken.includes(sourceCategoryToken)),
    );

    if (hasDateCategoryMatch) {
      return { matched: true, reason: "date-category-name" };
    }
  }

  return { matched: false };
};

export const hasExistingAudioMatch = (item: SourceScanItem, existingMatchRecords: ExistingMatchRecord[]) =>
  getExistingAudioMatch(item, existingMatchRecords).matched;

export const getCsvPreviewItems = (content: string) =>
  {
    const lines = content
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      return [];
    }

    const headerCells = parseCsvLine(lines[0]).map(normalizeCsvHeader);
    const categoryIndex = findCsvColumnIndex(headerCells, ["category", "programme", "program", "feed"]);
    const topicIndex = findCsvColumnIndex(headerCells, ["topic", "title", "subject"]);
    const dateIndex = findCsvColumnIndex(headerCells, ["date", "recorded", "publish_date"]);
    const yearIndex = findCsvColumnIndex(headerCells, ["year"]);
    const audioLinkIndex = findCsvColumnIndex(headerCells, ["audio_link", "audio", "media"]);
    const topicLinkIndex = findCsvColumnIndex(headerCells, ["topic_link", "url", "link"]);

    return lines.slice(1).map((line) => {
      const cells = parseCsvLine(line);
      const category = (categoryIndex >= 0 ? cells[categoryIndex] : cells[0]) || "Unknown";
      const rawTopic = topicIndex >= 0 ? cells[topicIndex] : undefined;
      const cleanedTopic = stripLeadingDate(rawTopic) || rawTopic;
      const dateFromTopic = extractDateFromText(rawTopic);
      const dateFromColumn = dateIndex >= 0 ? cells[dateIndex] : undefined;
      const year = yearIndex >= 0 ? cells[yearIndex] : undefined;
      const fallbackTitle = cells.find((cell, index) =>
        index !== categoryIndex &&
        index !== topicIndex &&
        index !== yearIndex &&
        index !== audioLinkIndex &&
        index !== topicLinkIndex &&
        cell,
      )?.trim();
      const dateFromFallback = extractDateFromText(fallbackTitle);
      const rawDate = dateFromColumn || dateFromFallback || dateFromTopic;
      const date = normalizeCsvDateForMatch(rawDate, year) ?? rawDate;
      const title = cleanedTopic || fallbackTitle || line;
      const audioUrl =
        (audioLinkIndex >= 0 ? cells[audioLinkIndex] : undefined) ||
        (topicLinkIndex >= 0 ? cells[topicLinkIndex] : undefined) ||
        undefined;

      return {
        category,
        topic: cleanedTopic || undefined,
        year: year || undefined,
        date: date || undefined,
        speaker: extractSpeakerFromText(cleanedTopic || fallbackTitle || line),
        title,
        audioUrl,
        episodeId: extractCaptivateEpisodeId(audioUrl),
      };
    });
  };

export const getRssPreviewItems = (content: string, lookback: number) => {
  if (typeof window === "undefined") {
    return [];
  }

  const xmlDocument = new window.DOMParser().parseFromString(content, "application/xml");
  const parserError = xmlDocument.querySelector("parsererror");

  if (parserError) {
    return [];
  }

  return Array.from(xmlDocument.querySelectorAll("item"))
    .map((node) => {
      const title = node.querySelector("title")?.textContent?.trim() ?? "";
      const pubDate = node.querySelector("pubDate")?.textContent?.trim() ?? undefined;
      const link = node.querySelector("link")?.textContent?.trim();
      const enclosureUrl = node.querySelector("enclosure")?.getAttribute("url")?.trim();
      const audioUrl = link || enclosureUrl || undefined;

      return {
        title,
        date: normalizeDateForMatch(pubDate) ?? extractDateFromText(title),
        speaker: extractSpeakerFromText(title),
        audioUrl,
        episodeId: extractCaptivateEpisodeId(audioUrl) ?? extractCaptivateEpisodeId(enclosureUrl),
      };
    })
    .filter(item => Boolean(item.title))
    .slice(0, lookback);
};

export const getSourceActionLabel = (count: number) => `View ${count} audio ${count === 1 ? "file" : "files"}`;
