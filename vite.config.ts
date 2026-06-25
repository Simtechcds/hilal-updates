import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { createApiServerPlugin } from "./worker/api-plugin.mjs";
import { DEFAULT_PRODUCTION_API_BASE_URL } from "./src/lib/api-client";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  // Lovable secrets often use API_BASE_URL / API_SECRET (no VITE_ prefix allowed).
  // Bridge them into the client bundle at build time via `define`.
  const publishApiBaseUrl =
    env.VITE_PUBLISH_API_BASE_URL?.trim() ||
    process.env.API_BASE_URL?.trim() ||
    (mode === "production" ? DEFAULT_PRODUCTION_API_BASE_URL : "");

  const apiSecret =
    env.VITE_API_SECRET?.trim() || process.env.API_SECRET?.trim() || "";

  const envDefines: Record<string, string> = {};
  if (publishApiBaseUrl) {
    envDefines["import.meta.env.VITE_PUBLISH_API_BASE_URL"] = JSON.stringify(publishApiBaseUrl);
  }
  if (apiSecret) {
    envDefines["import.meta.env.VITE_API_SECRET"] = JSON.stringify(apiSecret);
  }

  return {
    server: {
      host: "::",
      port: 8080,
    },
    plugins: [
      react(),
      mode === "development" && componentTagger(),
      mode === "development" && createApiServerPlugin(),
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    define: Object.keys(envDefines).length > 0 ? envDefines : undefined,
  };
});
