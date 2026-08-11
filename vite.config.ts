import { defineConfig, loadEnv, type PluginOption } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// Inlined from src/lib/api-client.ts to avoid @/ alias resolution in vite.config
const DEFAULT_PRODUCTION_API_BASE_URL = "https://hilal-updates-production.up.railway.app";

export default defineConfig(async ({ mode }) => {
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

  // Only load the API server plugin in dev (avoid bundling worker imports in production build)
  let apiPlugin: PluginOption = null;
  if (mode === "development") {
    try {
      const pluginPath = "./worker/api-plugin.mjs";
      const mod = await (Function('p', 'return import(p)')(pluginPath));
      apiPlugin = mod.createApiServerPlugin();
    } catch {
      // Plugin not available during production build — this is expected
    }
  }

  return {
    server: {
      host: "::",
      port: 8080,
    },
    plugins: [
      react(),
      mode === "development" && componentTagger(),
      apiPlugin,
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("node_modules")) {
              // Keep Radix out of the React core chunk so Login can load without dialog/select weight.
              if (id.includes("@radix-ui")) {
                return "vendor-radix";
              }
              if (
                id.includes("node_modules/react-dom") ||
                id.includes("node_modules/react-router") ||
                id.includes("node_modules/scheduler") ||
                /node_modules[/\\]react[/\\]/.test(id)
              ) {
                return "vendor-framework";
              }
              if (id.includes("lucide-react") || id.includes("sonner") || id.includes("class-variance-authority")) {
                return "vendor-icons-ui";
              }
              if (id.includes("@tanstack")) {
                return "vendor-tanstack";
              }
            }
          },
        },
      },
    },
    define: Object.keys(envDefines).length > 0 ? envDefines : undefined,
  };
});
