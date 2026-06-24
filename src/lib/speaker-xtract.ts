/**
 * Speaker_xtract — extract, normalise, and resolve canonical speaker names
 * from Masjid Site and MEGA audio titles.
 *
 * Two extraction modes:
 *   Mode 1 — Honorific: name starts at first recognised title word and runs to end
 *             e.g. "...Moulana-Zahir-Karim.mp3" → "Moulana Zahir Karim"
 *   Mode 2 — Bayaan anchor: text AFTER "bayaan/bayan" runs to end (no honorific needed)
 *             e.g. "19 June 2026 - After Asr Bayaan - Dawood Murchie.mp3" → "Dawood Murchie"
 *
 * After extraction hyphens and dashes are converted to spaces so the name is
 * suitable for display, ID3 tags, and Captivate.
 *
 * The canonical resolver checks publish history and the review queue so that
 * "Moulana-Zahir-Karim" and "Moulana Zahir Karim" both resolve to the exact
 * spelling used in previous published records.
 */

import { readPublishHistory } from "@/lib/publish-history";
import { readReviewQueue } from "@/lib/review-queue";
import {
  getSpeakerRegistryCache,
  invalidateSpeakerRegistry,
  setSpeakerRegistryCache,
  SPEAKER_REGISTRY_EVENT,
} from "@/lib/speaker-registry-cache";

export { invalidateSpeakerRegistry, SPEAKER_REGISTRY_EVENT };

// ─── Honorific prefixes ───────────────────────────────────────────────────────

const HONORIFICS = [
  "ml",
  "moulana",
  "maulana",
  "mufti",
  "molana",
  "shaykh",
  "sheikh",
  "shaikh",
  "hajee",
  "haji",
  "bhai",
  "dr",
  "imam",
  "hafiz",
  "qari",
] as const;

const HONORIFIC_PATTERN = new RegExp(`\\b(${HONORIFICS.join("|")})\\b`, "i");
const HONORIFIC_PREFIX_PATTERN = new RegExp(`^(${HONORIFICS.join("|")})\\s+`, "i");

// ─── Bayaan anchor ────────────────────────────────────────────────────────────

const BAYAAN_PATTERN = /\b(bayaan|bayan)\b/i;

// ─── Cleanup helpers ──────────────────────────────────────────────────────────

/**
 * Convert hyphens / en-dashes / em-dashes to spaces and collapse runs.
 * Apply only to the already-extracted speaker slice, not the full title.
 */
export function normalizeSpeakerName(value: string): string {
  return value
    .replace(/[-–—]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ─── Extraction ───────────────────────────────────────────────────────────────

/**
 * Extract a speaker name from a raw audio title or filename.
 *
 * Returns `undefined` when no speaker can be confidently detected.
 * Callers should treat `undefined` as "Missing speaker" and allow manual edit.
 */
export function extractSpeakerXtract(raw?: string): string | undefined {
  if (!raw?.trim()) return undefined;

  const text = raw.replace(/\.mp3$/i, "").trim();

  // Mode 2 — Bayaan anchor: everything after "bayaan/bayan"
  const bayaanMatch = BAYAAN_PATTERN.exec(text);
  if (bayaanMatch) {
    const after = text
      .slice((bayaanMatch.index ?? 0) + bayaanMatch[0].length)
      .replace(/^[\s\-–—:]+/, "")
      .trim();
    if (after.length > 1) {
      return normalizeSpeakerName(after);
    }
  }

  // Mode 1 — Honorific: from first matching title word to end of string
  const honorificMatch = HONORIFIC_PATTERN.exec(text);
  if (honorificMatch?.index !== undefined) {
    const slice = text.slice(honorificMatch.index).trim();
    if (slice.length > 1) {
      return normalizeSpeakerName(slice);
    }
  }

  return undefined;
}

// ─── Registry ─────────────────────────────────────────────────────────────────

export type SpeakerRegistryEntry = {
  display: string;
  normalizedKey: string;
  count: number;
  lastUsedAt?: string;
};

const buildSpeakerRegistryUncached = (): SpeakerRegistryEntry[] => {
  const map = new Map<string, SpeakerRegistryEntry>();

  const addEntry = (display: string, publishedAt?: string) => {
    const cleaned = normalizeSpeakerName(display);
    if (!cleaned || cleaned.length < 2) return;

    const key = registryKey(cleaned);
    if (!key) return;

    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      if (publishedAt && (!existing.lastUsedAt || publishedAt > existing.lastUsedAt)) {
        existing.lastUsedAt = publishedAt;
        if (cleaned.length > existing.display.length) {
          existing.display = cleaned;
        }
      }
    } else {
      map.set(key, { display: cleaned, normalizedKey: key, count: 1, lastUsedAt: publishedAt });
    }
  };

  try {
    const history = readPublishHistory();
    for (const record of history) {
      if (record.speaker) addEntry(record.speaker, record.publishedAt);
    }
  } catch {
    // localStorage may not be available
  }

  try {
    const queue = readReviewQueue();
    for (const item of queue) {
      if (item.artist) addEntry(item.artist);
    }
  } catch {
    // localStorage may not be available
  }

  return Array.from(map.values());
};

/**
 * Returns a cached speaker registry, rebuilt when publish history or the review queue changes.
 */
export const getSpeakerRegistry = (): SpeakerRegistryEntry[] => {
  const cached = getSpeakerRegistryCache<SpeakerRegistryEntry>();
  if (cached !== null) {
    return cached;
  }

  const registry = buildSpeakerRegistryUncached();
  setSpeakerRegistryCache(registry);
  return registry;
};

/**
 * Builds a speaker registry from publish history and the review queue
 * so we can resolve new extractions to the canonical display form.
 * Safe to call server-side (returns empty registry) or before localStorage exists.
 */
export function buildSpeakerRegistry(): SpeakerRegistryEntry[] {
  return getSpeakerRegistry();
}

export const filterSpeakerSuggestions = (
  registry: SpeakerRegistryEntry[],
  query: string,
  limit = 8,
): SpeakerRegistryEntry[] => {
  const normalized = query.trim().toLowerCase();

  const sortEntries = (entries: SpeakerRegistryEntry[]) =>
    [...entries].sort((a, b) => {
      if (normalized) {
        const aStarts = a.display.toLowerCase().startsWith(normalized) ? 1 : 0;
        const bStarts = b.display.toLowerCase().startsWith(normalized) ? 1 : 0;
        if (bStarts !== aStarts) {
          return bStarts - aStarts;
        }
      }

      if (b.count !== a.count) {
        return b.count - a.count;
      }

      return a.display.localeCompare(b.display);
    });

  if (!normalized) {
    return sortEntries(registry).slice(0, limit);
  }

  const queryKey = normalized.replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();

  return sortEntries(
    registry.filter(
      (entry) =>
        entry.display.toLowerCase().includes(normalized) ||
        (queryKey.length > 0 && entry.normalizedKey.includes(queryKey)),
    ),
  ).slice(0, limit);
};

/**
 * Normalises a speaker name to a key suitable for registry lookup:
 * lowercase, no honorific prefix, no punctuation, single-space tokens.
 */
function registryKey(value: string): string {
  return value
    .toLowerCase()
    .replace(HONORIFIC_PREFIX_PATTERN, "")
    .replace(/[-–—.]/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Returns true if two registry keys share at least one surname token
 * (last word of each key must match, plus at least one more token shared).
 */
function keysMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;

  const tokensA = a.split(" ").filter((t) => t.length >= 2);
  const tokensB = b.split(" ").filter((t) => t.length >= 2);
  if (tokensA.length === 0 || tokensB.length === 0) return false;

  const surnameA = tokensA.at(-1)!;
  const surnameB = tokensB.at(-1)!;
  if (surnameA !== surnameB) return false;

  const shared = tokensA.filter((t) => tokensB.includes(t)).length;
  return (
    shared >= 2 ||
    (shared >= 1 && (tokensA.length <= 2 || tokensB.length <= 2))
  );
}

// ─── Canonical resolver ───────────────────────────────────────────────────────

/**
 * Given a freshly extracted speaker string, return the canonical display form
 * that matches what has been used in previous published records.
 *
 * If no match is found the cleaned input is returned as-is so new speakers
 * still get a sensible value without a registry hit.
 *
 * Returns `undefined` only when the input itself is empty.
 */
export function resolveCanonicalSpeaker(
  extracted: string | undefined,
  registry: SpeakerRegistryEntry[],
): string | undefined {
  if (!extracted?.trim()) return undefined;

  const cleaned = normalizeSpeakerName(extracted);
  if (!cleaned) return undefined;

  if (registry.length === 0) return cleaned;

  const inputKey = registryKey(cleaned);

  const candidates = registry.filter((entry) => keysMatch(inputKey, entry.normalizedKey));

  if (candidates.length === 0) return cleaned;

  // Pick the best match: most-used, then most-recent, then longest name
  const best = candidates.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (a.lastUsedAt && b.lastUsedAt) return b.lastUsedAt.localeCompare(a.lastUsedAt);
    return b.display.length - a.display.length;
  })[0];

  return best.display;
}
