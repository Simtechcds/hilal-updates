import { handleApiRequest } from "./api-routes.mjs";

export const createApiServerPlugin = () => ({
  name: "hilal-api-server",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith("/api/")) {
        next();
        return;
      }

      // Pass Vite so scan routes can ssrLoadModule TypeScript sources
      // (native dynamic import fails on extensionless relative imports).
      const handled = await handleApiRequest(req, res, { vite: server });
      if (!handled) {
        next();
      }
    });
  },
});
