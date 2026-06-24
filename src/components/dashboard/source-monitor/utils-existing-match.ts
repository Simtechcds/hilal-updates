import type { SourceScanItem } from "@/lib/audio-sources/index";
import type {
  ExistingAudioMatchOutcome,
  ExistingAudioScanResult,
  ExistingMatchRecord,
  SpeakerMatchProfile,
} from "./types";
import {
  extractCaptivateEpisodeId,
  extractFileName,
  extractSpeakerFromText,
  normalizeCategoryForMatch,
  normalizeDateForMatch,
  normalizeSpeakerForMatch,
  stripCategoryPrefix,
  stripProgrammePrefix,
} from "./utils";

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
