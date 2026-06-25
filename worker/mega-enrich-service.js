import { getAuthenticatedStorage } from "./mega-auth.js";

const AUDIO_FILE_PATTERN = /\.(mp3|m4a|aac|wav|ogg)$/i;
const UNDISCLOSED_TITLE_PATTERN = /^undecrypted mega audio/i;

const MONTH_INDEX = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

const parseRecordedDateFromTitle = (title) => {
  if (!title) return undefined;

  const spacedMatch = title.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})\b/);
  if (spacedMatch) {
    const [, day, month, year] = spacedMatch;
    const idx = MONTH_INDEX[month.toLowerCase()];
    if (idx !== undefined) {
      return `${year}-${String(idx + 1).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")}`;
    }
  }

  const dashedMatch = title.match(/\b(\d{1,2})-([A-Za-z]{3})-(\d{2,4})\b/);
  if (dashedMatch) {
    const [, day, month, year] = dashedMatch;
    const idx = MONTH_INDEX[month.toLowerCase()];
    if (idx !== undefined) {
      const yr = year.length === 2 ? `20${year}` : year;
      return `${yr}-${String(idx + 1).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")}`;
    }
  }

  return undefined;
};

const formatDateFromTimestamp = (ts) => {
  if (!ts) return undefined;
  const d = new Date(ts * 1000);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
};

const resolveRecordedDate = ({ title, folderNames, fileTimestamp }) => {
  for (let i = folderNames.length - 1; i >= 0; i--) {
    const fromFolder = parseRecordedDateFromTitle(folderNames[i]);
    if (fromFolder) return fromFolder;
  }

  return parseRecordedDateFromTitle(title) ?? formatDateFromTimestamp(fileTimestamp);
};

const formatBytes = (value) => {
  if (!Number.isFinite(value) || value <= 0) return undefined;
  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = value;
  let ui = 0;
  while (size >= 1024 && ui < units.length - 1) {
    size /= 1024;
    ui++;
  }
  return `${size.toFixed(size >= 10 || ui === 0 ? 0 : 1)} ${units[ui]}`;
};

const ensureChildren = async (node) => {
  if (node?.children?.length > 0) return node;
  try {
    await node?.loadAttributes();
  } catch {
    /* ignore */
  }
  return node;
};

const findYearFolder = async (storage, year) => {
  const root = storage.root;
  await ensureChildren(root);

  const uploadsFolder = root.children?.find(
    (child) => child.name && /megasync.{0,4}uploads?/i.test(child.name),
  );
  if (!uploadsFolder) return null;

  await ensureChildren(uploadsFolder);

  const yearFolder = uploadsFolder.children?.find((child) => child.name === String(year));
  if (!yearFolder) return null;

  await ensureChildren(yearFolder);
  return yearFolder;
};

const findProgrammeFolder = async (storage, section, year) => {
  const yearFolder = await findYearFolder(storage, year);
  if (!yearFolder) return null;

  const normalizedSection = String(section ?? "").trim().toLowerCase();
  const programmeFolder = (yearFolder.children ?? []).find((child) => {
    const name = String(child.name ?? "").toLowerCase();
    return name === normalizedSection || name.includes(normalizedSection);
  });

  if (!programmeFolder) return null;

  await ensureChildren(programmeFolder);
  return programmeFolder;
};

const collectAudioEntries = (node, folderNames = []) => {
  if (!node) return [];

  if (!node.children) {
    const hasAudio = AUDIO_FILE_PATTERN.test(node.name ?? "");
    const undisclosed = !node.name;
    return hasAudio || undisclosed ? [{ file: node, folderNames }] : [];
  }

  const nextNames = node.name ? [...folderNames, node.name] : folderNames;
  return node.children.flatMap((child) => collectAudioEntries(child, nextNames));
};

const fileMatchesId = (file, fileId) => {
  if (!fileId) return false;
  const downloadId = file.downloadId ?? [];
  return downloadId.includes(fileId) || downloadId[0] === fileId;
};

const isUndisclosedItem = (item) =>
  Boolean(item?.needsRepair || UNDISCLOSED_TITLE_PATTERN.test(String(item?.title ?? "")));

const resolveItemYear = (item) => {
  if (item.recordedAt) {
    const year = new Date(item.recordedAt).getFullYear();
    if (!Number.isNaN(year)) return year;
  }
  if (item.megaTimestamp) {
    return new Date(item.megaTimestamp * 1000).getFullYear();
  }
  return new Date().getFullYear();
};

const locateAccountEntryForItem = (candidates, item) => {
  if (item.megaFileId) {
    const byId = candidates.find((entry) => fileMatchesId(entry.file, item.megaFileId));
    if (byId?.file?.name) return byId;
  }

  if (item.megaTimestamp == null) {
    return null;
  }

  const targetTs = Number(item.megaTimestamp);
  const namedMatches = candidates.filter(
    (entry) => entry.file.name && Number(entry.file.timestamp) === targetTs,
  );
  if (namedMatches.length === 1) {
    return namedMatches[0];
  }

  return null;
};

const buildEnrichedItem = async (item, entry) => {
  const file = entry.file;
  const title = file.name;
  if (!title) return item;

  const recordedDate = resolveRecordedDate({
    title,
    folderNames: entry.folderNames,
    fileTimestamp: file.timestamp,
  });

  let audioUrl = item.audioUrl;
  try {
    audioUrl = await file.link({});
  } catch {
    /* keep existing url */
  }

  const megaFileId = Array.isArray(file.downloadId) ? file.downloadId[0] : item.megaFileId;

  return {
    ...item,
    id: audioUrl ?? item.id,
    title,
    audioUrl,
    recordedAt: recordedDate ? `${recordedDate}T00:00:00.000Z` : item.recordedAt,
    size: formatBytes(file.size) ?? item.size,
    needsRepair: false,
    megaFileId,
    megaTimestamp: file.timestamp ?? item.megaTimestamp,
  };
};

/**
 * After a fast shared-link scan, resolve undisclosed items via one MEGA login.
 * Looks up real filenames in the authenticated account tree (section + timestamp/id).
 * Non-fatal: returns original items when login is unavailable or lookup fails.
 */
export const enrichMegaScanItems = async (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    return { items: [], enrichedCount: 0 };
  }

  const undisclosed = items.filter(isUndisclosedItem);
  if (undisclosed.length === 0) {
    return { items, enrichedCount: 0 };
  }

  const storage = await getAuthenticatedStorage().catch(() => null);
  if (!storage) {
    console.warn("[MEGA Enrich] Skipped — MEGA login not configured.");
    return { items, enrichedCount: 0 };
  }

  const folderCache = new Map();
  const getCandidates = async (section, year) => {
    const key = `${section}:${year}`;
    if (folderCache.has(key)) {
      return folderCache.get(key);
    }

    const folder = await findProgrammeFolder(storage, section, year);
    const candidates = folder ? collectAudioEntries(folder) : [];
    folderCache.set(key, candidates);
    return candidates;
  };

  const enrichedById = new Map();
  let enrichedCount = 0;

  for (const item of undisclosed) {
    if (!item.section) continue;

    try {
      const candidates = await getCandidates(item.section, resolveItemYear(item));
      const match = locateAccountEntryForItem(candidates, item);
      if (!match?.file?.name) continue;

      const enriched = await buildEnrichedItem(item, match);
      enrichedById.set(item.id, enriched);
      enrichedCount++;
    } catch (error) {
      console.warn(
        "[MEGA Enrich] Item lookup failed:",
        error instanceof Error ? error.message : error,
      );
    }
  }

  if (enrichedCount === 0) {
    return { items, enrichedCount: 0 };
  }

  console.log(`[MEGA Enrich] Resolved ${enrichedCount} undisclosed item(s) from account folders.`);

  return {
    items: items.map((item) => enrichedById.get(item.id) ?? item),
    enrichedCount,
  };
};
