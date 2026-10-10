import { File } from "megajs";
import { MEGA_FOLDER_SHARE_URLS } from "./mega-folder-urls.js";

// Re-export so existing consumers of mega-shared-utils.js keep working
export { MEGA_FOLDER_SHARE_URLS };

/** Keep in sync with src/lib/audio-sources/config.ts MEGA_FOLDER_LINKS */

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

const loadMegaFolder = async (shareUrl) => {
  const cached = folderCache.get(shareUrl);
  if (cached && Date.now() - cached.loadedAt < FOLDER_CACHE_TTL_MS) {
    return cached.folder;
  }

  // Downloads open the public share link only. The account login stays with the manifest refresher.
  const folder = File.fromURL(shareUrl);
  patchMegaFolderRoot(folder);
  await folder.loadAttributes();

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
    message: "Downloading audio from MEGA…",
    percent: 14,
  });

  // The link carries the file key, so the folder (whose share key can be out of date)
  // does not need to be opened. Older links hold the share-link key, so fall back.
  let buffer;
  try {
    buffer = await new File({ downloadId: [parsed.folderId, parsed.fileId], key: parsed.fileKey }).downloadBuffer();
  } catch (directError) {
    const shareUrl = findFolderShareUrl(parsed.folderId);
    if (!shareUrl) throw directError;

    onProgress?.({
      step: "extract",
      status: "active",
      message: "Locating audio file in MEGA folder…",
      percent: 22,
    });

    const folder = await loadMegaFolder(shareUrl);
    const fileNode = findMegaFileNode(folder, parsed.fileId);
    if (!fileNode) {
      throw new Error("MEGA file was not found in the configured shared folder.");
    }
    buffer = await fileNode.downloadBuffer();
  }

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
