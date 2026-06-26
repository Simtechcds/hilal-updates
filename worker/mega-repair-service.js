import { File } from "megajs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getAuthenticatedStorage } from "./mega-auth.js";
import { megaQueue } from "./mega-queue.js";
import {
  MEGA_FOLDER_SHARE_URLS,
  parseMegaFileUrl,
  patchMegaFolderRoot,
} from "./mega-shared-utils.js";

const AUDIO_FILE_PATTERN = /\.(mp3|m4a|aac|wav|ogg)$/i;
const UNDISCLOSED_TITLE_PATTERN = /^undecrypted mega audio/i;

export const isMegaItemNeedsRepair = (item) =>
  Boolean(
    item?.needsRepair ||
      !item?.title ||
      UNDISCLOSED_TITLE_PATTERN.test(String(item.title ?? "")),
  );

const parseFolderIdFromShareUrl = (shareUrl) => {
  const match = shareUrl?.match(/mega\.nz\/folder\/([^#/?]+)/i);
  return match?.[1] ?? null;
};

const ensureChildren = async (node) => {
  if (node?.children?.length > 0) {
    return node;
  }

  try {
    await node?.loadAttributes();
  } catch {
    /* ignore */
  }

  return node;
};

const findYearFolder = async (storage, year = new Date().getFullYear()) => {
  const root = storage.root;
  await ensureChildren(root);

  const uploadsFolder = root.children?.find(
    (child) => child.name && /megasync.{0,4}uploads?/i.test(child.name),
  );
  if (!uploadsFolder) {
    return null;
  }

  await ensureChildren(uploadsFolder);

  const yearFolder = uploadsFolder.children?.find((child) => child.name === String(year));
  if (!yearFolder) {
    return null;
  }

  await ensureChildren(yearFolder);
  return yearFolder;
};

const findProgrammeFolder = async (storage, section, year = new Date().getFullYear()) => {
  const yearFolder = await findYearFolder(storage, year);
  if (!yearFolder) {
    return null;
  }

  const normalizedSection = String(section ?? "").trim().toLowerCase();
  const programmeFolder = (yearFolder.children ?? []).find((child) => {
    const name = String(child.name ?? "").toLowerCase();
    return name === normalizedSection || name.includes(normalizedSection);
  });

  if (!programmeFolder) {
    return null;
  }

  await ensureChildren(programmeFolder);
  return programmeFolder;
};

const findMegaFileNode = (node, fileId) => {
  if (!node || !fileId) {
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

const collectAudioNodes = (node, folderNames = []) => {
  if (!node) {
    return [];
  }

  if (!node.children) {
    const hasAudio = AUDIO_FILE_PATTERN.test(node.name ?? "");
    const undisclosed = !node.name;
    return hasAudio || undisclosed ? [{ file: node, folderNames }] : [];
  }

  const nextNames = node.name ? [...folderNames, node.name] : folderNames;
  return node.children.flatMap((child) => collectAudioNodes(child, nextNames));
};

const inferFileName = ({ fileNode, folderNames, timestamp }) => {
  if (fileNode?.name) {
    return fileNode.name;
  }

  const folderDate = folderNames
    .slice()
    .reverse()
    .find((part) => /\d{1,2}[-\s][A-Za-z]{3,9}[-\s]\d{2,4}/.test(part));

  if (folderDate) {
    return `${folderDate.replace(/\s+/g, "-")}.mp3`;
  }

  if (timestamp) {
    const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
    return `mega-repaired-${date}.mp3`;
  }

  return `mega-repaired-${Date.now()}.mp3`;
};

const loadSharedFolder = async (shareUrl) => {
  const storage = await getAuthenticatedStorage().catch(() => null);
  const folderId = parseFolderIdFromShareUrl(shareUrl);

  if (storage && folderId) {
    const accountNode = storage.files?.[folderId];
    if (accountNode) {
      await ensureChildren(accountNode);
      return accountNode;
    }
  }

  const folder = File.fromURL(shareUrl);
  patchMegaFolderRoot(folder);
  await folder.loadAttributes();
  return folder;
};

const locateRepairTarget = async ({ shareUrl, section, audioUrl, megaFileId, timestamp }) => {
  const parsed = audioUrl ? parseMegaFileUrl(audioUrl) : null;
  const fileId = megaFileId ?? parsed?.fileId ?? null;
  const storage = await getAuthenticatedStorage().catch(() => null);

  if (storage && section) {
    const programmeFolder = await findProgrammeFolder(storage, section);
    if (programmeFolder) {
      if (fileId) {
        const match = findMegaFileNode(programmeFolder, fileId);
        if (match) {
          return { fileNode: match, parentFolder: match.parent ?? programmeFolder, storage };
        }
      }

      const candidates = collectAudioNodes(programmeFolder);
      const timestampMatch = candidates.find(
        (entry) =>
          timestamp != null && Number(entry.file.timestamp) === Number(timestamp),
      );
      if (timestampMatch) {
        return {
          fileNode: timestampMatch.file,
          parentFolder: timestampMatch.file.parent ?? programmeFolder,
          storage,
          folderNames: timestampMatch.folderNames,
        };
      }
    }
  }

  const sharedFolder = await loadSharedFolder(shareUrl);
  if (fileId) {
    const match = findMegaFileNode(sharedFolder, fileId);
    if (match) {
      return { fileNode: match, parentFolder: match.parent ?? sharedFolder, storage };
    }
  }

  const sharedCandidates = collectAudioNodes(sharedFolder);
  const timestampMatch =
    timestamp != null
      ? sharedCandidates.find(
          (entry) => Number(entry.file.timestamp) === Number(timestamp),
        )
      : null;

  if (timestampMatch) {
    return {
      fileNode: timestampMatch.file,
      parentFolder: timestampMatch.file.parent ?? sharedFolder,
      storage,
      folderNames: timestampMatch.folderNames,
    };
  }

  const undisclosed = sharedCandidates.find(
    (entry) =>
      !entry.file.name &&
      (timestamp == null || Number(entry.file.timestamp) === Number(timestamp)),
  );

  if (undisclosed) {
    return {
      fileNode: undisclosed.file,
      parentFolder: undisclosed.file.parent ?? sharedFolder,
      storage,
      folderNames: undisclosed.folderNames,
    };
  }

  throw new Error("Could not locate the MEGA file to repair.");
};

/**
 * Download via auth, re-upload with a proper filename, and remove the broken node.
 */
export const repairMegaFile = async ({
  shareUrl,
  section,
  audioUrl,
  megaFileId,
  timestamp,
  dryRun = false,
}) => {
  return megaQueue.add(async () => {
    if (!shareUrl) {
    throw new Error("shareUrl is required to repair a MEGA file.");
  }

  const storage = await getAuthenticatedStorage();
  if (!storage) {
    throw new Error("MEGA login is not configured. Add MEGA_EMAIL and MEGA_PASSWORD to .env.");
  }

  const target = await locateRepairTarget({ shareUrl, section, audioUrl, megaFileId, timestamp });
  const { fileNode, parentFolder, folderNames = [] } = target;
  const fileName = inferFileName({ fileNode, folderNames, timestamp: fileNode.timestamp });

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      title: fileName,
      message: `Ready to repair as "${fileName}" in ${section ?? "MEGA folder"}.`,
    };
  }

  console.log(`[MEGA Repair] Downloading undisclosed file for re-upload as ${fileName}`);

  const buffer = await fileNode.downloadBuffer();
  if (!buffer || buffer.length < 256) {
    throw new Error("MEGA repair download returned an empty file.");
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "mega-repair-"));
  const tempPath = path.join(tempDir, fileName);

  try {
    await fs.writeFile(tempPath, buffer);

    const uploadedFile = await parentFolder
      .upload(
        {
          name: fileName,
          size: buffer.length,
        },
        buffer,
      )
      .complete;

    try {
      await fileNode.delete(true);
    } catch (error) {
      console.warn("[MEGA Repair] Could not delete old node:", error instanceof Error ? error.message : error);
    }

    const repairedAudioUrl = await uploadedFile.link();

    return {
      ok: true,
      title: uploadedFile.name ?? fileName,
      audioUrl: repairedAudioUrl,
      size: buffer.length,
      section,
      message: `Repaired and re-uploaded "${uploadedFile.name ?? fileName}" to MEGA.`,
    };
  } finally {
      await fs.rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
    }
  });
};

export const tryRepairMegaFromUrl = async (audioUrl, options = {}) => {
  const parsed = parseMegaFileUrl(audioUrl);
  if (!parsed) {
    return null;
  }

  const shareUrl = MEGA_FOLDER_SHARE_URLS.find((url) => url.includes(`/folder/${parsed.folderId}#`));
  if (!shareUrl) {
    return null;
  }

  try {
    return await repairMegaFile({
      shareUrl,
      audioUrl,
      megaFileId: parsed.fileId,
      ...options,
    });
  } catch (error) {
    console.warn("[MEGA Repair] Auto-repair failed:", error instanceof Error ? error.message : error);
    return null;
  }
};

const countSharedFolder = async (shareUrl, limit = 100) => {
  const folder = await loadSharedFolder(shareUrl);
  const entries = collectAudioNodes(folder);
  const needsRepair = entries.filter((entry) => !entry.file.name).length;
  return {
    total: Math.min(entries.length, limit),
    needsRepair,
  };
};

const countAccountSection = async (storage, section, limit = 100) => {
  const programmeFolder = await findProgrammeFolder(storage, section);
  if (!programmeFolder) {
    return { total: 0, needsRepair: 0 };
  }

  const entries = collectAudioNodes(programmeFolder);
  const needsRepair = entries.filter((entry) => !entry.file.name).length;
  return {
    total: Math.min(entries.length, limit),
    needsRepair,
  };
};

/**
 * Read-only compare of shared-folder listings vs authenticated account folders.
 */
export const verifyMegaSharedFolders = async ({
  folderLinks = MEGA_FOLDER_SHARE_URLS.map((shareUrl, index) => ({
    section: ["Morning", "Jumuah", "Shubguzari", "Special", "Jalsa"][index] ?? `Folder ${index + 1}`,
    shareUrl,
  })),
  limit = 100,
} = {}) => {
  const storage = await getAuthenticatedStorage().catch(() => null);

  const sections = await Promise.all(
    folderLinks.map(async ({ section, shareUrl }) => {
      const shared = await countSharedFolder(shareUrl, limit).catch((error) => ({
        total: 0,
        needsRepair: 0,
        error: error instanceof Error ? error.message : String(error),
      }));

      const account = storage
        ? await countAccountSection(storage, section, limit).catch(() => ({ total: 0, needsRepair: 0 }))
        : { total: 0, needsRepair: 0 };

      const sharedTotal = shared.total ?? 0;
      const accountTotal = account.total ?? 0;
      const sharedNeedsRepair = shared.needsRepair ?? 0;
      const accountNeedsRepair = account.needsRepair ?? 0;

      let status = "ok";
      if (shared.error) {
        status = "error";
      } else if (sharedNeedsRepair > 0 || accountNeedsRepair > 0) {
        status = "needs_repair";
      } else if (storage && Math.abs(sharedTotal - accountTotal) > 2) {
        status = "mismatch";
      }

      return {
        section,
        shareUrl,
        sharedCount: sharedTotal,
        accountCount: accountTotal,
        sharedNeedsRepair,
        accountNeedsRepair,
        status,
        error: shared.error,
        message:
          status === "ok"
            ? `Shared link matches account (${sharedTotal} files).`
            : status === "needs_repair"
              ? `${Math.max(sharedNeedsRepair, accountNeedsRepair)} undisclosed file(s) need repair.`
              : status === "mismatch"
                ? `Shared (${sharedTotal}) vs account (${accountTotal}) counts differ.`
                : shared.error ?? "Share folder could not be read.",
      };
    }),
  );

  const needsRepairCount = sections.reduce(
    (total, entry) => total + Math.max(entry.sharedNeedsRepair, entry.accountNeedsRepair),
    0,
  );
  const mismatchCount = sections.filter((entry) => entry.status === "mismatch").length;
  const errorCount = sections.filter((entry) => entry.status === "error").length;

  return {
    ok: errorCount === 0,
    authenticated: Boolean(storage),
    needsRepairCount,
    mismatchCount,
    errorCount,
    sections,
    message:
      errorCount > 0
        ? `${errorCount} folder(s) could not be verified.`
        : needsRepairCount > 0
          ? `${needsRepairCount} undisclosed file(s) flagged for repair.`
          : mismatchCount > 0
            ? `${mismatchCount} folder(s) have count mismatches.`
            : "All shared MEGA folders look in sync with the account.",
  };
};
