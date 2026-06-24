import { File } from "megajs";
import { getAuthenticatedStorage } from "./mega-auth.js";

/** Keep in sync with src/lib/audio-sources/config.ts MEGA_FOLDER_LINKS */
export const MEGA_FOLDER_SHARE_URLS = [
  "https://mega.nz/folder/J4NWybLS#nW5-_7b4jkEXXireUdWcKQ",
  "https://mega.nz/folder/IgMihZDL#TwkEzJiz6yd-qxPyHn2jJg",
  "https://mega.nz/folder/Y4EHCD6B#NFTyCOtH0syyY1oISL7GGA",
  "https://mega.nz/folder/I0NHgajK#JHGoiVMW63egFSQ2i9uwzA",
  "https://mega.nz/folder/dtlnGapY#Gd4EnWxoV3XTN32waoMp6w",
];

const FOLDER_CACHE_TTL_MS = 5 * 60 * 1000;
const folderCache = new Map();

export const patchMegaFolderRoot = (folder) => {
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

export const parseMegaFileUrl = (url) => {
  if (!url || typeof url !== "string") {
    return null;
  }

  const commaFormat = url.match(/mega\.nz\/file\/([^,#]+),([^#/?]+)#([^/?#]+)/i);
  if (commaFormat) {
    return {
      folderId: commaFormat[1],
      fileId: commaFormat[2],
      fileKey: commaFormat[3],
    };
  }

  return null;
};

/** Public MEGA file links from megajs file.link() — /file/ID#KEY or #!ID!KEY */
export const isMegaPublicFileUrl = (url) => {
  if (!url || typeof url !== "string") {
    return false;
  }

  if (parseMegaFileUrl(url)) {
    return true;
  }

  return /mega\.nz\/file\/[^#/?]+#/i.test(url) || /mega\.nz\/#!/i.test(url);
};

const findFolderShareUrl = (folderId) =>
  MEGA_FOLDER_SHARE_URLS.find((shareUrl) => shareUrl.includes(`/folder/${folderId}#`));

const parseFolderIdFromShareUrl = (shareUrl) => {
  const match = shareUrl.match(/mega\.nz\/folder\/([^#/?]+)/i);
  return match?.[1] ?? null;
};

const loadMegaFolder = async (shareUrl) => {
  const cached = folderCache.get(shareUrl);
  if (cached && Date.now() - cached.loadedAt < FOLDER_CACHE_TTL_MS) {
    return cached.folder;
  }

  let folder;

  try {
    const storage = await getAuthenticatedStorage();
    if (storage) {
      const folderId = parseFolderIdFromShareUrl(shareUrl);
      const node = folderId ? storage.files?.[folderId] : null;

      if (node) {
        if (!node.children) {
          try { await node.loadAttributes(); } catch { /* ignore */ }
        }
        folder = node;
      } else {
        // Iterate all dirs and match by downloadId
        const fallback = Object.values(storage.files ?? {}).find(
          (f) => f && (f.directory || f.t === 1) && f.downloadId === folderId,
        );
        if (fallback) {
          if (!fallback.children) {
            try { await fallback.loadAttributes(); } catch { /* ignore */ }
          }
          folder = fallback;
        } else {
          // External share — anonymous only; never attach storage.api
          folder = File.fromURL(shareUrl);
          patchMegaFolderRoot(folder);
          await folder.loadAttributes();
        }
      }
    } else {
      folder = File.fromURL(shareUrl);
      patchMegaFolderRoot(folder);
      await folder.loadAttributes();
    }
  } catch {
    // Fall back to anonymous share link
    folder = File.fromURL(shareUrl);
    patchMegaFolderRoot(folder);
    await folder.loadAttributes();
  }

  folderCache.set(shareUrl, { folder, loadedAt: Date.now() });
  return folder;
};

const findMegaFileNode = (node, fileId) => {
  if (!node) {
    return null;
  }

  if (!node.children) {
    const downloadId = node.downloadId ?? [];
    return downloadId.includes(fileId) ? node : null;
  }

  for (const child of node.children) {
    const match = findMegaFileNode(child, fileId);
    if (match) {
      return match;
    }
  }

  return null;
};

export const fetchMegaAudioBuffer = async (url, { onProgress } = {}) => {
  const parsed = parseMegaFileUrl(url);
  if (!parsed) {
    throw new Error("Invalid MEGA file URL.");
  }

  onProgress?.({
    step: "extract",
    status: "active",
    message: "Opening MEGA shared folder…",
    percent: 14,
  });

  const shareUrl = findFolderShareUrl(parsed.folderId);
  if (!shareUrl) {
    throw new Error(`No configured MEGA folder link for folder id "${parsed.folderId}".`);
  }

  const folder = await loadMegaFolder(shareUrl);

  onProgress?.({
    step: "extract",
    status: "active",
    message: "Locating audio file in MEGA folder…",
    percent: 22,
  });

  const fileNode = findMegaFileNode(folder, parsed.fileId);

  if (!fileNode) {
    throw new Error("MEGA file was not found in the configured shared folder.");
  }

  onProgress?.({
    step: "extract",
    status: "active",
    message: `Downloading ${fileNode.name ?? "audio"} from MEGA…`,
    percent: 28,
  });

  const buffer = await fileNode.downloadBuffer();

  if (!buffer || buffer.length < 256) {
    throw new Error("MEGA download returned an empty audio file.");
  }

  onProgress?.({
    step: "extract",
    status: "done",
    message: `Extracted ${Math.round(buffer.length / 1024 / 1024)} MB from MEGA.`,
    percent: 40,
  });

  return buffer;
};

export const fetchMegaFromPublicLink = async (url, { onProgress } = {}) => {
  onProgress?.({
    step: "extract",
    status: "active",
    message: "Downloading audio from MEGA link…",
    percent: 18,
  });

  const file = File.fromURL(url);
  await file.loadAttributes();
  const buffer = await file.downloadBuffer();

  if (!buffer || buffer.length < 256) {
    throw new Error("MEGA download returned an empty audio file.");
  }

  onProgress?.({
    step: "extract",
    status: "done",
    message: `Extracted ${Math.round(buffer.length / 1024 / 1024)} MB from MEGA.`,
    percent: 40,
  });

  return buffer;
};
