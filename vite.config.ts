import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { executeLocalPublish } from "./worker/local-publish-service.js";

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

export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), mode === "development" && componentTagger(), mode === "development" && localPublishBridge()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
