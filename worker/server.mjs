import "./load-env.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { registerExpressApiRoutes } from "./api-routes.mjs";
import { isApiAuthRequired } from "./api-auth.mjs";
import { startServerCron } from "./server-cron.js";
import { startDailyEmailClock } from "./email-report.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const distDirectory = path.join(projectRoot, "dist");
const port = Number(process.env.PORT ?? "3000");
const serveStatic = process.env.SERVE_STATIC !== "0";

const parseAllowedOrigins = () =>
  (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

const applyCors = (req, res, next) => {
  const allowedOrigins = parseAllowedOrigins();
  const requestOrigin = req.headers.origin;

  if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    res.setHeader("Access-Control-Allow-Origin", requestOrigin);
    res.setHeader("Vary", "Origin");
  }

  res.setHeader("Access-Control-Allow-Methods", "GET,POST,HEAD,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Range");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }

  next();
};

const app = express();
app.disable("x-powered-by");
app.use(applyCors);
registerExpressApiRoutes(app);

if (serveStatic) {
  app.use(express.static(distDirectory));

  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      next();
      return;
    }

    res.sendFile(path.join(distDirectory, "index.html"));
  });
}

app.listen(port, () => {
  console.log(`[hilal-api] listening on port ${port}`);
  console.log(`[hilal-api] static UI: ${serveStatic ? "enabled" : "disabled"}`);
  console.log(`[hilal-api] API auth: ${isApiAuthRequired() ? "enabled" : "disabled"}`);
  if (parseAllowedOrigins().length > 0) {
    console.log(`[hilal-api] CORS origins: ${parseAllowedOrigins().join(", ")}`);
  }

  // Start server-side cron scheduler
  startServerCron();
  startDailyEmailClock();
});
