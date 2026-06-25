import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { createApiServerPlugin } from "./worker/api-plugin.mjs";
import { DEFAULT_PRODUCTION_API_BASE_URL } from "./src/lib/api-client";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const publishApiBaseUrl =
    env.VITE_PUBLISH_API_BASE_URL?.trim() ||
    (mode === "production" ? DEFAULT_PRODUCTION_API_BASE_URL : "");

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
    define: publishApiBaseUrl
      ? {
          "import.meta.env.VITE_PUBLISH_API_BASE_URL": JSON.stringify(publishApiBaseUrl),
        }
      : undefined,
  };
});
