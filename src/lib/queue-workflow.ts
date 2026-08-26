import {
  getMissingRequiredMetadataFields,
  type PendingMetadataDraft,
} from "@/components/dashboard/PendingMetadataDialog";
import { getCategoryThumbnail } from "@/lib/constants";
import {
  detectAudioBitrate,
  formatEpisodeTitle,
  normalizeProgrammeCategory,
  parseAudioTitle,
} from "@/lib/audio-utils";
import { buildSpeakerRegistry, extractSpeakerXtract, resolveCanonicalSpeaker } from "@/lib/speaker-xtract";
import type { AudioItem } from "@/types/dashboard";

export const DEFAULT_OUTPUT_BITRATE = "64kbps";

export type ReviewQueueItem = {
  id?: string | number;
  title: string;
  artist: string;
  album: string;
  category?: string;
  year: string;
  genre: string;
  bitrate: string;
  thumbnail?: string;
  duration: string;
  currentTime: string;
  audioUrl?: string;
};

export const buildMetadataFromAudioItem = (item: AudioItem): PendingMetadataDraft => {
  const { cleanTitle, speaker: parsedSpeaker, category: parsedCategory, year: parsedYear } = parseAudioTitle(item.title);
  const year =
    parsedYear ||
    (item.detectedTime.match(/\b(20\d{2})\b/)?.[1] ?? new Date().getFullYear().toString());

  // Use extractSpeakerXtract as the primary source (handles bayaan mode,
  // extended honorifics, and returns undefined when uncertain). Fall back
  // to what parseAudioTitle already found via hyphen-splitting.
  const rawSpeaker =
    extractSpeakerXtract(item.title) ??
    extractSpeakerXtract(item.audioUrl) ??
    parsedSpeaker;

  // Resolve to the canonical display form used in previous publish records
  const registry = buildSpeakerRegistry();
  const speaker = resolveCanonicalSpeaker(rawSpeaker || undefined, registry) ?? rawSpeaker ?? "";

  const validCategories = [
    "After Asr",
    "After Maghrib",
    "Hayatus Sahaba",
    "Saturday Morning",
    "Jumuah",
    "Morning",
    "Shubguzari",
    "Special",
    "Jalsa",
    "Ramadaan",
    "Taraweeh",
    "Nikah",
  ];
  const combinedText = `${item.source || ""} ${item.title || ""}`.toLowerCase();
  let sourceCategory = validCategories.find((c) => combinedText.includes(c.toLowerCase()));
  if (!sourceCategory && /special\s*programs?/.test(combinedText)) {
    sourceCategory = "Special";
  } else if (!sourceCategory && (/shub\s*guz.*fajr/i.test(combinedText) || /after\s*fajr/i.test(combinedText))) {
    sourceCategory = "Saturday Morning";
  } else if (!sourceCategory && /shub\s*guz/i.test(combinedText)) {
    sourceCategory = "Shubguzari";
  }
  // Prefer a real programme category over Miscellaneous from date-only filenames.
  // Sub-programmes (After Asr, etc.) from the title beat a generic MEGA "Shubguzari" section.
  const rawCategory =
    (parsedCategory && parsedCategory !== "Miscellaneous" ? parsedCategory : undefined) ||
    sourceCategory ||
    parsedCategory ||
    "";
  const category = normalizeProgrammeCategory(rawCategory) || rawCategory;

  return {
    title: formatEpisodeTitle(cleanTitle || item.title, { speaker, category }),
    speaker,
    category,
    album: category,
    year,
    genre: "Lecture",
    bitrate: DEFAULT_OUTPUT_BITRATE,
    thumbnail: getCategoryThumbnail(category || sourceCategory || "miscellaneous"),
  };
};

export const isMetadataComplete = (metadata: PendingMetadataDraft) =>
  getMissingRequiredMetadataFields(metadata).length === 0;

export const reviewMetadataFromDraft = (metadata: PendingMetadataDraft): PendingMetadataDraft => {
  const category =
    normalizeProgrammeCategory(metadata.category || metadata.album) ||
    metadata.category ||
    metadata.album ||
    "";
  const album =
    normalizeProgrammeCategory(metadata.album || metadata.category) ||
    metadata.album ||
    category;

  return {
    ...metadata,
    category,
    album,
    thumbnail: metadata.thumbnail || getCategoryThumbnail(category || album),
  };
};

export const buildReviewQueueItem = (
  item: AudioItem,
  metadata: PendingMetadataDraft,
  bitrate: string = DEFAULT_OUTPUT_BITRATE,
): ReviewQueueItem => ({
  id: item.id,
  title: metadata.title,
  artist: metadata.speaker,
  album: metadata.album || metadata.category,
  category: metadata.category,
  year: metadata.year,
  genre: metadata.genre || "Lecture",
  bitrate: bitrate || DEFAULT_OUTPUT_BITRATE,
  thumbnail: metadata.thumbnail || getCategoryThumbnail(metadata.category || metadata.album),
  duration: item.duration,
  currentTime: "0:00",
  audioUrl: item.audioUrl,
});

export const reviewQueueItemFromDraft = (
  item: ReviewQueueItem,
  metadata: PendingMetadataDraft,
): ReviewQueueItem => {
  const normalized = reviewMetadataFromDraft(metadata);

  return {
    ...item,
    title: normalized.title,
    artist: normalized.speaker,
    album: normalized.album || normalized.category,
    category: normalized.category,
    year: normalized.year,
    genre: normalized.genre || "Lecture",
    bitrate: normalized.bitrate || DEFAULT_OUTPUT_BITRATE,
    thumbnail: normalized.thumbnail,
  };
};

const estimateBitrateFromSize = (size: string | undefined, durationSeconds: number): string => {
  const sizeMatch = size?.match(/([\d.]+)\s*(KB|MB|GB)/i);
  if (!sizeMatch || !durationSeconds || !Number.isFinite(durationSeconds)) {
    return "Unknown";
  }

  const bytes =
    parseFloat(sizeMatch[1]) *
    (sizeMatch[2].toUpperCase() === "GB"
      ? 1024 ** 3
      : sizeMatch[2].toUpperCase() === "MB"
        ? 1024 ** 2
        : 1024);
  const est = Math.round((bytes * 8) / durationSeconds / 1000);
  const standards = [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  const nearest = standards.reduce((a, b) => (Math.abs(b - est) < Math.abs(a - est) ? b : a));
  return `~${nearest}kbps`;
};

export const resolveAudioBitrate = async (
  audioUrl: string | undefined,
  size: string | undefined,
  metadataBitrate?: string,
): Promise<string> => {
  if (metadataBitrate && metadataBitrate !== "Unknown" && metadataBitrate.trim() !== "") {
    return metadataBitrate;
  }

  if (!audioUrl) {
    return "Unknown";
  }

  const detected = await detectAudioBitrate(audioUrl);
  if (detected !== "Unknown") {
    return detected;
  }

  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = "metadata";

    audio.addEventListener(
      "loadedmetadata",
      () => {
        resolve(estimateBitrateFromSize(size, audio.duration));
      },
      { once: true },
    );

    audio.addEventListener(
      "error",
      () => {
        resolve("Unknown");
      },
      { once: true },
    );

    audio.src = audioUrl;
  });
};
