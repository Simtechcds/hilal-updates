import { verifyApiAuth } from "./api-auth.mjs";
import { sendJson, getRequestUrl } from "./api-utils.mjs";

import {
  handleScanMegaAll,
  handleScanMega,
  handleMegaConnect,
  handleMegaEnrich,
  handleMegaManifest,
  handleMegaRefresh,
  handleMegaRepair,
  handleMegaSession,
  handleMegaSessionExport,
  handleMegaVerify,
} from "./routes/mega-routes.mjs";

import {
  handleDeletePublishedRecord,
  handleLocalPublish,
  handlePublishRuntime,
  handleTestDropboxCredentials,
} from "./routes/publish-routes.mjs";

import {
  handleProxyAudio,
  handleEmbedMetadata,
  handleScanMasjidSite,
  handleScanLiveMasjid,
} from "./routes/audio-routes.mjs";

import {
  handleHealth,
  handleResetWorkspace,
} from "./routes/system-routes.mjs";

import { handleSourceScanCache, handleRssCatalogue } from "./routes/scan-cache-routes.mjs";
import {
  handleAutomationSchedule,
  handleAutomationScheduleConfirm,
  handleAutomationScheduleRequest,
} from "./routes/automation-schedule-routes.mjs";
import { handleEmailReport } from "./email-report.js";

import { handleTriggerAutoScan } from "./server-cron.js";
import {
  handleAutoPublishReview,
  handleAutoPublishReviewApprove,
  handleAutoPublishReviewRepublish,
  handleReplacePublished,
} from "./routes/auto-publish-review-routes.mjs";

const API_ROUTES = [
  { path: "/api/health", handler: handleHealth },
  { path: "/api/automation-schedule", handler: handleAutomationSchedule },
  { path: "/api/automation-schedule/request", handler: handleAutomationScheduleRequest },
  { path: "/api/automation-schedule/confirm", handler: handleAutomationScheduleConfirm },
  { path: "/api/email-report", handler: handleEmailReport },
  { path: "/api/source-scan-cache", handler: handleSourceScanCache },
  { path: "/api/rss-catalogue", handler: handleRssCatalogue },
  { path: "/api/delete-published-record", handler: handleDeletePublishedRecord },
  { path: "/api/local-publish", handler: handleLocalPublish },
  { path: "/api/publish-runtime", handler: handlePublishRuntime },
  { path: "/api/scan-masjid-site", handler: handleScanMasjidSite },
  { path: "/api/scan-mega-all", handler: handleScanMegaAll },
  { path: "/api/scan-mega", handler: handleScanMega },
  { path: "/api/mega-connect", handler: handleMegaConnect },
  { path: "/api/mega-enrich", handler: handleMegaEnrich },
  { path: "/api/mega-manifest", handler: handleMegaManifest },
  { path: "/api/mega-refresh", handler: handleMegaRefresh },
  { path: "/api/mega-session", handler: handleMegaSession },
  { path: "/api/mega-session-export", handler: handleMegaSessionExport },
  { path: "/api/mega-repair", handler: handleMegaRepair },
  { path: "/api/mega-verify", handler: handleMegaVerify },
  { path: "/api/scan-live-masjid", handler: handleScanLiveMasjid },
  { path: "/api/embed-metadata", handler: handleEmbedMetadata },
  { path: "/api/proxy-audio", handler: handleProxyAudio },
  { path: "/api/test-dropbox-credentials", handler: handleTestDropboxCredentials },
  { path: "/api/reset-workspace", handler: handleResetWorkspace },
  { path: "/api/trigger-auto-scan", handler: handleTriggerAutoScan },
  { path: "/api/auto-publish-review", handler: handleAutoPublishReview },
  { path: "/api/auto-publish-review/approve", handler: handleAutoPublishReviewApprove },
  { path: "/api/auto-publish-review/republish", handler: handleAutoPublishReviewRepublish },
  { path: "/api/replace-published", handler: handleReplacePublished },
];

export const handleApiRequest = async (req, res, ctx = {}) => {
  if (!verifyApiAuth(req, res)) {
    return true;
  }

  const pathname = getRequestUrl(req).pathname;
  const route = API_ROUTES.find((entry) => entry.path === pathname);

  if (!route) {
    return false;
  }

  const handled = await route.handler(req, res, ctx);
  if (!handled) {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  return true;
};

export const registerExpressApiRoutes = (app) => {
  for (const route of API_ROUTES) {
    app.all(route.path, async (req, res) => {
      const handled = await route.handler(req, res);
      if (!handled) {
        sendJson(res, 405, { ok: false, error: "Method not allowed" });
      }
    });
  }

  app.use("/api", (req, res) => {
    sendJson(res, 404, { ok: false, error: "API route not found" });
  });
};
