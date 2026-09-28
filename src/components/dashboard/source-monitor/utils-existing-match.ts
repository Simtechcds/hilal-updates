import type { SourceScanItem } from "@/lib/audio-sources/index";
import type {
  ExistingAudioMatchOutcome,
  ExistingAudioScanResult,
  ExistingMatchRecord,
  PipelineAudioRef,
  SpeakerMatchProfile,
} from "./types";
import {
  extractCaptivateEpisodeId,
  extractFileName,
  extractSpeakerFromText,
  normalizeCategoryForMatch,
  normalizeDateForMatch,
  normalizeSpeakerForMatch,
  parseDurationToSeconds,
  parseSizeToMb,
  stripCategoryPrefix,
  stripProgrammePrefix,
} from "./utils";

const CATEGORY_HINT_PATTERN =
  /\b(morning|jumuah|jummah|jummuah|special|shub\s*guz[a-z]*|shubguzari|shubguzri|jalsa|ramadaan|ramadan|taraweeh|nikah|fajr|after\s*as[ar]r?|after\s*maghrib|haya+tus)\b/i;

/** Parent MEGA Shubguzari folder and Captivate/CSV programme children — not Morning. */
const SHUBGUZARI_FAMILY = new Set([
  "shubguzari",
  "shubguzri",
  "after asr",
  "after maghrib",
  "hayatus sahaba",
  "saturday morning",
]);

const extractCategoryHint = (...values: Array<string | undefined>) => {
  for (const value of values) {
    if (!value) continue;
    const match = value.match(CATEGORY_HINT_PATTERN);
    if (match) {
      return normalizeCategoryForMatch(match[1]);
    }
  }
  return "";
};

const MORNING_FAMILY = new Set(["morning", "fajr", "fajr advices"]);

const categoriesCompatible = (left?: string, right?: string) => {
  if (!left || !right) return false;
  if (left === right) return true;
  // The Masjid Site morning page is labelled Fajr. That is the Morning programme.
  if (MORNING_FAMILY.has(left) && MORNING_FAMILY.has(right)) return true;
  // Prefix only ("shubguzari after asr" ↔ "shubguzari"). Never "saturday morning" ↔ "morning".
  if (left.startsWith(`${right} `) || right.startsWith(`${left} `)) return true;
  return SHUBGUZARI_FAMILY.has(left) && SHUBGUZARI_FAMILY.has(right);
};

/** Same-day duration/size is not enough if programmes clearly differ (Morning vs Shubguzari). */
const categoriesAllowSameDayFingerprint = (left?: string, right?: string) => {
  if (!left || !right) return true;
  return categoriesCompatible(left, right);
};

const isOpaqueMegaTitle = (item: SourceScanItem) =>
  Boolean(item.needsRepair) || /^undecrypted mega audio/i.test(item.title ?? "");

const sizesCloseEnough = (leftMb?: number, rightMb?: number) => {
  if (leftMb === undefined || rightMb === undefined || leftMb <= 0 || rightMb <= 0) {
    return false;
  }
  const delta = Math.abs(leftMb - rightMb);
  const larger = Math.max(leftMb, rightMb);
  // Absolute slack for small files + relative slack for large ones.
  return delta <= 2 || delta / larger <= 0.08;
};

const durationsCloseEnough = (leftSec?: number, rightSec?: number) => {
  if (leftSec === undefined || rightSec === undefined || leftSec <= 0 || rightSec <= 0) {
    return false;
  }
  return Math.abs(leftSec - rightSec) <= 8;
};

const normalizeAudioUrlForMatch = (value?: string) => {
  if (!value) return "";
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`.toLowerCase().replace(/\/+$/, "");
  } catch {
    return value.trim().toLowerCase().replace(/\/+$/, "");
  }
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
    const withoutDate = trimLeadingDate(withoutCategory);

    [trimmedValue, withoutCategory, withoutDate].forEach((candidate) => {
      const normalizedCandidate = normalizeMatchValue(candidate);

      if (normalizedCandidate) {
        variants.add(normalizedCandidate);
      }
    });
  });

  return Array.from(variants);
};

const trimLeadingDate = (value?: string) =>
  value
    ?.replace(/^\d{1,2}-[A-Za-z]{3}-\d{2,4}\s*[-–—:]?\s*/i, "")
    .replace(/^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}\s*[-–—:]?\s*/i, "")
    .trim();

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
        // Lecture date in the title wins. Captivate pubDate is the upload day,
        // so a June recording republished in September must still match June.
        dateToken:
          normalizeDateForMatch(item.title) ??
          normalizeDateForMatch(item.topic) ??
          normalizeDateForMatch(item.date),
        speakerToken: normalizeSpeakerForMatch(item.speaker ?? extractSpeakerFromText(topicOrTitle)),
        categoryToken:
          normalizeCategoryForMatch(item.category) || extractCategoryHint(item.category, item.title, item.topic),
        episodeId: item.episodeId ?? extractCaptivateEpisodeId(item.audioUrl),
        audioUrl: normalizeAudioUrlForMatch(item.audioUrl) || undefined,
        durationSeconds: parseDurationToSeconds(item.duration),
        sizeMb: parseSizeToMb(item.fileSize),
      };
    }),
  );

/** Build match records from pending / review / published pipeline items. */
export const buildPipelineMatchRecords = (items: PipelineAudioRef[]): ExistingMatchRecord[] =>
  items
    .filter((item) => Boolean(item.title?.trim() || item.audioUrl?.trim()))
    .map((item) => {
      const topicOrTitle = item.title;
      return {
        variants: buildMatchVariants(
          item.title,
          item.category ? `${item.category} ${topicOrTitle}` : undefined,
          item.speaker ? `${item.speaker} ${topicOrTitle}` : undefined,
          item.album ? `${item.album} ${topicOrTitle}` : undefined,
          item.source,
        ),
        dateToken: normalizeDateForMatch(item.title),
        speakerToken: normalizeSpeakerForMatch(
          item.speaker ?? extractSpeakerFromText(topicOrTitle),
        ),
        categoryToken:
          normalizeCategoryForMatch(item.category) ||
          normalizeCategoryForMatch(item.album) ||
          extractCategoryHint(item.category, item.album, item.source, item.title),
        episodeId: extractCaptivateEpisodeId(item.audioUrl),
        audioUrl: normalizeAudioUrlForMatch(item.audioUrl) || undefined,
      };
    });

export const mergeMatchRecords = (
  ...groups: ExistingMatchRecord[][]
): ExistingMatchRecord[] => groups.flat().filter(Boolean);

export const getLatestCsvExistingAudioDate = (results: ExistingAudioScanResult[]) =>
  results
    .filter((result) => result.type === "csv")
    .flatMap((result) => result.items)
    .map((item) => normalizeDateForMatch(item.date) ?? normalizeDateForMatch(item.title))
    .filter((value): value is string => Boolean(value))
    .sort((left, right) => right.localeCompare(left))[0];

export const buildExistingAudioReference = (
  results: ExistingAudioScanResult[],
  pipelineItems: PipelineAudioRef[] = [],
) => ({
  matchRecords: mergeMatchRecords(
    buildExistingMatchRecords(results),
    buildPipelineMatchRecords(pipelineItems),
  ),
  latestCsvDate: getLatestCsvExistingAudioDate(results),
});

export const getSourceScanItemDateToken = (item: SourceScanItem) =>
  normalizeDateForMatch(item.recordedAt) ??
  normalizeDateForMatch(item.title) ??
  normalizeDateForMatch(extractFileName(item.audioUrl));

type CatalogueMatchIndex = {
  byUrl: Map<string, ExistingMatchRecord>;
  byEpisodeId: Map<string, ExistingMatchRecord>;
  byDate: Map<string, ExistingMatchRecord[]>;
  byExactVariant: Map<string, ExistingMatchRecord>;
};

const catalogueIndexes = new WeakMap<ExistingMatchRecord[], CatalogueMatchIndex>();

/** Built once per catalogue array. Later files look up the lecture day, not every episode. */
const indexCatalogue = (records: ExistingMatchRecord[]): CatalogueMatchIndex => {
  const cached = catalogueIndexes.get(records);
  if (cached) {
    return cached;
  }

  const byUrl = new Map<string, ExistingMatchRecord>();
  const byEpisodeId = new Map<string, ExistingMatchRecord>();
  const byDate = new Map<string, ExistingMatchRecord[]>();
  const byExactVariant = new Map<string, ExistingMatchRecord>();

  for (const record of records) {
    if (record.audioUrl && !byUrl.has(record.audioUrl)) {
      byUrl.set(record.audioUrl, record);
    }
    if (record.episodeId && !byEpisodeId.has(record.episodeId)) {
      byEpisodeId.set(record.episodeId, record);
    }
    for (const variant of record.variants) {
      if (variant && !byExactVariant.has(variant)) {
        byExactVariant.set(variant, record);
      }
    }
    if (!record.dateToken) {
      continue;
    }
    const bucket = byDate.get(record.dateToken);
    if (bucket) {
      bucket.push(record);
    } else {
      byDate.set(record.dateToken, [record]);
    }
  }

  const index = { byUrl, byEpisodeId, byDate, byExactVariant };
  catalogueIndexes.set(records, index);
  return index;
};

export const getExistingAudioMatch = (
  item: SourceScanItem,
  existingMatchRecords: ExistingMatchRecord[],
): ExistingAudioMatchOutcome => {
  if (existingMatchRecords.length === 0) {
    return { matched: false };
  }

  const index = indexCatalogue(existingMatchRecords);
  const sourceAudioUrl = normalizeAudioUrlForMatch(item.audioUrl);
  if (sourceAudioUrl) {
    const urlMatch = index.byUrl.get(sourceAudioUrl);
    if (urlMatch) {
      return { matched: true, reason: urlMatch.episodeId ? "episode-id" : "pipeline" };
    }
  }

  const sourceEpisodeId = extractCaptivateEpisodeId(item.audioUrl);
  const episodeMatch = sourceEpisodeId ? index.byEpisodeId.get(sourceEpisodeId) : undefined;
  if (episodeMatch) {
    return { matched: true, reason: "episode-id" };
  }

  const opaqueTitle = isOpaqueMegaTitle(item);
  const sourceCandidates = opaqueTitle
    ? []
    : buildMatchVariants(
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
  const sourceCategoryToken =
    normalizeCategoryForMatch(item.section) ||
    extractCategoryHint(item.section, item.title, extractFileName(item.audioUrl));
  const sourceSizeMb = parseSizeToMb(item.size);
  const sourceDurationSec = parseDurationToSeconds(item.duration);
  // Lecture day first. A dated file only compares that day's episodes.
  const sameDay = sourceDateToken ? index.byDate.get(sourceDateToken) ?? [] : existingMatchRecords;

  for (const candidate of sourceCandidates) {
    const exact = index.byExactVariant.get(candidate);
    if (exact) {
      return { matched: true, reason: "name" };
    }
  }

  // Date + duration fingerprint (same day, nearly same length).
  if (sourceDateToken && sourceDurationSec !== undefined) {
    const durationMatch = sameDay.find(
      (record) =>
        record.dateToken === sourceDateToken &&
        durationsCloseEnough(sourceDurationSec, record.durationSeconds) &&
        categoriesAllowSameDayFingerprint(sourceCategoryToken, record.categoryToken),
    );
    if (durationMatch) {
      return { matched: true, reason: "date-duration" };
    }
  }

  // Date + file size fingerprint (same day, nearly same size).
  if (sourceDateToken && sourceSizeMb !== undefined) {
    const sizeMatch = sameDay.find(
      (record) =>
        record.dateToken === sourceDateToken &&
        sizesCloseEnough(sourceSizeMb, record.sizeMb) &&
        categoriesAllowSameDayFingerprint(sourceCategoryToken, record.categoryToken),
    );
    if (sizeMatch) {
      return { matched: true, reason: "date-size" };
    }
  }

  // Date + category (incl. Shubguzari parent ↔ programme children).
  if (sourceDateToken && sourceCategoryToken) {
    const dateCategoryMatch = sameDay.find(
      (existingRecord) =>
        existingRecord.dateToken === sourceDateToken &&
        categoriesCompatible(sourceCategoryToken, existingRecord.categoryToken),
    );
    if (dateCategoryMatch) {
      return { matched: true, reason: "date-category-name" };
    }
  }

  // Date-only MEGA files with no category still match pipeline/CSV by same calendar day
  // when the existing record also has no conflicting different category required.
  if (sourceDateToken && !sourceCategoryToken) {
    const sameDayRecords = sameDay;
    if (sameDayRecords.length === 1) {
      return { matched: true, reason: "date-only" };
    }
  }

  // Undecrypted / unnamed MEGA files: names never match CSV — use date (+ section family).
  if (opaqueTitle && sourceDateToken) {
    const sameDayRecords = sameDay;
    if (sameDayRecords.length > 0) {
      const compatible = sourceCategoryToken
        ? sameDayRecords.filter(
            (record) =>
              !record.categoryToken ||
              categoriesCompatible(sourceCategoryToken, record.categoryToken),
          )
        : sameDayRecords;

      if (compatible.length >= 1) {
        return {
          matched: true,
          reason: sourceCategoryToken ? "date-category-name" : "date-only",
        };
      }

      // Only one published item that calendar day — treat as already updated.
      if (sameDayRecords.length === 1) {
        return { matched: true, reason: "date-only" };
      }
    }
  }

  if (sourceCandidates.length === 0) {
    return { matched: false };
  }

  for (const existingRecord of sameDay) {
    const hasVariantMatch = sourceCandidates.some((candidate) =>
      existingRecord.variants.some(
        (existingValue) =>
          candidate === existingValue ||
          (candidate.length >= 12 && existingValue.length >= 12 && candidate.includes(existingValue)) ||
          (existingValue.length >= 12 && candidate.length >= 12 && existingValue.includes(candidate)),
      ),
    );

    if (hasVariantMatch) {
      const exactTitle = sourceCandidates.some((candidate) =>
        existingRecord.variants.some((existingValue) => candidate === existingValue),
      );
      // Same wording is the same lecture, even when Captivate's pubDate is the upload day.
      if (exactTitle) {
        return { matched: true, reason: "name" };
      }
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

    if (
      hasDateSpeakerMatch &&
      categoriesAllowSameDayFingerprint(sourceCategoryToken, existingRecord.categoryToken)
    ) {
      return { matched: true, reason: "date-speaker" };
    }

    const hasDateCategoryMatch = Boolean(
      sourceDateToken &&
        existingRecord.dateToken &&
        sourceDateToken === existingRecord.dateToken &&
        categoriesCompatible(sourceCategoryToken, existingRecord.categoryToken),
    );

    if (hasDateCategoryMatch) {
      return { matched: true, reason: "date-category-name" };
    }
  }

  return { matched: false };
};

export const hasExistingAudioMatch = (item: SourceScanItem, existingMatchRecords: ExistingMatchRecord[]) =>
  getExistingAudioMatch(item, existingMatchRecords).matched;
