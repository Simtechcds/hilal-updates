import {
  extractCaptivateEpisodeId,
  extractDateFromText,
  extractSpeakerFromText,
  findCsvColumnIndex,
  normalizeCsvDateForMatch,
  normalizeCsvHeader,
  normalizeDateForMatch,
  parseCsvLine,
  stripLeadingDate,
} from "./utils";

export const getCsvPreviewItems = (content: string) =>
  {
    const lines = content
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      return [];
    }

    const headerCells = parseCsvLine(lines[0]).map(normalizeCsvHeader);
    const categoryIndex = findCsvColumnIndex(headerCells, ["category", "programme", "program", "feed"]);
    const topicIndex = findCsvColumnIndex(headerCells, ["topic", "title", "subject"]);
    const dateIndex = findCsvColumnIndex(headerCells, ["date", "recorded", "publish_date"]);
    const yearIndex = findCsvColumnIndex(headerCells, ["year"]);
    const audioLinkIndex = findCsvColumnIndex(headerCells, ["audio_link", "audio", "media"]);
    const topicLinkIndex = findCsvColumnIndex(headerCells, ["topic_link", "url", "link"]);
    const durationIndex = findCsvColumnIndex(headerCells, ["duration", "length", "runtime"]);
    const fileSizeIndex = findCsvColumnIndex(headerCells, ["file_size", "filesize", "size", "file size"]);

    return lines.slice(1).map((line) => {
      const cells = parseCsvLine(line);
      const category = (categoryIndex >= 0 ? cells[categoryIndex] : cells[0]) || "Unknown";
      const rawTopic = topicIndex >= 0 ? cells[topicIndex] : undefined;
      const cleanedTopic = stripLeadingDate(rawTopic) || rawTopic;
      const dateFromTopic = extractDateFromText(rawTopic);
      const dateFromColumn = dateIndex >= 0 ? cells[dateIndex] : undefined;
      const year = yearIndex >= 0 ? cells[yearIndex] : undefined;
      const fallbackTitle = cells.find((cell, index) =>
        index !== categoryIndex &&
        index !== topicIndex &&
        index !== yearIndex &&
        index !== audioLinkIndex &&
        index !== topicLinkIndex &&
        index !== durationIndex &&
        index !== fileSizeIndex &&
        cell,
      )?.trim();
      const dateFromFallback = extractDateFromText(fallbackTitle);
      const rawDate = dateFromColumn || dateFromFallback || dateFromTopic;
      const date = normalizeCsvDateForMatch(rawDate, year) ?? rawDate;
      const title = cleanedTopic || fallbackTitle || line;
      const audioUrl =
        (audioLinkIndex >= 0 ? cells[audioLinkIndex] : undefined) ||
        (topicLinkIndex >= 0 ? cells[topicLinkIndex] : undefined) ||
        undefined;
      const duration = durationIndex >= 0 ? cells[durationIndex]?.trim() || undefined : undefined;
      const fileSize = fileSizeIndex >= 0 ? cells[fileSizeIndex]?.trim() || undefined : undefined;

      return {
        category,
        topic: cleanedTopic || undefined,
        year: year || undefined,
        date: date || undefined,
        speaker: extractSpeakerFromText(cleanedTopic || fallbackTitle || line),
        title,
        audioUrl,
        episodeId: extractCaptivateEpisodeId(audioUrl),
        duration,
        fileSize,
      };
    });
  };

export const getRssPreviewItems = (content: string, lookback?: number) => {
  if (typeof window === "undefined") {
    return [];
  }

  const xmlDocument = new window.DOMParser().parseFromString(content, "application/xml");
  const parserError = xmlDocument.querySelector("parsererror");

  if (parserError) {
    return [];
  }

  const items = Array.from(xmlDocument.querySelectorAll("item"))
    .map((node) => {
      const title = node.querySelector("title")?.textContent?.trim() ?? "";
      const pubDate = node.querySelector("pubDate")?.textContent?.trim() ?? undefined;
      const link = node.querySelector("link")?.textContent?.trim();
      const enclosureUrl = node.querySelector("enclosure")?.getAttribute("url")?.trim();
      const audioUrl = link || enclosureUrl || undefined;

      return {
        title,
        date: normalizeDateForMatch(title) ?? normalizeDateForMatch(pubDate) ?? extractDateFromText(title),
        speaker: extractSpeakerFromText(title),
        audioUrl,
        episodeId: extractCaptivateEpisodeId(audioUrl) ?? extractCaptivateEpisodeId(enclosureUrl),
      };
    })
    .filter(item => Boolean(item.title))
    .sort((left, right) => (right.date ?? "").localeCompare(left.date ?? ""));

  if (lookback && lookback > 0) {
    return items.slice(0, lookback);
  }

  return items;
};
