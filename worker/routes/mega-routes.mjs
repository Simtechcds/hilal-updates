import { readRequestBody, sendError, sendJson, getRequestUrl } from "../api-utils.mjs";
import { scanMegaSharedFolder, scanMegaAccountFolders } from "../mega-scan-service.js";
import { enrichMegaScanItems } from "../mega-enrich-service.js";
import { repairMegaFile, verifyMegaSharedFolders } from "../mega-repair-service.js";

export const handleScanMegaAll = async (req, res) => {
  if (req.method !== "GET") return false;
  try {
    const requestUrl = getRequestUrl(req);
    const limit = Number(requestUrl.searchParams.get("limit") ?? "100");
    const summary = await scanMegaAccountFolders({ limit });

    if (!summary) {
      sendJson(res, 503, { ok: false, error: "Authenticated MEGA session not available." });
      return true;
    }

    sendJson(res, 200, { ok: true, summary });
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

    const summary = await scanMegaSharedFolder({ shareUrl, limit });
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
    const { items, enrichedCount } = await enrichMegaScanItems(inputItems);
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
