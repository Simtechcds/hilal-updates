import { timingSafeEqual } from "node:crypto";
import { readRequestBody, sendError, sendJson, getRequestUrl } from "../api-utils.mjs";
import { verifyApiAuth } from "../api-auth.mjs";
import { writeJson } from "../captivate/shared.js";
import { connectMegaSession, forgetMegaSession } from "../mega-auth.js";
import {
  INTERACTIVE_REFRESH_MS,
  MANIFEST_PATH,
  applyKnownMegaNames,
  megaSummaryFromManifest,
  normalizeMegaManifest,
  readMegaManifest,
  refreshMegaManifest,
} from "../mega-manifest.js";
import { megaSessionStatus, readMegaSession, readMegaSessionRecord } from "../mega-session.js";
import { repairMegaFile, verifyMegaSharedFolders } from "../mega-repair-service.js";

const sessionPullAuthorized = (req) => {
  const expected = (process.env.MEGA_SESSION_PULL_SECRET || "").trim();
  const provided = String(req.headers?.["x-mega-session-pull"] || "").trim();
  if (!expected || !provided || expected.length !== provided.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
};

const manifestMeta = (manifest) => ({
  refreshedAt: manifest.refreshedAt,
  updatedAt: manifest.updatedAt,
  blockedUntil: manifest.blockedUntil,
  lastError: manifest.lastError,
  loginBlockedUntil: manifest.loginBlockedUntil,
  loginError: manifest.loginError,
  folders: manifest.folders,
  itemCount: manifest.items.length,
});

/** Status only. The session token is never returned to the browser. */
export const handleMegaSession = async (req, res) => {
  if (req.method === "GET") {
    try {
      sendJson(res, 200, { ok: true, ...megaSessionStatus(await readMegaSession()) });
    } catch (error) {
      sendError(res, error);
    }
    return true;
  }

  if (req.method === "DELETE") {
    try {
      await forgetMegaSession();
      sendJson(res, 200, { ok: true, connected: false, name: "", savedAt: null });
    } catch (error) {
      sendError(res, error);
    }
    return true;
  }

  return false;
};

/**
 * Modal copies the session onto its volume. The browser API secret is not enough;
 * the request also needs MEGA_SESSION_PULL_SECRET, which is not in the website bundle.
 */
export const handleMegaSessionExport = async (req, res) => {
  if (req.method !== "GET") return false;
  if (!sessionPullAuthorized(req)) {
    sendJson(res, 404, { ok: false, error: "Not found" });
    return true;
  }
  try {
    const record = await readMegaSessionRecord();
    sendJson(res, 200, {
      ok: true,
      session: await readMegaSession(),
      clearedAt: typeof record?.clearedAt === "string" ? record.clearedAt : null,
    });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

/** One sign-in. The password is not written to disk. */
export const handleMegaConnect = async (req, res) => {
  if (req.method !== "POST") return false;
  try {
    const body = await readRequestBody(req);
    const status = await connectMegaSession({
      email: body?.email,
      password: body?.password,
      secondFactorCode: body?.secondFactorCode,
    });
    sendJson(res, 200, { ok: true, ...status });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

/** While the dashboard is open, refresh the shared folders at most every 15 minutes. */
export const handleMegaRefresh = async (req, res) => {
  if (req.method !== "POST") return false;
  try {
    const body = await readRequestBody(req);
    const force = body?.force === true;
    const { refreshed, reason, manifest } = await refreshMegaManifest({
      minIntervalMs: force ? 0 : INTERACTIVE_REFRESH_MS,
      retryUnnamed: force,
    });
    sendJson(res, 200, {
      ok: true,
      refreshed,
      reason,
      meta: manifestMeta(manifest),
    });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

/** GET: the saved MEGA list. POST: the Modal refresher stores its copy here. Neither contacts MEGA. */
export const handleMegaManifest = async (req, res) => {
  if (req.method === "GET") {
    try {
      const manifest = await readMegaManifest();
      const params = getRequestUrl(req).searchParams;
      if (params.get("meta") === "1") {
        sendJson(res, 200, { ok: true, meta: manifestMeta(manifest) });
      } else if (params.get("summary") === "1") {
        const limit = Number(params.get("limit") ?? "100");
        sendJson(res, 200, { ok: true, meta: manifestMeta(manifest), summary: megaSummaryFromManifest(manifest, { limit }) });
      } else {
        sendJson(res, 200, { ok: true, manifest });
      }
    } catch (error) {
      sendError(res, error);
    }
    return true;
  }

  if (req.method !== "POST") return false;
  if (!verifyApiAuth(req, res)) return true;
  try {
    const body = await readRequestBody(req);
    if (!body?.manifest || !Array.isArray(body.manifest.items)) {
      sendJson(res, 400, { ok: false, error: "manifest with items is required" });
      return true;
    }
    const incoming = normalizeMegaManifest(body.manifest);
    await writeJson(MANIFEST_PATH, incoming);
    sendJson(res, 200, { ok: true, meta: manifestMeta(incoming) });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

export const handleScanMegaAll = async (req, res) => {
  if (req.method !== "GET") return false;
  try {
    const limit = Number(getRequestUrl(req).searchParams.get("limit") ?? "100");
    sendJson(res, 200, { ok: true, summary: megaSummaryFromManifest(await readMegaManifest(), { limit }) });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

export const handleScanMega = async (req, res) => {
  if (req.method !== "GET") return false;
  try {
    const requestUrl = getRequestUrl(req);
    const shareUrl = requestUrl.searchParams.get("shareUrl");
    const limit = Number(requestUrl.searchParams.get("limit") ?? "20");

    if (!shareUrl) {
      throw new Error("shareUrl query parameter is required.");
    }

    const summary = megaSummaryFromManifest(await readMegaManifest(), { limit, shareUrl });
    sendJson(res, 200, { ok: true, summary });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

export const handleMegaEnrich = async (req, res) => {
  if (req.method !== "POST") return false;
  try {
    const body = await readRequestBody(req);
    const inputItems = Array.isArray(body.items) ? body.items : [];
    const { names } = await readMegaManifest();
    const items = applyKnownMegaNames(inputItems, names);
    const enrichedCount = items.filter((item, i) => item !== inputItems[i]).length;
    sendJson(res, 200, { ok: true, items, enrichedCount });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

export const handleMegaRepair = async (req, res) => {
  if (req.method !== "POST") return false;
  try {
    const body = await readRequestBody(req);
    const result = await repairMegaFile({
      shareUrl: typeof body.shareUrl === "string" ? body.shareUrl : "",
      section: typeof body.section === "string" ? body.section : undefined,
      audioUrl: typeof body.audioUrl === "string" ? body.audioUrl : undefined,
      megaFileId: typeof body.megaFileId === "string" ? body.megaFileId : undefined,
      timestamp:
        typeof body.megaTimestamp === "number"
          ? body.megaTimestamp
          : Number(body.megaTimestamp) || undefined,
      dryRun: body.dryRun === true,
    });

    sendJson(res, 200, { ok: true, result });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

export const handleMegaVerify = async (req, res) => {
  if (req.method !== "GET") return false;
  try {
    const requestUrl = getRequestUrl(req);
    const limit = Number(requestUrl.searchParams.get("limit") ?? "100");
    const folderLinksParam = requestUrl.searchParams.get("folderLinks");
    const folderLinks = folderLinksParam ? JSON.parse(folderLinksParam) : undefined;
    const report = await verifyMegaSharedFolders({ folderLinks, limit });
    sendJson(res, 200, { ok: true, report });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
