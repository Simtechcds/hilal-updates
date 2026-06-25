import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import fs from "node:fs/promises";
import { componentTagger } from "lovable-tagger";
import { readPublishBridgeRuntime, runPublishBridge } from "./worker/publish-bridge.js";
import { validateCaptivateRuntime } from "./worker/captivate/runtime.js";
import { prepareAudioForOutput } from "./worker/prepare-audio-for-output.js";
import { loadArtworkBuffer } from "./worker/load-artwork-buffer.js";
import { fetchRemoteAudioBuffer } from "./worker/fetch-remote-audio.js";
import { parseMegaFileUrl } from "./worker/mega-shared-utils.js";
import {
  beginProgressStream,
  endProgressStreamWithAudio,
  endProgressStreamWithError,
  writePipelineProgress,
} from "./worker/audio-pipeline-progress.js";
import { testDropboxCredentials } from "./worker/dropbox-upload-service.js";
import { validateDropboxRuntime } from "./worker/dropbox-runtime.js";
import { scanMegaSharedFolder, scanMegaAccountFolders } from "./worker/mega-scan-service.js";
import { repairMegaFile, verifyMegaSharedFolders } from "./worker/mega-repair-service.js";
import { resetWorkspaceDataFiles } from "./worker/reset-workspace-data.js";
import { savePreparedAudio } from "./worker/prepared-audio-store.js";
import multiparty from "multiparty";

type ParsedMultipartForm = {
  fields: Record<string, string[]>;
  files: Record<string, multiparty.File[]>;
};

type EmbeddedAudioResult = {
  audioBuffer: Buffer;
  bitrate?: string;
};

const readRequestBody = async (request: NodeJS.ReadableStream) => {
  const chunks: Buffer[] = [];

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  const body = Buffer.concat(chunks).toString("utf8");
  return body ? JSON.parse(body) : {};
};

const deletePublishedRecordBridge = () => ({
  name: "delete-published-record-bridge",
  configureServer(server) {
    server.middlewares.use("/api/delete-published-record", async (req, res, next) => {
      if (req.method !== "POST") {
        next();
        return;
      }

      try {
        const payload = await readRequestBody(req);
        const rootDirectory = path.resolve(__dirname);
        const allowedRoots = [
          path.join(rootDirectory, "data", "publish-jobs"),
          path.join(rootDirectory, "data", "publish-results"),
        ];
        const rawValues = [payload?.jobFilePath, payload?.resultFilePath].filter(
          (value): value is string => typeof value === "string" && value.trim().length > 0,
        );

        for (const value of rawValues) {
          // Stored job/result paths are always project-relative; reject absolute paths outright.
          if (path.isAbsolute(value)) {
            throw new Error("Refusing to delete an absolute path.");
          }

          const candidatePath = path.resolve(rootDirectory, value);
          const isContained = allowedRoots.some((root) => {
            const relative = path.relative(root, candidatePath);
            return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
          });

          if (!isContained) {
            throw new Error("Refusing to delete a file outside the publish data directories.");
          }

          await fs.rm(candidatePath, { force: true });
        }

        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true }));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });
  },
});

const localPublishBridge = () => ({
  name: "local-publish-bridge",
  configureServer(server) {
    server.middlewares.use("/api/local-publish", async (req, res, next) => {
      if (req.method !== "POST") {
        next();
        return;
      }

      try {
        const payload = await readRequestBody(req);
        const records = await runPublishBridge(payload);

        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, records }));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });
  },
});

const publishRuntimeBridge = () => ({
  name: "publish-runtime-bridge",
  configureServer(server) {
    server.middlewares.use("/api/publish-runtime", async (req, res, next) => {
      if (req.method !== "GET") {
        next();
        return;
      }

      try {
        const requestUrl = new URL(req.url ?? "/api/publish-runtime", "http://127.0.0.1");
        const shouldValidate = requestUrl.searchParams.get("validate") === "1";
        const runtime = shouldValidate
          ? { 
              captivate: await validateCaptivateRuntime(),
              dropbox: validateDropboxRuntime(),
            }
          : { 
              ...await readPublishBridgeRuntime(),
              dropbox: validateDropboxRuntime(),
            };
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, ...runtime }));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });
  },
});

const masjidSiteScanBridge = () => ({
  name: "masjid-site-scan-bridge",
  configureServer(server) {
    server.middlewares.use("/api/scan-masjid-site", async (req, res, next) => {
      if (req.method !== "GET") {
        next();
        return;
      }

      try {
        const { scanMasjidSiteSource } = await import("./src/lib/audio-sources/masjid-site.ts");
        const summary = await scanMasjidSiteSource({ limit: 30 });
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, summary }));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });
  },
});

const megaScanBridge = () => ({
  name: "mega-scan-bridge",
  configureServer(server) {
    // Authenticated full-account scan — tries MEGAsync Uploads/[year]/*
    server.middlewares.use("/api/scan-mega-all", async (req, res, next) => {
      if (req.method !== "GET") { next(); return; }
      try {
        const requestUrl = new URL(req.url ?? "/api/scan-mega-all", "http://127.0.0.1");
        const limit = Number(requestUrl.searchParams.get("limit") ?? "100");
        const summary = await scanMegaAccountFolders({ limit });
        if (!summary) {
          res.statusCode = 503;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ ok: false, error: "Authenticated MEGA session not available." }));
          return;
        }
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, summary }));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : String(error) }));
      }
    });

    // Per-folder share-URL scan (fallback / browser path)
    server.middlewares.use("/api/scan-mega", async (req, res, next) => {
      if (req.method !== "GET") {
        next();
        return;
      }

      try {
        const requestUrl = new URL(req.url ?? "/api/scan-mega", "http://127.0.0.1");
        const shareUrl = requestUrl.searchParams.get("shareUrl");
        const limit = Number(requestUrl.searchParams.get("limit") ?? "20");

        if (!shareUrl) {
          throw new Error("shareUrl query parameter is required.");
        }

        const summary = await scanMegaSharedFolder({ shareUrl, limit });
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, summary }));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });

    server.middlewares.use("/api/mega-repair", async (req, res, next) => {
      if (req.method !== "POST") {
        next();
        return;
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

        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, result }));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });

    server.middlewares.use("/api/mega-verify", async (req, res, next) => {
      if (req.method !== "GET") {
        next();
        return;
      }

      try {
        const requestUrl = new URL(req.url ?? "/api/mega-verify", "http://127.0.0.1");
        const limit = Number(requestUrl.searchParams.get("limit") ?? "100");
        const folderLinksParam = requestUrl.searchParams.get("folderLinks");
        const folderLinks = folderLinksParam ? JSON.parse(folderLinksParam) : undefined;
        const report = await verifyMegaSharedFolders({ folderLinks, limit });

        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, report }));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });
  },
});

const liveMasjidScanBridge = () => ({
  name: "live-masjid-scan-bridge",
  configureServer(server) {
    server.middlewares.use("/api/scan-live-masjid", async (req, res, next) => {
      if (req.method !== "GET") {
        next();
        return;
      }

      try {
        const requestUrl = new URL(req.url ?? "/api/scan-live-masjid", "http://127.0.0.1");
        const limit = Number(requestUrl.searchParams.get("limit") ?? "5");
        const { scanLiveMasjidSource } = await import("./src/lib/audio-sources/live-masjid.ts");
        const result = await scanLiveMasjidSource({ limit });

        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ ok: true, result }));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });
  },
});

const embedMetadataBridge = () => ({
  name: "embed-metadata-bridge",
  configureServer(server) {
    server.middlewares.use("/api/embed-metadata", async (req, res, next) => {
      if (req.method !== "POST") {
        next();
        return;
      }

      try {
        const form = new multiparty.Form();
        
        const { fields, files } = await new Promise<ParsedMultipartForm>((resolve, reject) => {
          form.parse(req, (err, fields, files) => {
            if (err) reject(err);
            else resolve({ fields, files });
          });
        });

        const wantsProgressStream = fields.stream?.[0] === "1";

        // Extract metadata from fields
        const metadata = {
          title: fields.title?.[0],
          artist: fields.artist?.[0],
          album: fields.album?.[0],
          year: fields.year?.[0],
          genre: fields.genre?.[0],
          category: fields.category?.[0],
        };

        const report = (event: {
          step: string;
          status?: string;
          message?: string;
          percent?: number;
        }) => {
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

        let audioBuffer: Buffer;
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

        const result = await prepareAudioForOutput(
          audioBuffer,
          metadata,
          artworkBuffer,
          { onProgress: report },
        ) as EmbeddedAudioResult;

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
          return;
        }

        // Legacy non-streaming response
        res.statusCode = 200;
        res.setHeader("Content-Type", "audio/mpeg");
        res.setHeader("Content-Disposition", `attachment; filename="${metadata.title || 'audio'}.mp3"`);
        if (result.bitrate) {
          res.setHeader("X-Audio-Bitrate", result.bitrate.toString());
        }
        res.end(result.audioBuffer);
      } catch (error) {
        if (res.headersSent) {
          endProgressStreamWithError(res, error);
          return;
        }

        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });
  },
});

const proxyAudioBridge = () => ({
  name: "proxy-audio-bridge",
  configureServer(server) {
    server.middlewares.use("/api/proxy-audio", async (req, res, next) => {
      if (req.method !== "GET" && req.method !== "HEAD") {
        next();
        return;
      }

      try {
        const requestUrl = new URL(req.url ?? "/api/proxy-audio", "http://127.0.0.1");
        const targetUrl = requestUrl.searchParams.get("url");

        if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
          throw new Error("url query parameter must be a valid http(s) address.");
        }

        if (parseMegaFileUrl(targetUrl)) {
          const buffer = await fetchRemoteAudioBuffer(targetUrl);

          if (req.method === "HEAD") {
            res.statusCode = 200;
            res.setHeader("Content-Type", "audio/mpeg");
            res.setHeader("Content-Length", String(buffer.length));
            res.setHeader("Accept-Ranges", "bytes");
            res.end();
            return;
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
            return;
          }

          res.end(buffer);
          return;
        }

        const upstreamHeaders: Record<string, string> = {
          "User-Agent": "hilal-updates-audio-fetch/1.0",
          Accept: "audio/mpeg,audio/*,*/*",
        };

        if (req.headers.range) {
          upstreamHeaders.Range = String(req.headers.range);
        }

        const upstream = await fetch(targetUrl, {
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
          return;
        }

        const buffer = Buffer.from(await upstream.arrayBuffer());
        res.end(buffer);
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });
  },
});

const testDropboxCredentialsBridge = () => ({
  name: "test-dropbox-credentials-bridge",
  configureServer(server) {
    server.middlewares.use("/api/test-dropbox-credentials", async (req, res, next) => {
      if (req.method !== "POST") {
        next();
        return;
      }

      try {
        const payload = await readRequestBody(req);
        const { resolveDropboxAccessToken } = await import("./worker/dropbox-runtime.js");
        const accessToken = payload.useEnv
          ? await resolveDropboxAccessToken()
          : await resolveDropboxAccessToken(payload.accessToken);
        const result = await testDropboxCredentials(accessToken);

        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(result));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            success: false,
            message: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });
  },
});

const resetWorkspaceBridge = () => ({
  name: "reset-workspace-bridge",
  configureServer(server) {
    server.middlewares.use("/api/reset-workspace", async (req, res, next) => {
      if (req.method !== "POST") {
        next();
        return;
      }

      try {
        const result = await resetWorkspaceDataFiles();

        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(result));
      } catch (error) {
        res.statusCode = 500;
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify({
            ok: false,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    });
  },
});

export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    mode === "development" && localPublishBridge(),
    mode === "development" && publishRuntimeBridge(),
    mode === "development" && deletePublishedRecordBridge(),
    mode === "development" && masjidSiteScanBridge(),
    mode === "development" && megaScanBridge(),
    mode === "development" && liveMasjidScanBridge(),
    mode === "development" && embedMetadataBridge(),
    mode === "development" && proxyAudioBridge(),
    mode === "development" && testDropboxCredentialsBridge(),
    mode === "development" && resetWorkspaceBridge(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
