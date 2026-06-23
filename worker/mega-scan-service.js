import { File } from "megajs";

const AUDIO_FILE_PATTERN = /\.(mp3|m4a|aac|wav|ogg)$/i;

const MONTH_INDEX = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const parseRecordedDateFromTitle = (title) => {
  if (!title) {
    return undefined;
  }

  const spacedMatch = title.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})\b/);

  if (spacedMatch) {
    const [, dayValue, monthValue, yearValue] = spacedMatch;
    const monthIndex = MONTH_INDEX[monthValue.toLowerCase()];

    if (monthIndex !== undefined) {
      return `${yearValue}-${String(monthIndex + 1).padStart(2, "0")}-${String(Number(dayValue)).padStart(2, "0")}`;
    }
  }

  const dashedMatch = title.match(/\b(\d{1,2})-([A-Za-z]{3})-(\d{2,4})\b/);

  if (dashedMatch) {
    const [, dayValue, monthValue, yearValue] = dashedMatch;
    const monthIndex = MONTH_INDEX[monthValue.toLowerCase()];

    if (monthIndex !== undefined) {
      const normalizedYear = yearValue.length === 2 ? `20${yearValue}` : yearValue;

      return `${normalizedYear}-${String(monthIndex + 1).padStart(2, "0")}-${String(Number(dayValue)).padStart(2, "0")}`;
    }
  }

  return undefined;
};

const parseRecordedDateFromFolderNames = (folderNames) => {
  for (let index = folderNames.length - 1; index >= 0; index -= 1) {
    const parsedDate = parseRecordedDateFromTitle(folderNames[index]);

    if (parsedDate) {
      return parsedDate;
    }
  }

  return undefined;
};

const resolveRecordedDate = ({ title, folderNames, fileTimestamp }) =>
  parseRecordedDateFromTitle(title) ??
  parseRecordedDateFromFolderNames(folderNames) ??
  formatDateFromTimestamp(fileTimestamp);

const getRecordedSortTimestamp = ({ title, folderNames, fileTimestamp }) => {
  const parsedDate = parseRecordedDateFromTitle(title) ?? parseRecordedDateFromFolderNames(folderNames);

  if (parsedDate) {
    const parsedTimestamp = Date.parse(`${parsedDate}T00:00:00Z`);

    if (!Number.isNaN(parsedTimestamp)) {
      return parsedTimestamp;
    }
  }

  return fileTimestamp ? fileTimestamp * 1000 : 0;
};

const formatBytes = (value) => {
  if (!Number.isFinite(value) || value <= 0) {
    return undefined;
  }

  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = value;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  const precision = size >= 10 || unitIndex === 0 ? 0 : 1;
  return `${size.toFixed(precision)} ${units[unitIndex]}`;
};

const formatDateFromTimestamp = (timestampSeconds) => {
  if (!timestampSeconds) {
    return undefined;
  }

  const value = new Date(timestampSeconds * 1000);
  if (Number.isNaN(value.getTime())) {
    return undefined;
  }

  return value.toISOString().slice(0, 10);
};

const patchMegaFolderRoot = (folder) => {
  const originalRequest = folder.api.request.bind(folder.api);

  folder.api.request = (req, cb) =>
    originalRequest(req, (error, response) => {
      if (response && Array.isArray(response.f)) {
        const handles = new Set(response.f.map((node) => node.h));
        const rootNode = response.f.find((node) => node.t === 1 && node.p && !handles.has(node.p));

        if (rootNode?.k && rootNode.k.split(":")[0] !== rootNode.h) {
          rootNode.k = `${rootNode.h}:${rootNode.k}`;
        }
      }

      cb(error, response);
    });
};

const collectAudioFiles = (node, folderNames = []) => {
  if (!node) {
    return [];
  }

  if (!node.children) {
    const hasKnownAudioName = AUDIO_FILE_PATTERN.test(node.name ?? "");
    const hasUndecryptedName = !node.name;
    return hasKnownAudioName || hasUndecryptedName ? [{ file: node, folderNames }] : [];
  }

  const nextFolderNames = node.name ? [...folderNames, node.name] : folderNames;
  return node.children.flatMap((child) => collectAudioFiles(child, nextFolderNames));
};

const inferMegaSection = ({ folderNames, title }) => {
  const value = [...folderNames, title].join(" ").toLowerCase();

  if (value.includes("morning")) return "Morning";
  if (/jumu|jumuah|jummuah/.test(value)) return "Jumuah";
  if (/shubg/.test(value)) return "Shubguzari";
  if (value.includes("special")) return "Special";
  if (value.includes("jalsa") || value.includes("hifz")) return "Jalsa";
  if (value.includes("ramadaan") || value.includes("ramadan")) return "Ramadaan";

  return folderNames.at(-1) || "Other";
};

export const scanMegaSharedFolder = async ({ shareUrl, limit = 20 }) => {
  const folder = File.fromURL(shareUrl);
  patchMegaFolderRoot(folder);

  const loadedFolder = await folder.loadAttributes();
  const files = collectAudioFiles(loadedFolder).sort(
    (left, right) =>
      getRecordedSortTimestamp({
        title: right.file.name,
        folderNames: right.folderNames,
        fileTimestamp: right.file.timestamp,
      }) -
      getRecordedSortTimestamp({
        title: left.file.name,
        folderNames: left.folderNames,
        fileTimestamp: left.file.timestamp,
      }),
  );

  const seenTitles = new Set();
  const items = [];

  for (const entry of files) {
    if (items.length >= limit) {
      break;
    }

    const file = entry.file;
    const fallbackDate = formatDateFromTimestamp(file.timestamp);
    const title = file.name ?? (fallbackDate ? `Undecrypted MEGA audio (${fallbackDate})` : "Undecrypted MEGA audio");
    const dedupeKey = file.name
      ? title.trim().toLowerCase()
      : `${file.downloadId ?? "unknown"}-${file.timestamp ?? 0}`;
    const section = inferMegaSection({ folderNames: entry.folderNames, title });

    if (seenTitles.has(dedupeKey)) {
      continue;
    }

    seenTitles.add(dedupeKey);

    let audioUrl;
    try {
      audioUrl = await file.link({});
    } catch {
      audioUrl = undefined;
    }

    const recordedDate = resolveRecordedDate({
      title,
      folderNames: entry.folderNames,
      fileTimestamp: file.timestamp,
    });

    items.push({
      id: audioUrl ?? `${file.downloadId}-${dedupeKey}`,
      title,
      recordedAt: recordedDate ? `${recordedDate}T00:00:00.000Z` : undefined,
      size: formatBytes(file.size),
      audioUrl,
      section,
    });
  }

  return {
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl: shareUrl,
    scannedAt: new Date().toISOString(),
    transport: "live",
    status: items.length > 0 ? "success" : "empty",
    message:
      items.length > 0
        ? `Loaded ${items.length} unique audio file${items.length === 1 ? "" : "s"} from the MEGA shared folder.`
        : "The MEGA shared folder responded, but no audio files were detected.",
    items,
  };
};
