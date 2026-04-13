import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import fs from "node:fs/promises";
import { componentTagger } from "lovable-tagger";
import { readPublishBridgeRuntime, runPublishBridge } from "./worker/publish-bridge.js";
import { validateCaptivateRuntime } from "./worker/captivate/runtime.js";
import { embedMetadataIntoAudio } from "./worker/embed-metadata-service.js";
import { testDropboxCredentials } from "./worker/dropbox-upload-service.js";
import { getDropboxRuntimeConfig, validateDropboxRuntime } from "./worker/dropbox-runtime.js";
import { scanMegaSharedFolder } from "./worker/mega-scan-service.js";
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
        const candidatePaths = [payload?.jobFilePath, payload?.resultFilePath]
          .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
          .map((value) => path.resolve(rootDirectory, value));

        for (const candidatePath of candidatePaths) {
          if (!candidatePath.startsWith(rootDirectory)) {
            throw new Error("Refusing to delete a file outside the project directory.");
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
        const { scanMasjidSiteSource } = await import("./src/lib/audio-sources.ts");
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
        const { scanLiveMasjidSource } = await import("./src/lib/audio-sources.ts");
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

        // Extract metadata from fields
        const metadata = {
          title: fields.title?.[0],
          artist: fields.artist?.[0],
          album: fields.album?.[0],
          year: fields.year?.[0],
          genre: fields.genre?.[0],
          category: fields.category?.[0],
        };

        // Get audio file
        const audioFile = files.audio?.[0];
        if (!audioFile) {
          throw new Error("No audio file provided");
        }

        // Read audio buffer
        const fs = await import("fs");
        const audioBuffer = await fs.promises.readFile(audioFile.path);

        // Get artwork if provided
        let artworkBuffer = null;
        const artworkFile = files.artwork?.[0];
        if (artworkFile) {
          artworkBuffer = await fs.promises.readFile(artworkFile.path);
        }

        // Embed metadata
        const result = await embedMetadataIntoAudio(
          audioBuffer,
          metadata,
          artworkBuffer
        ) as EmbeddedAudioResult;

        // Clean up temp files
        await fs.promises.unlink(audioFile.path);
        if (artworkFile) {
          await fs.promises.unlink(artworkFile.path);
        }

        // Send the tagged audio file with bitrate info in headers
        res.statusCode = 200;
        res.setHeader("Content-Type", "audio/mpeg");
        res.setHeader("Content-Disposition", `attachment; filename="${metadata.title || 'audio'}.mp3"`);
        if (result.bitrate) {
          res.setHeader("X-Audio-Bitrate", result.bitrate.toString());
        }
        res.end(result.audioBuffer);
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
        const result = await testDropboxCredentials(payload.accessToken);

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
    mode === "development" && testDropboxCredentialsBridge(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
