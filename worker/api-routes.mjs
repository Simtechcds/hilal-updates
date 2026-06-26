import fs from "node:fs/promises";
import path from "node:path";
import multiparty from "multiparty";
import { readPublishBridgeRuntime, runPublishBridge } from "./publish-bridge.js";
import { validateCaptivateRuntime } from "./captivate/runtime.js";
import { prepareAudioForOutput } from "./prepare-audio-for-output.js";
import { loadArtworkBuffer } from "./load-artwork-buffer.js";
import { fetchRemoteAudioBuffer } from "./fetch-remote-audio.js";
import { parseMegaFileUrl } from "./mega-shared-utils.js";
import {
  beginProgressStream,
  endProgressStreamWithAudio,
  endProgressStreamWithError,
  writePipelineProgress,
} from "./audio-pipeline-progress.js";
import { testDropboxCredentials } from "./dropbox-upload-service.js";
import { validateDropboxRuntime } from "./dropbox-runtime.js";
import { scanMegaSharedFolder, scanMegaAccountFolders } from "./mega-scan-service.js";
import { enrichMegaScanItems } from "./mega-enrich-service.js";
import { repairMegaFile, verifyMegaSharedFolders } from "./mega-repair-service.js";
import { resetWorkspaceDataFiles } from "./reset-workspace-data.js";
import { savePreparedAudio } from "./prepared-audio-store.js";
import { projectRoot } from "./load-env.js";
import { verifyApiAuth } from "./api-auth.mjs";
import { assertProxyAudioUrlAllowed } from "./proxy-audio-policy.mjs";
import { logApiError, readRequestBody, sendError, sendJson } from "./api-utils.mjs";

const getRequestUrl = (req) => new URL(req.url ?? "/", "http://127.0.0.1");

export const handleDeletePublishedRecord = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }

  try {
    const payload = await readRequestBody(req);
    const allowedRoots = [
      path.join(projectRoot, "data", "publish-jobs"),
      path.join(projectRoot, "data", "publish-results"),
    ];
    const rawValues = [payload?.jobFilePath, payload?.resultFilePath].filter(
      (value) => typeof value === "string" && value.trim().length > 0,
    );

    for (const value of rawValues) {
      if (path.isAbsolute(value)) {
        throw new Error("Refusing to delete an absolute path.");
      }

      const candidatePath = path.resolve(projectRoot, value);
      const isContained = allowedRoots.some((root) => {
        const relative = path.relative(root, candidatePath);
        return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
      });

      if (!isContained) {
        throw new Error("Refusing to delete a file outside the publish data directories.");
      }

      await fs.rm(candidatePath, { force: true });
    }

    sendJson(res, 200, { ok: true });
  } catch (error) {
    sendError(res, error);
  }

  return true;
};

export const handleLocalPublish = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }

  try {
    const payload = await readRequestBody(req);
    const records = await runPublishBridge(payload);
    sendJson(res, 200, { ok: true, records });
  } catch (error) {
    sendError(res, error);
  }

  return true;
};

export const handlePublishRuntime = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }

  try {
    const requestUrl = getRequestUrl(req);
    const shouldValidate = requestUrl.searchParams.get("validate") === "1";
    const runtime = shouldValidate
      ? {
          captivate: await validateCaptivateRuntime(),
          dropbox: validateDropboxRuntime(),
        }
      : {
          ...(await readPublishBridgeRuntime()),
          dropbox: validateDropboxRuntime(),
        };
    sendJson(res, 200, { ok: true, ...runtime });
  } catch (error) {
    sendError(res, error);
  }

  return true;
};

export const handleHealth = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }

  sendJson(res, 200, { ok: true, service: "hilal-updates-api" });
  return true;
};

export const handleScanMasjidSite = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }

  try {
    const { scanMasjidSiteSource } = await import("../src/lib/audio-sources/masjid-site.ts");
    const summary = await scanMasjidSiteSource({ limit: 30 });
    sendJson(res, 200, { ok: true, summary });
  } catch (error) {
    sendError(res, error);
  }

  return true;
};

export const handleScanMegaAll = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }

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
  if (req.method !== "GET") {
    return false;
  }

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
  if (req.method !== "POST") {
    return false;
  }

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
  if (req.method !== "POST") {
    return false;
  }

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
  if (req.method !== "GET") {
    return false;
  }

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

export const handleScanLiveMasjid = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }

  try {
    const requestUrl = getRequestUrl(req);
    const limit = Number(requestUrl.searchParams.get("limit") ?? "5");
    const { scanLiveMasjidSource } = await import("../src/lib/audio-sources/live-masjid.ts");
    const result = await scanLiveMasjidSource({ limit });
    sendJson(res, 200, { ok: true, result });
  } catch (error) {
    sendError(res, error);
  }

  return true;
};

export const handleEmbedMetadata = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }

  try {
    const form = new multiparty.Form();
    const { fields, files } = await new Promise((resolve, reject) => {
      form.parse(req, (err, parsedFields, parsedFiles) => {
        if (err) {
          reject(err);
        } else {
          resolve({ fields: parsedFields, files: parsedFiles });
        }
      });
    });

    const wantsProgressStream = fields.stream?.[0] === "1";
    const metadata = {
      title: fields.title?.[0],
      artist: fields.artist?.[0],
      album: fields.album?.[0],
      year: fields.year?.[0],
      genre: fields.genre?.[0],
      category: fields.category?.[0],
    };

    const report = (event) => {
      if (wantsProgressStream) {
        writePipelineProgress(res, event);
      }
    };

    if (wantsProgressStream) {
      beginProgressStream(res);
    }

    report({
      step: "artwork",
      status: "active",
      message: "Loading category artwork for ID3 embed…",
      percent: 5,
    });

    const audioFile = files.audio?.[0];
    const remoteAudioUrl = fields.audioUrl?.[0];

    let artworkBuffer = null;
    const artworkFile = files.artwork?.[0];
    if (artworkFile) {
      artworkBuffer = await fs.readFile(artworkFile.path);
      await fs.unlink(artworkFile.path);
    } else {
      artworkBuffer = await loadArtworkBuffer(fields.thumbnail?.[0], {
        category: metadata.category,
        album: metadata.album,
      });
    }

    report({
      step: "artwork",
      status: "done",
      message: artworkBuffer ? "Artwork loaded." : "Continuing without artwork.",
      percent: 10,
    });

    let audioBuffer;
    if (audioFile) {
      report({
        step: "extract",
        status: "active",
        message: "Reading uploaded audio file…",
        percent: 15,
      });
      audioBuffer = await fs.readFile(audioFile.path);
      await fs.unlink(audioFile.path);
      report({
        step: "extract",
        status: "done",
        message: `Loaded ${Math.round(audioBuffer.length / 1024 / 1024)} MB uploaded audio.`,
        percent: 40,
      });
    } else if (remoteAudioUrl) {
      const extractMessage = parseMegaFileUrl(remoteAudioUrl)
        ? "Extracting encrypted audio from MEGA shared folder…"
        : "Downloading source audio from remote URL…";
      report({
        step: "extract",
        status: "active",
        message: extractMessage,
        percent: 12,
      });
      audioBuffer = await fetchRemoteAudioBuffer(remoteAudioUrl, { onProgress: report });
    } else {
      throw new Error("No audio file or audioUrl provided.");
    }

    const result = await prepareAudioForOutput(audioBuffer, metadata, artworkBuffer, {
      onProgress: report,
    });

    report({
      step: "download",
      status: "active",
      message: "Packaging tagged MP3 for download…",
      percent: 96,
    });

    const savePreparedKey = fields.savePreparedKey?.[0];
    if (savePreparedKey) {
      await savePreparedAudio(savePreparedKey, result.audioBuffer);
    }

    if (wantsProgressStream) {
      report({
        step: "download",
        status: "done",
        message: "Ready to save file.",
        percent: 100,
      });
      endProgressStreamWithAudio(res, result.audioBuffer);
      return true;
    }

    res.statusCode = 200;
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${metadata.title || "audio"}.mp3"`,
    );
    if (result.bitrate) {
      res.setHeader("X-Audio-Bitrate", result.bitrate.toString());
    }
    res.end(result.audioBuffer);
  } catch (error) {
    if (res.headersSent) {
      endProgressStreamWithError(res, error);
      return true;
    }

    sendError(res, error);
  }

  return true;
};

const megaAudioCache = new Map();

export const handleProxyAudio = async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return false;
  }

  try {
    const requestUrl = getRequestUrl(req);
    const targetUrl = requestUrl.searchParams.get("url");
    const validatedUrl = assertProxyAudioUrlAllowed(targetUrl);

    if (parseMegaFileUrl(validatedUrl)) {
      let buffer = megaAudioCache.get(validatedUrl);
      if (!buffer) {
        buffer = await fetchRemoteAudioBuffer(validatedUrl);
        megaAudioCache.set(validatedUrl, buffer);
        setTimeout(() => megaAudioCache.delete(validatedUrl), 5 * 60 * 1000); // 5 min TTL
      }

      if (req.method === "HEAD") {
        res.statusCode = 200;
        res.setHeader("Content-Type", "audio/mpeg");
        res.setHeader("Content-Length", String(buffer.length));
        res.setHeader("Accept-Ranges", "bytes");
        res.end();
        return true;
      }

      const rangeHeader = req.headers.range ? String(req.headers.range) : "";
      const rangeMatch = /^bytes=(\d+)-(\d*)$/i.exec(rangeHeader);

      res.statusCode = 200;
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Length", String(buffer.length));

      if (rangeMatch) {
        const start = Number(rangeMatch[1]);
        const end = rangeMatch[2] ? Number(rangeMatch[2]) : buffer.length - 1;
        const chunk = buffer.subarray(start, end + 1);
        res.statusCode = 206;
        res.setHeader("Content-Range", `bytes ${start}-${end}/${buffer.length}`);
        res.setHeader("Content-Length", String(chunk.length));
        res.end(chunk);
        return true;
      }

      res.end(buffer);
      return true;
    }

    const upstreamHeaders = {
      "User-Agent": "hilal-updates-audio-fetch/1.0",
      Accept: "audio/mpeg,audio/*,*/*",
    };

    if (req.headers.range) {
      upstreamHeaders.Range = String(req.headers.range);
    }

    const upstream = await fetch(validatedUrl, {
      method: req.method,
      headers: upstreamHeaders,
      redirect: "follow",
    });

    res.statusCode = upstream.status;

    for (const headerName of ["content-type", "content-length", "accept-ranges", "content-range"]) {
      const value = upstream.headers.get(headerName);
      if (value) {
        res.setHeader(headerName, value);
      }
    }

    if (!upstream.headers.get("content-type")) {
      res.setHeader("Content-Type", "audio/mpeg");
    }

    if (req.method === "HEAD") {
      res.end();
      return true;
    }

    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.end(buffer);
  } catch (error) {
    sendError(res, error);
  }

  return true;
};

export const handleTestDropboxCredentials = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }

  try {
    const payload = await readRequestBody(req);
    const { resolveDropboxAccessToken } = await import("./dropbox-runtime.js");
    const accessToken = payload.useEnv
      ? await resolveDropboxAccessToken()
      : await resolveDropboxAccessToken(payload.accessToken);
    const result = await testDropboxCredentials(accessToken);
    sendJson(res, 200, result);
  } catch (error) {
    logApiError("test-dropbox-credentials", error);
    sendJson(res, 500, {
      success: false,
      message: "Dropbox credential test failed.",
    });
  }

  return true;
};

export const handleResetWorkspace = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }

  try {
    const result = await resetWorkspaceDataFiles();
    sendJson(res, 200, result);
  } catch (error) {
    sendError(res, error);
  }

  return true;
};

const API_ROUTES = [
  { path: "/api/health", handler: handleHealth },
  { path: "/api/delete-published-record", handler: handleDeletePublishedRecord },
  { path: "/api/local-publish", handler: handleLocalPublish },
  { path: "/api/publish-runtime", handler: handlePublishRuntime },
  { path: "/api/scan-masjid-site", handler: handleScanMasjidSite },
  { path: "/api/scan-mega-all", handler: handleScanMegaAll },
  { path: "/api/scan-mega", handler: handleScanMega },
  { path: "/api/mega-enrich", handler: handleMegaEnrich },
  { path: "/api/mega-repair", handler: handleMegaRepair },
  { path: "/api/mega-verify", handler: handleMegaVerify },
  { path: "/api/scan-live-masjid", handler: handleScanLiveMasjid },
  { path: "/api/embed-metadata", handler: handleEmbedMetadata },
  { path: "/api/proxy-audio", handler: handleProxyAudio },
  { path: "/api/test-dropbox-credentials", handler: handleTestDropboxCredentials },
  { path: "/api/reset-workspace", handler: handleResetWorkspace },
];

export const handleApiRequest = async (req, res) => {
  if (!verifyApiAuth(req, res)) {
    return true;
  }

  const pathname = getRequestUrl(req).pathname;
  const route = API_ROUTES.find((entry) => entry.path === pathname);

  if (!route) {
    return false;
  }

  const handled = await route.handler(req, res);
  if (!handled) {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  return true;
};

export const registerExpressApiRoutes = (app) => {
  for (const route of API_ROUTES) {
    app.all(route.path, async (req, res) => {
      const handled = await route.handler(req, res);
      if (!handled) {
        sendJson(res, 405, { ok: false, error: "Method not allowed" });
      }
    });
  }

  app.use("/api", (req, res) => {
    sendJson(res, 404, { ok: false, error: "API route not found" });
  });
};
