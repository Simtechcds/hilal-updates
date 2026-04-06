import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { executeLocalPublish } from "./worker/local-publish-service.js";
import { scanMegaSharedFolder } from "./worker/mega-scan-service.js";

const readRequestBody = async (request: NodeJS.ReadableStream) => {
  const chunks: Buffer[] = [];

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  const body = Buffer.concat(chunks).toString("utf8");
  return body ? JSON.parse(body) : {};
};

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
        const records = await executeLocalPublish({
          reviewItemId: payload.reviewItemId,
          metadata: payload.metadata,
          audioUrl: payload.audioUrl,
          destinations: payload.destinations,
          cloudDriveConfig: payload.cloudDriveConfig,
          podcastFeedConfig: payload.podcastFeedConfig,
          livePodcast: payload.livePodcast === true,
        });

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

export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    mode === "development" && localPublishBridge(),
    mode === "development" && megaScanBridge(),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
