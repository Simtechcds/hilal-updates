/**
 * Audio utility functions
 */

import { extractSpeakerXtract, normalizeSpeakerName } from "@/lib/speaker-xtract";
import { buildOutputAudioFileName as buildOutputAudioFileNameFromWorker } from "../../worker/output-audio-filename.js";

export const buildOutputAudioFileName = buildOutputAudioFileNameFromWorker;

/**
 * Speaker title prefixes — the speaker name always starts with one of these.
 * Used to split the category portion from the speaker portion in hyphen-parsed titles.
 */
const SPEAKER_PREFIXES = ["moulana", "mufti", "sheikh", "shaykh", "imam", "hafiz", "qari",
  "hajee", "haji", "bhai", "dr", "molana", "shaikh"];

const CATEGORY_WORD_PATTERN =
  /\b(morning|jumuah|jummah|jummuah|special|shub\s*guz[a-z]*|shubguzari|shubguzri|shubguzarie|jalsa|ramadaan|ramadan|taraweeh|nikah|fajr|eid|after\s*as[ar]r?|after\s*maghrib|haya+tus|saturday)\b/i;

/**
 * Parses a structured audio filename into clean metadata fields.
 *
 * Patterns handled:
 *   Masjid Site: "Fajr • 08-April-2026-Morning-Discourses-Moulana-Zahir-Karim.mp3"
 *   Jumuah:      "Jumuah • 03-April-2026-Jummuah-Moulana-Ilyas-Patel.mp3"
 *   Special:     "Special • 21-March-2026-Eid-Ul-Fitr-Gah-Moulana-A.S-Khatani.mp3"
 *   MEGA/generic: "09-March-2026-Morning-Discourses-Moulana-Zahir-Karim.mp3"
 *
 * Logic:
 *   1. Strip .mp3 and any prefix before "•"
 *   2. Split on hyphens into words
 *   3. First 3 tokens = DD Month YYYY → extract year, build date string
 *   4. Find the speaker prefix token (Moulana/Mufti/etc.)
 *   5. Everything between date and speaker prefix = category description
 *   6. Everything from speaker prefix onward = speaker name
 */
export function parseAudioTitle(raw: string): {
  cleanTitle: string;
  speaker: string;
  category: string;
  year: string;
} {
  // Strip .mp3 extension
  let name = raw.replace(/\.mp3$/i, "").trim();

  // Capture programme prefix before "•" (e.g. "Morning • 16-July-2026") then strip it.
  // Date-only MEGA filenames rely on this hint for category/thumbnail.
  let sectionHint = "";
  const bulletIdx = name.indexOf("•");
  if (bulletIdx !== -1) {
    sectionHint = name.slice(0, bulletIdx).trim();
    name = name.slice(bulletIdx + 1).trim();
  }

  const resolveCategory = (...candidates: string[]) => {
    for (const candidate of candidates) {
      if (!candidate?.trim()) continue;
      const inferred = inferCategory(candidate);
      if (inferred !== "Miscellaneous") return inferred;
    }
    return inferCategory(sectionHint || name);
  };

  const titleDisplayCategory = (categoryRaw: string, category: string) => {
    const raw = categoryRaw.trim();
    // Canonical mid-title so re-parse keeps the programme (not Misc).
    if (category === "Morning" || category === "Morning Program") {
      return raw && /morning|discourse/i.test(raw) ? raw : "Morning Discourses";
    }
    if (category === "Special" || category === "Special Program") {
      // Keep Eid / Laylatul / etc. when they still infer as Special; otherwise use Special Program.
      if (raw && inferCategory(raw) === "Special") return raw;
      return "Special Program";
    }
    if (raw) return raw;
    return category !== "Miscellaneous" ? category : sectionHint || "";
  };

  // Already-formatted titles use " - " (or en/em dash) separators.
  // Must run before hyphen-token splitting, which would strip those dashes.
  // e.g. "02 August 2026 - Morning Discourses - Mufti Yusuf Desai"
  if (/\s[-–—]\s/.test(name)) {
    const parts = name.split(/\s+[-–—]\s+/).map((part) => part.trim()).filter(Boolean);
    const datePart = parts[0] ?? "";
    const year =
      datePart.match(/\b(20\d{2})\b/)?.[1] ??
      name.match(/\b(20\d{2})\b/)?.[1] ??
      new Date().getFullYear().toString();

    let categoryRaw = "";
    let speakerFromParts = "";
    if (parts.length >= 3) {
      categoryRaw = parts[1] ?? "";
      speakerFromParts = parts.slice(2).join(" - ");
    } else if (parts.length === 2) {
      categoryRaw = parts[1] ?? "";
    }

    const hyphenSpeaker = normalizeSpeakerName(speakerFromParts);
    const speaker = extractSpeakerXtract(raw) ?? hyphenSpeaker;
    let category = resolveCategory(categoryRaw, sectionHint, name);

    const weekday = getRecordingWeekday(datePart || name);
    const hasSaturdayText = /\bsaturday\b/i.test(raw);
    if ((weekday === 6 || hasSaturdayText) && (category === "Morning" || category === "Shubguzari")) {
      category = "Saturday Morning";
    }

    const displayCategory = titleDisplayCategory(categoryRaw, category);
    const cleanTitle = [datePart, displayCategory, speaker].filter(Boolean).join(" - ");
    return { cleanTitle, speaker, category, year };
  }

  // Split on hyphens into individual tokens (filename style: 02-August-2026-Morning-…)
  const tokens = name.split("-").map((t) => t.trim()).filter(Boolean);

  // Space-separated titles: "02 August 2026 Morning Discourses Mufti Yusuf Desai"
  if (tokens.length === 1 && /\s/.test(name)) {
    const spaced = name.split(/\s+/).filter(Boolean);
    const yearFromSpaced = spaced.find((part) => /^20\d{2}$/.test(part));
    const year =
      yearFromSpaced ?? (name.match(/\b(20\d{2})\b/)?.[1]) ?? new Date().getFullYear().toString();
    const speaker = extractSpeakerXtract(raw) ?? "";
    const dateMatch = name.match(/^(\d{1,2}\s+[A-Za-z]+\s+20\d{2})\b/);

    if (dateMatch) {
      const dateStr = dateMatch[1];
      let rest = name.slice(dateMatch[0].length).trim();
      if (speaker && rest.toLowerCase().endsWith(speaker.toLowerCase())) {
        rest = rest.slice(0, -speaker.length).trim();
      }
      const categoryRaw = rest;
      let category = resolveCategory(categoryRaw, sectionHint, name);
      const weekday = getRecordingWeekday(dateStr);
      const hasSaturdayText = /\bsaturday\b/i.test(raw);
      if ((weekday === 6 || hasSaturdayText) && (category === "Morning" || category === "Shubguzari")) {
        category = "Saturday Morning";
      }
      const displayCategory = titleDisplayCategory(categoryRaw, category);
      const cleanTitle = [dateStr, displayCategory, speaker].filter(Boolean).join(" - ");
      return { cleanTitle, speaker, category, year };
    }

    const category = resolveCategory(name, sectionHint);
    const cleanTitle =
      category !== "Miscellaneous" && !CATEGORY_WORD_PATTERN.test(name)
        ? `${name} - ${titleDisplayCategory("", category)}`
        : name;
    return {
      cleanTitle,
      speaker,
      category,
      year,
    };
  }

  if (tokens.length < 4) {
    // Too short for full parse (often date-only: 16-July-2026) — keep section hint.
    const category = resolveCategory(sectionHint, name);
    const dateLabel = tokens.join(" ") || name;
    const displayCategory = titleDisplayCategory("", category);
    const cleanTitle =
      category !== "Miscellaneous" && !CATEGORY_WORD_PATTERN.test(dateLabel)
        ? `${dateLabel} - ${displayCategory}`
        : dateLabel;
    return {
      cleanTitle,
      speaker: "",
      category,
      year: (name.match(/\b(20\d{2})\b/)?.[1]) ?? new Date().getFullYear().toString(),
    };
  }

  // First 3 tokens: DD, Month, YYYY
  const day = tokens[0];
  const month = tokens[1];
  const yearToken = tokens[2];
  const year = yearToken.match(/^20\d{2}$/)?.[0] ?? new Date().getFullYear().toString();
  const dateStr = `${day} ${month} ${year}`;

  // Remaining tokens after the date
  const rest = tokens.slice(3);

  // Find where the speaker starts (first token matching a speaker prefix)
  let speakerStartIdx = -1;
  for (let i = 0; i < rest.length; i++) {
    if (SPEAKER_PREFIXES.includes(rest[i].toLowerCase())) {
      speakerStartIdx = i;
      break;
    }
  }

  let categoryWords: string[];
  let speakerWords: string[];

  if (speakerStartIdx > 0) {
    // Category = tokens between date and speaker prefix
    categoryWords = rest.slice(0, speakerStartIdx);
    // Speaker = from prefix onward
    speakerWords = rest.slice(speakerStartIdx);
  } else if (speakerStartIdx === 0) {
    // No category words, speaker starts immediately after date
    categoryWords = [];
    speakerWords = rest;
  } else {
    // No speaker prefix found — everything is category
    categoryWords = rest;
    speakerWords = [];
  }

  const categoryRaw = categoryWords.join(" ");
  // Prefer extractSpeakerXtract on the raw input so bayaan-mode and
  // extended honorifics (Hajee, Bhai, Dr …) are handled; fall back to
  // the hyphen-token join for titles that were already split correctly.
  const hyphenSpeaker = normalizeSpeakerName(speakerWords.join(" "));
  const speaker = extractSpeakerXtract(raw) ?? hyphenSpeaker;
  let category = resolveCategory(categoryRaw, sectionHint, name);

  // Saturday Morning Rule: default to Shubguzari Saturday when the recording date is Saturday.
  const weekday = getRecordingWeekday(dateStr);
  const hasSaturdayText = /\bsaturday\b/i.test(raw);

  if ((weekday === 6 || hasSaturdayText) && (category === "Morning" || category === "Shubguzari")) {
    category = "Saturday Morning";
  }

  // Build clean title: "DD Month YYYY - Category - Speaker"
  const displayCategory = titleDisplayCategory(categoryRaw, category);
  const titleParts = [dateStr, displayCategory, speaker].filter(Boolean);
  const cleanTitle = titleParts.join(" - ");

  return { cleanTitle, speaker, category, year };
}

/**
 * Ensure episode titles use " - " separators:
 * "02 August 2026 - Morning Discourses - Mufti Yusuf Desai"
 * "21 March 2026 - Special Program - Moulana A.S Khatani"
 */
export function formatEpisodeTitle(
  title: string,
  options?: { speaker?: string; category?: string },
): string {
  const raw = String(title ?? "").trim();
  if (!raw) return raw;

  const speaker = String(options?.speaker ?? "").trim();
  const category = normalizeProgrammeCategory(options?.category) || String(options?.category ?? "").trim();
  const canonicalMid =
    category === "Morning"
      ? "Morning Discourses"
      : category === "Special"
        ? "Special Program"
        : category;

  const midFitsCategory = (mid: string) => {
    if (!mid || !category || category === "Miscellaneous") return true;
    if (normalizeProgrammeCategory(mid) === category) return true;
    if (category === "Special" && inferCategory(mid) === "Special") return true;
    if (category === "Morning" && /morning|discourse/i.test(mid)) return true;
    return inferCategory(mid) === category;
  };

  if (/\s[-–—]\s/.test(raw)) {
    const parts = raw
      .split(/\s+[-–—]\s+/)
      .map((part) => part.trim())
      .filter(Boolean);

    if (parts.length >= 2 && canonicalMid) {
      const datePart = parts[0];
      const currentMid = parts.length >= 3 ? parts[1] : "";
      const speakerPart =
        parts.length >= 3 ? parts.slice(2).join(" - ") : speaker || parts[1] || "";
      const mid =
        parts.length >= 3
          ? midFitsCategory(currentMid)
            ? currentMid
            : canonicalMid
          : canonicalMid;
      return [datePart, mid, speakerPart].filter(Boolean).join(" - ");
    }

    return parts.join(" - ");
  }

  const dateMatch = raw.match(/^(\d{1,2}\s+[A-Za-z]+\s+20\d{2})\b/);
  if (dateMatch) {
    const dateStr = dateMatch[1];
    let rest = raw.slice(dateMatch[0].length).trim();
    if (speaker && rest.toLowerCase().endsWith(speaker.toLowerCase())) {
      rest = rest.slice(0, -speaker.length).trim();
    }
    const mid = rest && midFitsCategory(rest) ? rest : canonicalMid || rest;
    return [dateStr, mid, speaker].filter(Boolean).join(" - ");
  }

  return raw;
}

// Shubguzari sub-programmes must be matched before generic parent categories.
// Captivate has feeds for After Asr, After Maghrib, Hayatus Sahaba, and Saturday Morning.
const CATEGORY_MAP: Array<[RegExp, string]> = [
  [/after\s*as[ar]r?|shub\s*guz[a-z]*\s+after\s*as[ar]r?/i, "After Asr"],
  [/after\s*maghrib|shub\s*guz[a-z]*\s+after\s*maghrib/i, "After Maghrib"],
  [/haya+tus\s*sahaba|shub\s*guz[a-z]*\s+haya/i, "Hayatus Sahaba"],
  [/saturday\s*morning|shub\s*guz[a-z]*\s+saturday|saturday|shub\s*guz[a-z]*\s+fajr|after\s*fajr/i, "Saturday Morning"],
  [/jumuah|jummah|jummuah/i, "Jumuah"],
  [/taraweeh/i, "Taraweeh"],
  [/ramadaan|ramadan/i, "Ramadaan"],
  [/nikah/i, "Nikah"],
  [/jalsa/i, "Jalsa"],
  [/special\s*programs?/i, "Special"],
  [/special/i, "Special"],
  [/shub\s*guz[a-z]*/i, "Shubguzari"],
  [/eid/i, "Special"],
  [/laylatul/i, "Special"],
  [/milad|moulood|mawlid/i, "Special"],
  [/isra|miraaj|miraj/i, "Special"],
  [/muharram|ashura/i, "Special"],
  [/independence/i, "Special"],
  [/morning/i, "Morning"],
  [/fajr/i, "Morning"],
];

function inferCategory(value: string): string {
  for (const [pattern, label] of CATEGORY_MAP) {
    if (pattern.test(value)) return label;
  }
  return "Miscellaneous";
}

/** Map Captivate / feed labels to the programme names used for ID3 + routing. */
export function normalizeProgrammeCategory(value?: string): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (lower === "special program" || lower === "special programmes" || lower === "special programs") {
    return "Special";
  }
  if (lower === "morning program" || lower === "morning discourses" || lower === "morning discourse") {
    return "Morning";
  }
  if (lower === "nikah collection") return "Nikah";
  if (lower === "jalsa collection") return "Jalsa";
  if (lower === "misc" || lower === "misc.") return "Miscellaneous";
  return raw;
}

const MONTH_INDEX: Record<string, number> = {
  january: 0,
  jan: 0,
  february: 1,
  feb: 1,
  march: 2,
  mar: 2,
  april: 3,
  apr: 3,
  may: 4,
  june: 5,
  jun: 5,
  july: 6,
  jul: 6,
  august: 7,
  aug: 7,
  september: 8,
  sep: 8,
  sept: 8,
  october: 9,
  oct: 9,
  november: 10,
  nov: 10,
  december: 11,
  dec: 11,
};

const RECORDING_DATE_PATTERN = /\b(\d{1,2})[-\s]+([A-Za-z]{3,9})[-\s]+(20\d{2})\b/;

/**
 * Local weekday (0=Sun … 6=Sat) from a DD Month YYYY stamp in the title.
 * Returns null when no reliable calendar date can be parsed.
 */
export function getRecordingWeekday(text: string): number | null {
  const match = text.match(RECORDING_DATE_PATTERN);
  if (!match) return null;

  const day = Number(match[1]);
  const month = MONTH_INDEX[match[2].toLowerCase()];
  const year = Number(match[3]);
  if (!Number.isFinite(day) || month === undefined || !Number.isFinite(year)) {
    return null;
  }

  const date = new Date(year, month, day);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
    return null;
  }

  return date.getDay();
}

/**
 * Shubguzari Saturday toggle:
 * - Saturday date → show (default programme is Shubguzari Saturday)
 * - Unparseable date → show for morning-family categories (manual choice)
 * - Any other weekday → never show
 */
export function shouldShowShubguzariSaturdayToggle({
  title,
  category,
}: {
  title: string;
  category: string;
}): boolean {
  const weekday = getRecordingWeekday(title);
  if (weekday !== null && weekday !== 6) {
    return false;
  }

  const normalized = category.trim().toLowerCase();
  const isMorningFamily =
    normalized === "morning" ||
    normalized === "saturday morning" ||
    normalized === "shubguzari" ||
    /\bsaturday\b/i.test(title);

  return isMorningFamily;
}

/**
 * Detects the actual bitrate of an MP3 file by reading its frame header.
 * Handles MPEG1/MPEG2, Layer I/II/III correctly.
 */
export async function detectAudioBitrate(audioUrl: string): Promise<string> {
  try {
    const response = await fetch(audioUrl, {
      headers: { Range: "bytes=0-65535" },
    });

    if (!response.ok) return "Unknown";

    const buf = await response.arrayBuffer();
    const view = new DataView(buf);

    // Skip ID3v2 tag if present
    let offset = 0;
    if (
      view.getUint8(0) === 0x49 &&
      view.getUint8(1) === 0x44 &&
      view.getUint8(2) === 0x33
    ) {
      const id3Size =
        ((view.getUint8(6) & 0x7f) << 21) |
        ((view.getUint8(7) & 0x7f) << 14) |
        ((view.getUint8(8) & 0x7f) << 7) |
        (view.getUint8(9) & 0x7f);
      offset = 10 + id3Size;
    }

    const BITRATE_TABLE: Record<string, number[]> = {
      "3-3": [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
      "3-2": [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
      "3-1": [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
      "2-3": [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
      "2-2": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
      "2-1": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
    };

    for (let i = offset; i < view.byteLength - 4; i++) {
      const b0 = view.getUint8(i);
      const b1 = view.getUint8(i + 1);

      if (b0 !== 0xff || (b1 & 0xe0) !== 0xe0) continue;

      const version = (b1 >> 3) & 0x03;
      const layer = (b1 >> 1) & 0x03;
      const b2 = view.getUint8(i + 2);
      const bitrateIdx = (b2 >> 4) & 0x0f;

      if (bitrateIdx === 0 || bitrateIdx === 15) continue;

      const vKey = version === 3 ? "3" : "2";
      const lKey = String(layer);
      const table = BITRATE_TABLE[`${vKey}-${lKey}`];

      if (!table) continue;

      const kbps = table[bitrateIdx];
      if (kbps > 0) return `${kbps}kbps`;
    }

    return "Unknown";
  } catch {
    return "Unknown";
  }
}

/**
 * Format file size in human-readable format
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}
