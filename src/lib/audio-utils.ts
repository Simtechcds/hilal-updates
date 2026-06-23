/**
 * Audio utility functions
 */

import { extractSpeakerXtract, normalizeSpeakerName } from "@/lib/speaker-xtract";

/**
 * Speaker title prefixes — the speaker name always starts with one of these.
 * Used to split the category portion from the speaker portion in hyphen-parsed titles.
 */
const SPEAKER_PREFIXES = ["moulana", "mufti", "sheikh", "shaykh", "imam", "hafiz", "qari",
  "hajee", "haji", "bhai", "dr", "molana", "shaikh"];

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

  // Strip source prefix before "•" (e.g. "Fajr • ...")
  const bulletIdx = name.indexOf("•");
  if (bulletIdx !== -1) {
    name = name.slice(bulletIdx + 1).trim();
  }

  // Split on hyphens into individual tokens
  const tokens = name.split("-").map((t) => t.trim()).filter(Boolean);

  if (tokens.length < 4) {
    // Too short to parse — return as-is
    return {
      cleanTitle: tokens.join(" "),
      speaker: "",
      category: inferCategory(name),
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
  const category = inferCategory(categoryRaw || name);

  // Build clean title: "DD Month YYYY - Category - Speaker"
  const titleParts = [dateStr, categoryRaw, speaker].filter(Boolean);
  const cleanTitle = titleParts.join(" - ");

  return { cleanTitle, speaker, category, year };
}

const CATEGORY_MAP: Array<[RegExp, string]> = [
  [/jumuah|jummah|jummuah/i, "Jumuah"],
  [/morning/i, "Morning"],
  [/taraweeh/i, "Taraweeh"],
  [/ramadaan|ramadan/i, "Ramadaan"],
  [/nikah/i, "Nikah"],
  [/jalsa/i, "Jalsa"],
  [/special/i, "Special"],
  [/shubguzari/i, "Shubguzari"],
  [/eid/i, "Special"],
  [/laylatul/i, "Special"],
  [/fajr/i, "Morning"],
];

function inferCategory(value: string): string {
  for (const [pattern, label] of CATEGORY_MAP) {
    if (pattern.test(value)) return label;
  }
  return "Miscellaneous";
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
