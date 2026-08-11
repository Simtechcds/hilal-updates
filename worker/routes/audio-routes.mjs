import fs from "node:fs/promises";
import multiparty from "multiparty";
import { sendError, sendJson, getRequestUrl } from "../api-utils.mjs";
import { fetchRemoteAudioBuffer } from "../fetch-remote-audio.js";
import { parseMegaFileUrl } from "../mega-shared-utils.js";
import {
  beginProgressStream,
  endProgressStreamWithAudio,
  endProgressStreamWithError,
  writePipelineProgress,
} from "../audio-pipeline-progress.js";
import { loadArtworkBuffer } from "../load-artwork-buffer.js";
import { prepareAudioForOutput } from "../prepare-audio-for-output.js";
import { savePreparedAudio } from "../prepared-audio-store.js";
import { assertProxyAudioUrlAllowed } from "../proxy-audio-policy.mjs";

const megaAudioCache = new Map();

/** Load browser-shared TypeScript scan modules (Vite SSR in dev, native import under tsx). */
const loadSourceScanModule = async (viteModuleId, ctx) => {
  if (ctx?.vite?.ssrLoadModule) {
    return ctx.vite.ssrLoadModule(viteModuleId);
  }
  const relativeFromRoutes = `../../${viteModuleId.replace(/^\//, "")}`;
  return import(relativeFromRoutes);
};

// Short-lived cache for source audio downloads during dual processing.
// Same source URL is requested twice (Hilal + Khatani) within seconds.
const sourceAudioCache = new Map();
const SOURCE_AUDIO_CACHE_TTL_MS = 90_000; // 90 seconds

const getCachedSourceAudio = (url) => {
  const entry = sourceAudioCache.get(url);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > SOURCE_AUDIO_CACHE_TTL_MS) {
    sourceAudioCache.delete(url);
    return null;
  }
  return entry.buffer;
};

const setCachedSourceAudio = (url, buffer) => {
  sourceAudioCache.set(url, { buffer, timestamp: Date.now() });
  setTimeout(() => sourceAudioCache.delete(url), SOURCE_AUDIO_CACHE_TTL_MS);
};

export const handleProxyAudio = async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") return false;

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

    // Always advertise range support so the browser can seek
    if (!upstream.headers.get("accept-ranges")) {
      res.setHeader("Accept-Ranges", "bytes");
    }

    if (req.method === "HEAD") {
      res.end();
      return true;
    }

    // Stream the response body instead of buffering it all in memory
    if (upstream.body) {
      const reader = upstream.body.getReader();
      const pump = async () => {
        while (true) {
          const { done, value } = await reader.read();
          if (done) { res.end(); break; }
          res.write(Buffer.from(value));
        }
      };
      await pump();
    } else {
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.end(buffer);
    }
  } catch (error) {
    sendError(res, error);
  }

  return true;
};

export const handleEmbedMetadata = async (req, res) => {
  if (req.method !== "POST") return false;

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
      // Check if another request (dual processing) already downloaded this audio
      const cached = getCachedSourceAudio(remoteAudioUrl);
      if (cached) {
        report({
          step: "extract",
          status: "done",
          message: `Using cached source audio (${Math.round(cached.length / 1024 / 1024)} MB).`,
          percent: 40,
        });
        audioBuffer = cached;
      } else {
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
        // Cache for the parallel Khatani/Hilal request
        setCachedSourceAudio(remoteAudioUrl, audioBuffer);
      }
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

export const handleScanMasjidSite = async (req, res, ctx = {}) => {
  if (req.method !== "GET") return false;

  try {
    const requestUrl = getRequestUrl(req);
    const rawLimit = Number(requestUrl.searchParams.get("limit") ?? "30");
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 200) : 30;
    const { scanMasjidSiteSource } = await loadSourceScanModule(
      "/src/lib/audio-sources/masjid-site.ts",
      ctx,
    );
    const summary = await scanMasjidSiteSource({ limit });
    sendJson(res, 200, { ok: true, summary });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

export const handleScanLiveMasjid = async (req, res, ctx = {}) => {
  if (req.method !== "GET") return false;

  try {
    const requestUrl = getRequestUrl(req);
    const limit = Number(requestUrl.searchParams.get("limit") ?? "5");
    const { scanLiveMasjidSource } = await loadSourceScanModule(
      "/src/lib/audio-sources/live-masjid.ts",
      ctx,
    );
    const result = await scanLiveMasjidSource({ limit });
    sendJson(res, 200, { ok: true, result });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
