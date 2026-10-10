/**
 * MEGA manifest — the saved list of MEGA audio that every scan reads.
 *
 * Folder listings use the anonymous share links. A saved MEGA session — never
 * the password — is used only for files the share link cannot read (undisclosed
 * names, a wrong file key, or a folder link that no longer opens). The name and
 * corrected link are kept forever, so the same file never needs the session again.
 * The unattended Modal run waits REFRESH_INTERVAL_MS. An open dashboard may
 * refresh sooner, through INTERACTIVE_REFRESH_MS.
 * Any MEGA error pauses all access with a doubling backoff.
 */

import { readJson, resolveFromRoot, writeJson } from "./captivate/shared.js";
import { MEGA_FOLDERS } from "./mega-folder-urls.js";

export const MANIFEST_PATH = resolveFromRoot("data", "mega-manifest.json");
export const REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000;
export const INTERACTIVE_REFRESH_MS = 15 * 60 * 1000;
const BASE_BACKOFF_MS = 6 * 60 * 60 * 1000;
const MAX_BACKOFF_MS = 48 * 60 * 60 * 1000;
const FOLDER_DELAY_MS = 3_000;
const PER_FOLDER_LIMIT = 200;
const UNDISCLOSED_TITLE = /^undecrypted mega audio/i;
const MEGA_BLOCK_ERROR =
  /EAGAIN|ERATELIMIT|ETOOMANY|EBLOCKED|EOVERQUOTA|ESID|ENOENT|\(-(3|4|6|9|15|16|17)\)|\b429\b|\b509\b|rate.?limit|too many|blocked|bandwidth|quota/i;

export const isMegaRefresher = () => process.env.MEGA_REFRESHER === "1";

export const emptyMegaManifest = () => ({
  version: 1,
  refreshedAt: null,
  updatedAt: null,
  blockedUntil: null,
  failureCount: 0,
  lastError: null,
  loginBlockedUntil: null,
  loginFailureCount: 0,
  loginError: null,
  namesAttemptedAt: null,
  unnamedAfterLogin: [],
  folders: {},
  names: {},
  items: [],
});

export const normalizeMegaManifest = (input) => {
  const base = emptyMegaManifest();
  if (!input || typeof input !== "object") return base;
  return {
    ...base,
    ...input,
    folders: input.folders && typeof input.folders === "object" ? input.folders : {},
    names: input.names && typeof input.names === "object" ? input.names : {},
    unnamedAfterLogin: Array.isArray(input.unnamedAfterLogin) ? input.unnamedAfterLogin : [],
    items: Array.isArray(input.items) ? input.items : [],
  };
};

export const readMegaManifest = async (filePath = MANIFEST_PATH) => {
  try {
    return normalizeMegaManifest(await readJson(filePath));
  } catch {
    return emptyMegaManifest();
  }
};

export const writeMegaManifest = async (manifest, filePath = MANIFEST_PATH) => {
  const next = { ...normalizeMegaManifest(manifest), updatedAt: new Date().toISOString() };
  await writeJson(filePath, next);
  return next;
};

export const isMegaBlockError = (message) => MEGA_BLOCK_ERROR.test(String(message || ""));

export const backoffMs = (failureCount) =>
  Math.min(BASE_BACKOFF_MS * 2 ** Math.max(0, failureCount - 1), MAX_BACKOFF_MS);

const timeMs = (value) => {
  const ms = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(ms) ? ms : null;
};

/** due: MEGA may be contacted now. reason explains a skip. */
export const megaRefreshDue = (manifest, now = Date.now(), minIntervalMs = REFRESH_INTERVAL_MS) => {
  const blockedUntil = timeMs(manifest.blockedUntil);
  if (blockedUntil && now < blockedUntil) return { due: false, reason: `paused until ${manifest.blockedUntil}` };
  const refreshedAt = timeMs(manifest.refreshedAt);
  if (refreshedAt && now - refreshedAt < minIntervalMs) {
    return { due: false, reason: `fresh (refreshed ${manifest.refreshedAt})` };
  }
  return { due: true, reason: "" };
};

const isUndisclosed = (item) => Boolean(item?.needsRepair || UNDISCLOSED_TITLE.test(String(item?.title ?? "")));

/**
 * Fill items from files decoded through the session on an earlier refresh. A saved
 * audioUrl replaces the share-link one, whose key is wrong for an undisclosed file.
 */
export const applyKnownMegaNames = (items, names) =>
  items.map((item) => {
    if (!item.megaFileId) return item;
    const known = names?.[item.megaFileId];
    if (!known?.title || (!isUndisclosed(item) && !known.audioUrl)) return item;
    return {
      ...item,
      title: known.title,
      recordedAt: known.recordedAt ?? item.recordedAt,
      size: known.size ?? item.size,
      audioUrl: known.audioUrl ?? item.audioUrl,
      needsRepair: false,
    };
  });

/** Put one folder's new item list where its old items were. */
const replaceFolderItems = (items, shareUrl, next) => {
  const at = items.findIndex((item) => item.megaShareUrl === shareUrl);
  const rest = items.filter((item) => item.megaShareUrl !== shareUrl);
  rest.splice(at < 0 ? rest.length : at, 0, ...next);
  return rest;
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Refresh the manifest when due. Returns { refreshed, reason, manifest }.
 * Dependencies are injectable so the access rules can be tested without MEGA.
 */
export const refreshMegaManifest = async ({
  now = Date.now(),
  filePath = MANIFEST_PATH,
  folders = MEGA_FOLDERS,
  scanFolder,
  login,
  listAccountFolder,
  loginConfigured,
  sessionExists,
  retryUnnamed = false,
  minIntervalMs = REFRESH_INTERVAL_MS,
  delayMs = FOLDER_DELAY_MS,
} = {}) => {
  const manifest = await readMegaManifest(filePath);
  const { due, reason } = megaRefreshDue(manifest, now, minIntervalMs);
  if (!due) return { refreshed: false, reason, manifest };

  const scan = scanFolder ?? (await import("./mega-scan-service.js")).scanMegaSharedFolder;
  const nowIso = new Date(now).toISOString();
  const listed = [];
  const folderState = { ...manifest.folders };
  const errors = [];
  const failed = [];
  // Files the share link read in full this time. Their share-link audioUrl is correct.
  const readable = new Set();
  let blockMessage = "";

  for (const [index, folder] of folders.entries()) {
    if (index > 0 && delayMs > 0) await wait(delayMs);
    let summary;
    try {
      summary = await scan({ shareUrl: folder.shareUrl, limit: PER_FOLDER_LIMIT });
    } catch (error) {
      summary = { status: "error", message: error instanceof Error ? error.message : String(error), items: [] };
    }

    if (summary.status === "error") {
      errors.push(`${folder.section}: ${summary.message}`);
      failed.push(folder);
      folderState[folder.section] = {
        ...(folderState[folder.section] || {}),
        shareUrl: folder.shareUrl,
        status: "error",
        error: summary.message,
      };
      listed.push(...manifest.items.filter((item) => item.megaShareUrl === folder.shareUrl));
      if (isMegaBlockError(summary.message)) {
        blockMessage = summary.message;
        break;
      }
      continue;
    }

    const items = (summary.items || []).map((item) => ({ ...item, section: folder.section, megaShareUrl: folder.shareUrl }));
    const seen = new Set(items.map((item) => item.megaFileId).filter(Boolean));
    items.forEach((item) => {
      if (item.megaFileId && !isUndisclosed(item)) readable.add(item.megaFileId);
    });
    // Files only the session can see stay listed until the next session pass.
    const sessionOnly = manifest.items.filter(
      (item) => item.megaShareUrl === folder.shareUrl && item.via === "session" && !seen.has(item.megaFileId),
    );
    listed.push(...items, ...sessionOnly);
    folderState[folder.section] = {
      shareUrl: folder.shareUrl,
      status: summary.status,
      scannedAt: nowIso,
      count: items.length,
    };
  }

  if (blockMessage || errors.length === folders.length) {
    const failureCount = (manifest.failureCount || 0) + 1;
    const saved = await writeMegaManifest(
      {
        ...manifest,
        folders: folderState,
        failureCount,
        blockedUntil: new Date(now + backoffMs(failureCount)).toISOString(),
        lastError: blockMessage || errors.join("; "),
      },
      filePath,
    );
    return { refreshed: false, reason: `MEGA error, paused until ${saved.blockedUntil}`, manifest: saved };
  }

  const names = { ...manifest.names };
  let items = applyKnownMegaNames(listed, names);
  let loginState = {
    loginBlockedUntil: manifest.loginBlockedUntil,
    loginFailureCount: manifest.loginFailureCount || 0,
    loginError: manifest.loginError,
  };

  let unnamedAfterLogin = manifest.unnamedAfterLogin;
  let namesAttemptedAt = manifest.namesAttemptedAt || null;
  let retryForNewSession = Boolean(retryUnnamed);
  if (!retryForNewSession && loginConfigured === undefined && !login) {
    const session = await (await import("./mega-session.js")).readMegaSession().catch(() => null);
    const savedAt = Date.parse(session?.savedAt || "");
    const attemptedAt = Date.parse(namesAttemptedAt || "");
    if (Number.isFinite(savedAt) && (!Number.isFinite(attemptedAt) || savedAt > attemptedAt)) {
      retryForNewSession = true;
    }
  }
  const alreadyTried = new Set(retryForNewSession ? [] : unnamedAfterLogin);
  const needsSession = listed.filter((item) => {
    const id = item.megaFileId || item.id;
    if (readable.has(id) || item.via === "session" || names[id]?.audioUrl) return false;
    return !alreadyTried.has(id);
  });
  const recovered = new Set();
  let sessionReady = loginConfigured !== undefined ? Boolean(loginConfigured) : Boolean(login);
  if (loginConfigured === undefined && !sessionReady) {
    const exists = sessionExists ?? (await import("./mega-session.js")).readMegaSession;
    sessionReady = Boolean(await exists());
  }
  const loginBlocked = timeMs(manifest.loginBlockedUntil);
  const sessionPaused = !retryForNewSession && loginBlocked && now < loginBlocked;
  if ((needsSession.length > 0 || failed.length > 0) && sessionReady && !sessionPaused) {
    const auth = login ? null : await import("./mega-auth.js");
    const doLogin = login ?? auth.getAuthenticatedStorage;
    let loggedIn = false;
    try {
      loggedIn = Boolean(await doLogin());
    } catch (error) {
      const loginFailureCount = loginState.loginFailureCount + 1;
      loginState = {
        loginFailureCount,
        loginBlockedUntil: new Date(now + backoffMs(loginFailureCount)).toISOString(),
        loginError: error instanceof Error ? error.message : String(error),
      };
    }

    if (loggedIn) {
      const listAccount = listAccountFolder ?? (await import("./mega-scan-service.js")).scanMegaAccountShare;
      for (const folder of folders) {
        const summary = await listAccount({ shareUrl: folder.shareUrl, limit: PER_FOLDER_LIMIT }).catch(() => null);
        if (!summary?.items?.length) continue;

        const current = new Map(
          items.filter((item) => item.megaShareUrl === folder.shareUrl).map((item) => [item.megaFileId, item]),
        );
        const next = summary.items.map((found) => {
          const previous = current.get(found.megaFileId);
          if (previous && readable.has(found.megaFileId)) return previous;
          names[found.megaFileId] = {
            title: found.title,
            recordedAt: found.recordedAt,
            size: found.size,
            audioUrl: found.audioUrl,
          };
          return { ...previous, ...found, section: folder.section, megaShareUrl: folder.shareUrl, needsRepair: false, via: "session" };
        });
        const accountIds = new Set(summary.items.map((found) => found.megaFileId));
        const leftover = [...current.values()].filter((item) => !accountIds.has(item.megaFileId) && item.via !== "session");
        items = replaceFolderItems(items, folder.shareUrl, [...next, ...leftover]);

        if (failed.includes(folder)) {
          folderState[folder.section] = {
            shareUrl: folder.shareUrl,
            status: "success",
            scannedAt: nowIso,
            count: next.length,
            via: "session",
            shareLinkError: folderState[folder.section]?.error,
          };
          recovered.add(folder.section);
        }
      }
      loginState = { loginBlockedUntil: null, loginFailureCount: 0, loginError: null };
      unnamedAfterLogin = items.filter(isUndisclosed).map((item) => item.megaFileId || item.id);
      const session = await (await import("./mega-session.js")).readMegaSession().catch(() => null);
      namesAttemptedAt = session?.savedAt || nowIso;
    }
    // Stop the local connection only. Logging out would kill the saved token.
    await auth?.closeAuthenticatedStorage();
  }

  const seen = new Set();
  const unique = items.filter((item) => {
    const key = item.id || item.audioUrl || item.title;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const saved = await writeMegaManifest(
    {
      ...manifest,
      ...loginState,
      refreshedAt: nowIso,
      blockedUntil: null,
      failureCount: 0,
      lastError: errors.filter((error) => !recovered.has(error.split(":")[0])).join("; ") || null,
      folders: folderState,
      names,
      namesAttemptedAt,
      unnamedAfterLogin,
      items: unique,
    },
    filePath,
  );
  return { refreshed: true, reason: "", manifest: saved };
};

/** Manifest items shaped like a MEGA scan summary. Does not contact MEGA. */
export const megaSummaryFromManifest = (manifest, { limit = 100, shareUrl } = {}) => {
  const perSection = new Map();
  const items = [];
  for (const item of manifest.items) {
    if (shareUrl && item.megaShareUrl !== shareUrl) continue;
    const key = item.section || "Other";
    const count = perSection.get(key) || 0;
    if (count >= limit) continue;
    perSection.set(key, count + 1);
    items.push(item);
  }

  const blocked = timeMs(manifest.blockedUntil);
  const pausedNote = blocked && Date.now() < blocked ? ` MEGA access paused until ${manifest.blockedUntil}.` : "";
  const message = !manifest.refreshedAt
    ? `The saved MEGA list is not built yet. The Modal worker builds it on its next check.${pausedNote}`
    : `${items.length} audio file${items.length === 1 ? "" : "s"} from the saved MEGA list (updated ${manifest.refreshedAt}).${pausedNote}`;

  return {
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl: shareUrl || MEGA_FOLDERS[0]?.shareUrl || "",
    scannedAt: manifest.refreshedAt || new Date().toISOString(),
    transport: "live",
    status: items.length > 0 ? "success" : "empty",
    message,
    items,
  };
};
