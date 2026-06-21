const URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQR9ZV9N6lvadIblIT0i0-PE_p5NxEzggBmzmkEEpgjnHkh-9NfX2obhZ9hUMlATxybubAqzIPtoiTk/pub?gid=1613549424&single=true&output=csv";

function parseCsvLine(line) {
  return (line.match(/("(?:[^"]|"")*"|[^,]+)/g) ?? [])
    .map((value) => value.trim().replace(/^"|"$/g, "").replace(/""/g, '"'));
}

const MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 11, december: 11,
};

function parseSuffixYear(date) {
  const match = date?.match(/\b(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](\d{2,4})\b/);
  if (!match) return null;
  const yearPart = match[3];
  return yearPart.length === 4 ? yearPart : yearPart.length === 2 ? `20${yearPart}` : yearPart;
}

function correctedIso(date, yearCol) {
  const match = date?.match(/\b(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](\d{2,4})\b/);
  if (!match) return null;
  const month = MONTHS[match[2].toLowerCase()];
  if (!month) return null;
  const year =
    match[3].length === 4
      ? match[3]
      : yearCol?.trim().match(/^(\d{4})$/)?.[1] ?? `20${match[3]}`;
  return `${year}-${String(month).padStart(2, "0")}-${String(Number(match[1])).padStart(2, "0")}`;
}

const text = await fetch(URL).then((r) => r.text());
const lines = text.trim().split(/\r?\n/).filter(Boolean);
const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
const dateIdx = headers.indexOf("date");
const yearIdx = headers.indexOf("year");
const catIdx = headers.indexOf("category");
const topicIdx = headers.indexOf("topic");

const mismatches = [];

for (const line of lines.slice(1)) {
  const cells = parseCsvLine(line);
  const date = cells[dateIdx];
  const year = cells[yearIdx];
  const suffixYear = parseSuffixYear(date);

  if (year && suffixYear && year !== suffixYear) {
    mismatches.push({
      yearCol: year,
      date,
      suffixParsedAs: suffixYear,
      corrected: correctedIso(date, year),
      category: cells[catIdx],
      topic: cells[topicIdx],
    });
  }
}

console.log(`Ambiguous dates (YEAR column ≠ suffix-parsed year): ${mismatches.length}\n`);
console.log("#\tYEAR\tDATE\tSuffix→\tCorrected\tCategory\tTopic");
console.log("-".repeat(120));

mismatches.forEach((row, index) => {
  const topic = row.topic.replace(/\s+/g, " ").slice(0, 70);
  console.log(
    `${index + 1}\t${row.yearCol}\t${row.date}\t${row.suffixParsedAs}\t${row.corrected}\t${row.category}\t${topic}`,
  );
});
