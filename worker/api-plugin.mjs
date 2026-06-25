import { handleApiRequest } from "./api-routes.mjs";

export const createApiServerPlugin = () => ({
  name: "hilal-api-server",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith("/api/")) {
        next();
        return;
      }

      const handled = await handleApiRequest(req, res);
      if (!handled) {
        next();
      }
    });
  },
});
