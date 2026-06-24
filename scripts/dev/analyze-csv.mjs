import { readFileSync } from "node:fs";

const NEW_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQR9ZV9N6lvadIblIT0i0-PE_p5NxEzggBmzmkEEpgjnHkh-9NfX2obhZ9hUMlATxybubAqzIPtoiTk/pub?gid=1613549424&single=true&output=csv";
const OLD_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQR9ZV9N6lvadIblIT0i0-PE_p5NxEzggBmzmkEEpgjnHkh-9NfX2obhZ9hUMlATxybubAqzIPtoiTk/pub?gid=704889911&single=true&output=csv";

function parseCsvLine(line) {
  return (line.match(/("(?:[^"]|"")*"|[^,]+)/g) ?? [])
    .map((value) => value.trim().replace(/^"|"$/g, "").replace(/""/g, '"'));
}

function normalizeDate(value) {
  if (!value) return undefined;
  const iso = value.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const short = value.match(/\b(\d{1,2})-([A-Za-z]{3})-(\d{2,4})\b/);
  if (short) {
    const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    const month = months[short[2].toLowerCase()];
    if (month) {
      const year = short[3].length === 2 ? `20${short[3]}` : short[3];
      return `${year}-${String(month).padStart(2, "0")}-${String(Number(short[1])).padStart(2, "0")}`;
    }
  }
  const long = value.match(/\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b/);
  if (long) {
    const months = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
    const month = months[long[2].toLowerCase()];
    if (month) return `${long[3]}-${String(month).padStart(2, "0")}-${String(Number(long[1])).padStart(2, "0")}`;
  }
  return undefined;
}

async function analyze(label, url) {
  const text = await fetch(url).then((r) => r.text());
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = headers.indexOf("date");
  const catIdx = headers.indexOf("category");
  const yearIdx = headers.indexOf("year");
  const cats = new Map();
  const years = new Map();
  let latest = "";
  let missingDate = 0;
  let missingAudio = 0;

  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line);
    const category = cells[catIdx] ?? "Unknown";
    const year = cells[yearIdx] ?? "?";
    const date = cells[dateIdx];
    const audio = cells[headers.indexOf("audio link")] ?? "";
    cats.set(category, (cats.get(category) ?? 0) + 1);
    years.set(year, (years.get(year) ?? 0) + 1);
    const normalized = normalizeDate(date);
    if (!normalized) missingDate += 1;
    else if (!latest || normalized > latest) latest = normalized;
    if (!audio.startsWith("http")) missingAudio += 1;
  }

  console.log(`\n=== ${label} ===`);
  console.log("Rows:", lines.length - 1);
  console.log("Headers:", headers.join(" | "));
  console.log("Categories:", Object.fromEntries([...cats.entries()].sort((a, b) => b[1] - a[1])));
  console.log("Years:", Object.fromEntries([...years.entries()].sort((a, b) => Number(b[0]) - Number(a[0])).slice(0, 5)));
  console.log("Latest date:", latest || "none");
  console.log("Missing/invalid dates:", missingDate);
  console.log("Missing audio links:", missingAudio);
}

async function deepAnalyze(url) {
  const text = await fetch(url).then((r) => r.text());
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = headers.indexOf("date");
  const yearIdx = headers.indexOf("year");
  const catIdx = headers.indexOf("category");
  const topicIdx = headers.indexOf("topic");
  const audioIdx = headers.indexOf("audio link");

  const badFuture = [];
  const yearMismatch = [];
  let latest2026 = "";
  const june2026ByCat = new Map();

  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line);
    const date = cells[dateIdx];
    const year = cells[yearIdx];
    const category = cells[catIdx];
    const normalized = normalizeDate(date);
    const yearNum = normalized?.slice(0, 4);

    if (normalized && Number(yearNum) > 2030) {
      badFuture.push({ date, year, category, topic: cells[topicIdx]?.slice(0, 70), normalized });
    }
    if (year && yearNum && year !== yearNum) {
      yearMismatch.push({ date, yearCol: year, parsedYear: yearNum, category });
    }
    if (year === "2026" && normalized) {
      if (!latest2026 || normalized > latest2026) latest2026 = normalized;
      if (normalized >= "2026-06-01" && normalized <= "2026-06-30") {
        june2026ByCat.set(category, (june2026ByCat.get(category) ?? 0) + 1);
      }
    }
  }

  console.log("\n=== DEEP ANALYSIS gid=1613549424 ===");
  console.log("Latest 2026 (YEAR col=2026):", latest2026);
  console.log("Bad future dates (>2030):", badFuture.length);
  if (badFuture.length) console.log("Samples:", badFuture.slice(0, 8));
  console.log("YEAR column vs parsed date mismatch:", yearMismatch.length);
  if (yearMismatch.length) console.log("Samples:", yearMismatch.slice(0, 8));
  console.log("June 2026 by category:", Object.fromEntries([...june2026ByCat.entries()].sort((a, b) => b[1] - a[1])));

  // duplicate captivate episode IDs
  const episodeIds = new Map();
  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line);
    const audio = cells[audioIdx] ?? "";
    const match = audio.match(/episode\/([a-f0-9-]+)/i);
    if (match) {
      const id = match[1];
      episodeIds.set(id, (episodeIds.get(id) ?? 0) + 1);
    }
  }
  const dupes = [...episodeIds.entries()].filter(([, n]) => n > 1);
  console.log("Duplicate Captivate episode IDs:", dupes.length);
  if (dupes.length) console.log("Top dupes:", dupes.sort((a, b) => b[1] - a[1]).slice(0, 5));
}

await analyze("NEW gid=1613549424", NEW_URL);
await analyze("OLD gid=704889911 (app default)", OLD_URL);
await deepAnalyze(NEW_URL);

// Verify YEAR-aware normalization matches expected latest date
function normalizeCsvDateForMatch(value, yearHint) {
  if (!value) return undefined;
  const authoritativeYear = yearHint?.trim().match(/^(\d{4})$/)?.[1];
  const iso = value.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const months = { jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, september: 8, oct: 9, october: 10, nov: 10, november: 11, dec: 11, december: 11 };
  const short = value.match(/\b(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](\d{2,4})\b/);
  if (short) {
    const [, day, month, yearPart] = short;
    const mi = months[month.toLowerCase()];
    if (mi !== undefined) {
      const y = yearPart.length === 4 ? yearPart : authoritativeYear ?? `20${yearPart}`;
      return `${y}-${String(mi + 1).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")}`;
    }
  }
  return undefined;
}

async function verifyNormalization(url) {
  const text = await fetch(url).then((r) => r.text());
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = headers.indexOf("date");
  const yearIdx = headers.indexOf("year");
  let latest = "";
  let badFuture = 0;
  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line);
    const normalized = normalizeCsvDateForMatch(cells[dateIdx], cells[yearIdx]);
    if (normalized) {
      if (!latest || normalized > latest) latest = normalized;
      if (Number(normalized.slice(0, 4)) > 2030) badFuture += 1;
    }
  }
  console.log("\n=== NORMALIZATION VERIFY ===");
  console.log("Latest normalized date:", latest);
  console.log("Rows parsing beyond 2030:", badFuture);
}

await verifyNormalization(NEW_URL);
