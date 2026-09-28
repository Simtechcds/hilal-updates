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
];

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
  if (/fajr|morning/.test(raw)) return "morning";
  return "";
};

export const catalogueKeysFromFeed = (xml, category) => {
  const keys = new Set();
  for (const date of datesInFeed(xml)) keys.add(`${date}|${category}`);
  return keys;
};

const datesInFeed = (xml) => {
  const dates = [];
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    const title = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1] || "";
    const pubDate = block.match(/<pubDate>([^<]+)<\/pubDate>/i)?.[1] || "";
    const date = lectureDateFromText(title) || lectureDateFromText(pubDate);
    if (date) dates.push(date);
  }
  return dates;
};

export const loadPublishedCatalogue = async () => {
  const keys = new Set();
  const failed = new Set();

  await Promise.all(
    FEEDS.map(async ([category, url]) => {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
        if (!response.ok) throw new Error(`status ${response.status}`);
        for (const date of datesInFeed(await response.text())) {
          keys.add(`${date}|${category}`);
        }
      } catch (error) {
        failed.add(category);
        logError(`[Auto-Scan] Captivate ${category} feed check failed: ${error.message}`);
      }
    }),
  );

  return { keys, failed };
};

export const publishedCatalogueStatus = (catalogue, item, metadata) => {
  const category = catalogueCategory(metadata?.category, item?.section || metadata?.category);
  const date =
    lectureDateFromText(item?.recordedAt) ||
    lectureDateFromText(item?.title) ||
    lectureDateFromText(item?.audioUrl);

  if (!category || !date) return "unknown";
  if (catalogue?.failed?.has(category)) return "unchecked";
  return catalogue?.keys?.has(`${date}|${category}`) ? "published" : "absent";
};
