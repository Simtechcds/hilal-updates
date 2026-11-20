/**
 * Captivate already has these lectures when the episode date and programme match.
 * Jumuah titles on the feed are topics, so the filename will not match the title.
 * The lecture day on the feed (pubDate, or a date written in the title) is the check.
 */

import { logError } from "./worker-logger.js";

const FEEDS = [
  ["morning", "https://feeds.captivate.fm/morning-program/"],
  ["jumuah", "https://feeds.captivate.fm/jumuah/"],
  ["special", "https://feeds.captivate.fm/special-program/"],
  ["nikah", "https://feeds.captivate.fm/nikah-collection/"],
  ["taraweeh", "https://feeds.captivate.fm/taraweeh/"],
  ["after asr", "https://feeds.captivate.fm/shubguzari-after-asr/"],
  ["after maghrib", "https://feeds.captivate.fm/shubguzari-after/"],
  ["hayatus sahaba", "https://feeds.captivate.fm/shubguzari-hayaatus/"],
  ["saturday morning", "https://feeds.captivate.fm/shubguzari-saturday/"],
  ["jalsa", "https://feeds.captivate.fm/h-jalsa-collection/"],
];

/**
 * Khatani shows often have no public RSS URL. Catalogue checks use the show id map
 * and the Captivate episodes API. Slugs must match CAPTIVATE_SHOW_ID_MAP keys.
 */
const KHATANI_SHOWS = [
  ["jumuah", "khatani-jumuah"],
  ["fajr advices", "khatani-fajr-advices"],
  ["ramadaan", "khatani-ramadaan"],
  ["special", "khatani-special"],
  ["ijtima", "khatani-ijtima"],
  ["exclusive", "khatani-exclusive"],
];

const loadFeedCatalogue = async (feeds, label) => {
  const keys = new Set();
  const titles = new Set();
  const failed = new Set();

  await Promise.all(
    feeds.map(async ([category, url]) => {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
        if (!response.ok) throw new Error(`status ${response.status}`);
        const xml = await response.text();
        for (const key of catalogueKeysFromFeed(xml, category)) keys.add(key);
        for (const key of catalogueTitlesFromFeed(xml)) titles.add(key);
      } catch (error) {
        failed.add(category);
        logError(`[Auto-Scan] Captivate ${label}${category} feed check failed: ${error.message}`);
      }
    }),
  );

  return { keys, titles, failed };
};

const readShowIdMap = () => {
  try {
    const raw = String(process.env.CAPTIVATE_SHOW_ID_MAP || "").trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const resolveMappedShowId = (map, slug) => {
  const direct = map?.[slug];
  if (typeof direct === "string" && direct.trim()) return direct.trim();
  const withSlash = map?.[`https://feeds.captivate.fm/${slug}/`];
  if (typeof withSlash === "string" && withSlash.trim()) return withSlash.trim();
  const bare = map?.[`https://feeds.captivate.fm/${slug}`];
  if (typeof bare === "string" && bare.trim()) return bare.trim();
  return "";
};

const authenticateCaptivate = async () => {
  const userId = String(process.env.CAPTIVATE_USER_ID || "").trim();
  const apiKey = String(process.env.CAPTIVATE_API_KEY || "").trim();
  if (!userId || !apiKey) throw new Error("Captivate credentials missing");
  const response = await fetch("https://api.captivate.fm/authenticate/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ username: userId, token: apiKey }),
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) throw new Error(`auth ${response.status}`);
  const data = await response.json();
  const token = data?.user?.token;
  if (!token) throw new Error("auth token missing");
  return token;
};

const MONTHS = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  septembert: 9,
  sept: 9,
  sep: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

const cleanDateText = (value) => String(value || "").replace(/septembert/gi, "september");

export const lectureDateFromText = (value) => {
  const text = cleanDateText(value);
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;

  const long = text.match(/\b(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](20\d{2})\b/);
  if (!long) return "";
  const month = MONTHS[long[2].toLowerCase()];
  if (!month) return "";
  return `${long[3]}-${String(month).padStart(2, "0")}-${String(long[1]).padStart(2, "0")}`;
};

export const catalogueCategory = (category, section) => {
  const raw = `${section || ""} ${category || ""}`.toLowerCase();
  if (/after\s*as/.test(raw)) return "after asr";
  if (/after\s*maghrib/.test(raw)) return "after maghrib";
  if (/haya+tus/.test(raw)) return "hayatus sahaba";
  if (/saturday/.test(raw)) return "saturday morning";
  if (/jumuah|jummah|jummuah/.test(raw)) return "jumuah";
  if (/nikah/.test(raw)) return "nikah";
  if (/taraweeh/.test(raw)) return "taraweeh";
  if (/special|eid|laylatul|milad|moulood|mawlid/.test(raw)) return "special";
  if (/jalsa|hifz/.test(raw)) return "jalsa";
  if (/fajr|morning/.test(raw)) return "morning";
  return "";
};

/** Exact episode title, ignoring case, punctuation, a "Section •" prefix and .mp3. */
export const titleKey = (value) =>
  String(value || "")
    .split("/")
    .pop()
    .replace(/\.mp3$/i, "")
    .replace(/^[^•]*•\s*/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    // Filenames say Jummuah; Captivate titles may say Jumuah after a clean parse.
    .replace(/\bjummuah\b/g, "jumuah")
    .replace(/\bjummah\b/g, "jumuah")
    .trim();

const feedItems = (xml) =>
  (xml.match(/<item\b[\s\S]*?<\/item>/gi) || []).map((block) => {
    const title = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1] || "";
    const pubDate = block.match(/<pubDate>([^<]+)<\/pubDate>/i)?.[1] || "";
    return { title, date: lectureDateFromText(title) || lectureDateFromText(pubDate) };
  });

export const catalogueKeysFromFeed = (xml, category) => {
  const keys = new Set();
  for (const { date } of feedItems(xml)) if (date) keys.add(`${date}|${category}`);
  return keys;
};

export const catalogueTitlesFromFeed = (xml) => {
  const titles = new Set();
  for (const { title } of feedItems(xml)) {
    const key = titleKey(title);
    if (key) titles.add(key);
  }
  return titles;
};

export const loadPublishedCatalogue = async () => loadFeedCatalogue(FEEDS, "");

/** Khatani catalogue from the Captivate API (these shows do not expose a public RSS feed). */
export const loadKhataniCatalogue = async () => {
  const keys = new Set();
  const titles = new Set();
  const failed = new Set();
  const map = readShowIdMap();
  let token;
  try {
    token = await authenticateCaptivate();
  } catch (error) {
    for (const [category] of KHATANI_SHOWS) failed.add(category);
    logError(`[Auto-Scan] Captivate Khatani auth failed: ${error.message}`);
    return { keys, titles, failed };
  }

  await Promise.all(
    KHATANI_SHOWS.map(async ([category, slug]) => {
      try {
        const showId = resolveMappedShowId(map, slug);
        if (!showId) throw new Error(`show id missing for ${slug}`);
        const response = await fetch(`https://api.captivate.fm/shows/${showId}/episodes`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(25_000),
        });
        if (!response.ok) throw new Error(`status ${response.status}`);
        const data = await response.json();
        const episodes = data?.episodes ?? data?.data?.episodes ?? [];
        for (const episode of Array.isArray(episodes) ? episodes : []) {
          const title = String(episode?.title || episode?.itunes_title || "").trim();
          const key = titleKey(title);
          if (key) titles.add(key);
          const date =
            lectureDateFromText(title) ||
            lectureDateFromText(episode?.date) ||
            lectureDateFromText(episode?.published_at);
          if (date) keys.add(`${date}|${category}`);
        }
      } catch (error) {
        failed.add(category);
        logError(`[Auto-Scan] Captivate Khatani ${category} check failed: ${error.message}`);
      }
    }),
  );

  return { keys, titles, failed };
};

/**
 * published: the same episode title, or the same lecture day and programme, is on Captivate.
 * unchecked: that programme's feed did not load.
 * unknown: programme or lecture day could not be read, so absence cannot be proven.
 * absent: the programme feed loaded and has nothing for that day.
 */
export const publishedCatalogueStatus = (catalogue, item, metadata) => {
  const titles = catalogue?.titles;
  if (titles?.size) {
    const candidates = [item?.title, item?.audioUrl, metadata?.title].map(titleKey).filter(Boolean);
    if (candidates.some((key) => titles.has(key))) return "published";
  }

  const category = catalogueCategory(metadata?.category, item?.section || metadata?.category);
  const date =
    lectureDateFromText(item?.recordedAt) ||
    lectureDateFromText(item?.title) ||
    lectureDateFromText(item?.audioUrl);

  if (!category || !date) return "unknown";
  if (catalogue?.failed?.has(category)) return "unchecked";
  return catalogue?.keys?.has(`${date}|${category}`) ? "published" : "absent";
};

/**
 * Khatani shows use their own programme names (e.g. Fajr Advices for Morning).
 * Title match still works when the feed keeps the full Hilal-style title.
 */
export const khataniCatalogueStatus = (catalogue, item, khataniMetadata) => {
  const titles = catalogue?.titles;
  if (titles?.size) {
    const candidates = [item?.title, item?.audioUrl, khataniMetadata?.title].map(titleKey).filter(Boolean);
    if (candidates.some((key) => titles.has(key))) return "published";
    // Khatani Morning often drops the speaker: "19 November 2026 - Morning Discourses"
    const shortTitle = String(khataniMetadata?.title || "")
      .replace(/\s*[-–]\s*(Mufti|Moulana|ML|Sheikh|Hazrat|Hajee)\b.+$/i, "")
      .trim();
    if (shortTitle && titles.has(titleKey(shortTitle))) return "published";
  }

  const category = String(khataniMetadata?.category || "")
    .trim()
    .toLowerCase();
  const date =
    lectureDateFromText(item?.recordedAt) ||
    lectureDateFromText(item?.title) ||
    lectureDateFromText(khataniMetadata?.title) ||
    lectureDateFromText(item?.audioUrl);

  if (!category || !date) return "unknown";
  if (catalogue?.failed?.has(category)) return "unchecked";
  return catalogue?.keys?.has(`${date}|${category}`) ? "published" : "absent";
};

const NOT_A_SURNAME = new Set([
  "moulana", "maulana", "molana", "ml", "mufti", "hafez", "hafiz", "qari", "hajee", "haji",
  "sheikh", "shaykh", "dr", "mr", "bhai", "saheb", "sahib",
  "jhb", "cpt", "india", "newcastle", "welkom", "kelvin", "azaadville", "durban",
]);

/** "Moulana Muhammad Saley JHB" -> "saley". */
export const speakerSurname = (speaker) =>
  String(speaker || "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word.length >= 3 && !NOT_A_SURNAME.has(word))
    .at(-1) || "";

const feedEpisodes = (xml) =>
  (xml.match(/<item\b[\s\S]*?<\/item>/gi) || []).map((block) => {
    const pick = (tag) =>
      block.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${tag}>`, "i"))?.[1] || "";
    const title = pick("title");
    const description = pick("description").replace(/<[^>]+>/g, " ");
    return {
      title,
      words: new Set(`${title} ${description}`.toLowerCase().split(/[^a-z]+/)),
      date: lectureDateFromText(title) || lectureDateFromText(description) || lectureDateFromText(pick("pubDate")),
    };
  });

/**
 * The episode a manual publish would duplicate: the same title, or the same lecture day
 * with the same speaker. Day alone is not enough here, because some days have two
 * Special programmes by different speakers.
 */
export const findDuplicateEpisode = (xml, { title, speaker, date }) => {
  const wanted = titleKey(title);
  const surname = speakerSurname(speaker);
  for (const episode of feedEpisodes(xml)) {
    if (wanted && titleKey(episode.title) === wanted) return episode.title;
    if (date && surname && episode.date === date && episode.words.has(surname)) return episode.title;
  }
  return null;
};

/** Checks the programme's Captivate feed. A feed that does not load blocks nothing. */
export const findPublishedEpisode = async ({ title, speaker, category, album, audioUrl }) => {
  const programme = catalogueCategory(category, album);
  const date = lectureDateFromText(title) || lectureDateFromText(audioUrl);
  const feeds = programme ? FEEDS.filter(([name]) => name === programme) : FEEDS;

  for (const [name, url] of feeds) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
      if (!response.ok) throw new Error(`status ${response.status}`);
      const match = findDuplicateEpisode(await response.text(), { title, speaker, date: programme ? date : "" });
      if (match) return match;
    } catch (error) {
      logError(`[Publish] Captivate ${name} feed check failed: ${error.message}`);
    }
  }
  return null;
};
