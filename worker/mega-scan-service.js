import { File } from "megajs";
import { patchMegaFolderRoot } from "./mega-shared-utils.js";
import { getAuthenticatedStorage } from "./mega-auth.js";

const AUDIO_FILE_PATTERN = /\.(mp3|m4a|aac|wav|ogg)$/i;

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

// ─── Date helpers ─────────────────────────────────────────────────────────────

const parseRecordedDateFromTitle = (title) => {
  if (!title) return undefined;

  const spacedMatch = title.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})\b/);
  if (spacedMatch) {
    const [, day, month, year] = spacedMatch;
    const idx = MONTH_INDEX[month.toLowerCase()];
    if (idx !== undefined)
      return `${year}-${String(idx + 1).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")}`;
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

  const isoMatch = title.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    return isoMatch[0];
  }

  return undefined;
};

const parseRecordedDateFromFolderNames = (folderNames) => {
  for (let i = folderNames.length - 1; i >= 0; i--) {
    const d = parseRecordedDateFromTitle(folderNames[i]);
    if (d) return d;
  }
  return undefined;
};

const formatDateFromTimestamp = (ts) => {
  if (!ts) return undefined;
  const d = new Date(ts * 1000);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
};

const resolveRecordedDate = ({ title, folderNames, fileTimestamp }) =>
  parseRecordedDateFromTitle(title) ??
  parseRecordedDateFromFolderNames(folderNames) ??
  formatDateFromTimestamp(fileTimestamp);

const getRecordedSortTimestamp = ({ title, folderNames, fileTimestamp }) => {
  const parsed = parseRecordedDateFromTitle(title) ?? parseRecordedDateFromFolderNames(folderNames);
  if (parsed) {
    const ts = Date.parse(`${parsed}T00:00:00Z`);
    if (!Number.isNaN(ts)) {
      return ts + (fileTimestamp ? (fileTimestamp % 86400) * 1000 : 0);
    }
  }
  return fileTimestamp ? fileTimestamp * 1000 : 0;
};

const formatBytes = (value) => {
  if (!Number.isFinite(value) || value <= 0) return undefined;
  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = value;
  let ui = 0;
  while (size >= 1024 && ui < units.length - 1) { size /= 1024; ui++; }
  return `${size.toFixed(size >= 10 || ui === 0 ? 0 : 1)} ${units[ui]}`;
};

// ─── File collection ──────────────────────────────────────────────────────────

const collectAudioFiles = (node, folderNames = []) => {
  if (!node) return [];
  if (!node.children) {
    const hasAudio = AUDIO_FILE_PATTERN.test(node.name ?? "");
    const undecrypted = !node.name;
    return hasAudio || undecrypted ? [{ file: node, folderNames }] : [];
  }
  const next = node.name ? [...folderNames, node.name] : folderNames;
  return node.children.flatMap((child) => collectAudioFiles(child, next));
};

const inferMegaSection = ({ folderNames, title }) => {
  const value = [...folderNames, title].join(" ").toLowerCase();
  // Programme folder first — New Sources filters by Morning / Jumuah / Shubguzari,
  // not Captivate sub-routes (After Asr, Saturday Morning, …).
  const programme = String(folderNames[0] ?? "").toLowerCase();
  if (programme.includes("morning") && !/shubg/.test(programme)) return "Morning";
  if (/jumu|jumuah|jummuah/.test(programme)) return "Jumuah";
  if (/shubg/.test(programme)) return "Shubguzari";
  if (programme.includes("special")) return "Special";
  if (programme.includes("jalsa") || programme.includes("hifz")) return "Jalsa";

  if (/after\s*as[ar]r?/.test(value)) return "After Asr";
  if (/after\s*maghrib/.test(value)) return "After Maghrib";
  if (/haya+tus/.test(value)) return "Hayatus Sahaba";
  if (/saturday/.test(value) && /shubg|morning/.test(value)) return "Saturday Morning";
  if (value.includes("morning") && !/shubg/.test(value)) return "Morning";
  if (/jumu|jumuah|jummuah/.test(value)) return "Jumuah";
  if (/shubg/.test(value)) return "Shubguzari";
  if (value.includes("special")) return "Special";
  if (value.includes("jalsa") || value.includes("hifz")) return "Jalsa";
  if (value.includes("ramadaan") || value.includes("ramadan")) return "Ramadaan";
  return folderNames.at(-1) || "Other";
};

// ─── Account tree navigation ──────────────────────────────────────────────────

/**
 * Ensure a node's children are loaded. megajs only loads children on demand
 * for account folders when `loadAttributes()` is called.
 */
const ensureChildren = async (node) => {
  if (node?.children?.length > 0) return node;
  try { await node?.loadAttributes(); } catch { /* ignore */ }
  return node;
};

/** MEGA account folders lazy-load children. Recurse so dated subfolders are included. */
const loadFolderTree = async (node) => {
  await ensureChildren(node);
  const nestedFolders = (node?.children ?? []).filter(
    (child) => child && (child.directory || child.t === 1),
  );
  await Promise.all(nestedFolders.map(loadFolderTree));
  return node;
};

/**
 * Navigate: storage.root → "MEGAsync Uploads" → "[year]" folder.
 * Returns the year folder (with its children loaded) or null if not found.
 */
const findYearFolder = async (storage, year) => {
  const root = storage.root;
  await ensureChildren(root);

  const uploadsFolder = root.children?.find((c) =>
    c.name && /megasync.{0,4}uploads?/i.test(c.name),
  );
  if (!uploadsFolder) {
    console.warn("[MEGA] Could not find 'MEGAsync Uploads' folder in account root.");
    return null;
  }

  await ensureChildren(uploadsFolder);

  const yearFolder = uploadsFolder.children?.find((c) => c.name === String(year));
  if (!yearFolder) {
    console.warn(`[MEGA] Year folder "${year}" not found inside ${uploadsFolder.name}.`);
    return null;
  }

  await ensureChildren(yearFolder);
  return yearFolder;
};

// ─── Item builder ─────────────────────────────────────────────────────────────

// Shared-folder files carry [folderId, fileId]; account files carry nodeId.
const megaFileIdOf = (file) =>
  Array.isArray(file.downloadId)
    ? file.downloadId.at(-1)
    : typeof file.downloadId === "string"
      ? file.downloadId
      : file.nodeId;

const buildItems = async (files, limit, { shareUrl, linkFor = (file) => file.link({}) } = {}) => {
  const sorted = files.sort(
    (l, r) =>
      getRecordedSortTimestamp({ title: r.file.name, folderNames: r.folderNames, fileTimestamp: r.file.timestamp }) -
      getRecordedSortTimestamp({ title: l.file.name, folderNames: l.folderNames, fileTimestamp: l.file.timestamp }),
  );

  const seenTitles = new Set();
  const items = [];

  for (const entry of sorted) {
    if (items.length >= limit) break;

    const file = entry.file;
    const fallbackDate = formatDateFromTimestamp(file.timestamp);
    const title = file.name ?? (fallbackDate ? `Undecrypted MEGA audio (${fallbackDate})` : "Undecrypted MEGA audio");
    const dedupeKey = file.name
      ? title.trim().toLowerCase()
      : `${file.downloadId ?? "unknown"}-${file.timestamp ?? 0}`;
    const section = inferMegaSection({ folderNames: entry.folderNames, title });

    if (seenTitles.has(dedupeKey)) continue;
    seenTitles.add(dedupeKey);

    let audioUrl;
    try { audioUrl = await linkFor(file); } catch { audioUrl = undefined; }

    const recordedDate = resolveRecordedDate({
      title,
      folderNames: entry.folderNames,
      fileTimestamp: file.timestamp,
    });

    const needsRepair = !file.name;
    const megaFileId = megaFileIdOf(file);
    const stableId = megaFileId ? `mega_${megaFileId}` : `mega_${dedupeKey}`;

    items.push({
      id: stableId,
      title,
      recordedAt: recordedDate ? `${recordedDate}T00:00:00.000Z` : undefined,
      size: formatBytes(file.size),
      audioUrl,
      section,
      needsRepair,
      megaShareUrl: shareUrl,
      megaFileId,
      megaTimestamp: file.timestamp ?? undefined,
    });
  }

  return items;
};

// ─── Folder loading (anonymous / share-link fallback) ─────────────────────────

const parseFolderIdFromShareUrl = (shareUrl) => {
  const match = shareUrl.match(/mega\.nz\/folder\/([^#/?]+)/i);
  return match?.[1] ?? null;
};

const loadFolderAnonymous = async (shareUrl) => {
  const folder = File.fromURL(shareUrl);
  patchMegaFolderRoot(folder);
  await folder.loadAttributes();
  return folder;
};

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Scan ALL programme folders under MEGAsync Uploads/[year] using an
 * authenticated Storage session.  Returns all audio items with sections
 * inferred from folder names, or null if the year folder cannot be found.
 */
export const scanMegaAccountFolders = async ({ year = new Date().getFullYear(), limit = 100 } = {}) => {
  const storage = await getAuthenticatedStorage().catch(() => null);
  if (!storage) return null;

  const yearFolder = await findYearFolder(storage, year);
  if (!yearFolder) return null;

  // Load all programme subfolder children
  const programmeFolders = (yearFolder.children ?? []).filter(
    (c) => c && (c.directory || c.t === 1),
  );

  console.log(`[MEGA] Authenticated scan: found ${programmeFolders.length} folder(s) in ${year}.`);

  await Promise.all(programmeFolders.map(loadFolderTree));

  const programmeNamePattern = /morning|jumu|shubg|special|jalsa|hifz/i;
  const namedProgrammeFolders = programmeFolders.filter((folder) =>
    programmeNamePattern.test(folder.name ?? ""),
  );
  const foldersToScan =
    namedProgrammeFolders.length > 0
      ? namedProgrammeFolders
      : programmeFolders.flatMap((folder) =>
          (folder.children ?? []).filter(
            (child) =>
              child &&
              (child.directory || child.t === 1) &&
              programmeNamePattern.test(child.name ?? ""),
          ),
        );

  const scanFolders = foldersToScan.length > 0 ? foldersToScan : programmeFolders;
  console.log(`[MEGA] Scanning ${scanFolders.length} programme folder(s): ${scanFolders.map((f) => f.name).join(", ")}`);

  const perFolderLimit = Math.max(20, Number(limit) || 100);
  const folderItems = await Promise.all(
    scanFolders.map((folder) =>
      buildItems(collectAudioFiles(folder), perFolderLimit),
    ),
  );
  const items = folderItems.flat();

  return {
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl: yearFolder.name ?? String(year),
    scannedAt: new Date().toISOString(),
    transport: "live",
    status: items.length > 0 ? "success" : "empty",
    message:
      items.length > 0
        ? `Loaded ${items.length} audio file${items.length === 1 ? "" : "s"} from ${scanFolders.length} MEGA folder${scanFolders.length === 1 ? "" : "s"} (authenticated).`
        : "No audio files found in MEGA account folders.",
    items,
  };
};

/**
 * Scan a single MEGA shared folder by share URL.
 * Used as fallback when authenticated account scan is not available.
 */
export const scanMegaSharedFolder = async ({ shareUrl, limit = 20 }) => {
  let folder;

  try {
    folder = await loadFolderAnonymous(shareUrl);
  } catch (err) {
    return {
      sourceName: "Mega Drive",
      provider: "mega-drive",
      scanUrl: shareUrl,
      scannedAt: new Date().toISOString(),
      transport: "live",
      status: "error",
      message: `MEGA scan failed: ${err.message}`,
      items: [],
    };
  }

  await loadFolderTree(folder);
  const files = collectAudioFiles(folder);
  const items = await buildItems(files, limit, { shareUrl });

  return {
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl: shareUrl,
    scannedAt: new Date().toISOString(),
    transport: "live",
    status: items.length > 0 ? "success" : "empty",
    message:
      items.length > 0
        ? `Loaded ${items.length} audio file${items.length === 1 ? "" : "s"} from MEGA folder.`
        : "The MEGA folder responded but no audio files were detected.",
    items,
  };
};

/**
 * List a shared programme folder through the saved session. The share link cannot
 * decrypt files MEGAsync added later, so their names and file keys come from the
 * account. Links keep the share-link form (folder,file#key), so a download still
 * needs no login. Read-only. Returns null without a session or when the account
 * has no folder shared under this link.
 */
export const scanMegaAccountShare = async ({ shareUrl, limit = 20 }) => {
  const shareId = parseFolderIdFromShareUrl(shareUrl);
  const storage = shareId ? await getAuthenticatedStorage().catch(() => null) : null;
  if (!storage) return null;

  const folder = Object.values(storage.files ?? {}).find((node) => node?.directory && node.shareId === shareId);
  if (!folder) return null;

  const files = collectAudioFiles(folder).filter((entry) => entry.file.name && entry.file.key);
  const linkFor = (file) =>
    `https://mega.nz/file/${shareId},${file.nodeId}#${Buffer.from(file.key).toString("base64url")}`;
  const items = await buildItems(files, limit, { shareUrl, linkFor });

  return {
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl: shareUrl,
    scannedAt: new Date().toISOString(),
    transport: "live",
    status: items.length > 0 ? "success" : "empty",
    message:
      items.length > 0
        ? `Loaded ${items.length} audio file${items.length === 1 ? "" : "s"} from MEGA folder.`
        : "The MEGA folder responded but no audio files were detected.",
    items,
  };
};
