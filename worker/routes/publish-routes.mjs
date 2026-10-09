import fs from "node:fs/promises";
import path from "node:path";
import { readRequestBody, sendError, sendJson, logApiError, getRequestUrl } from "../api-utils.mjs";
import { projectRoot } from "../load-env.js";
import { readPublishBridgeRuntime, runPublishBridge } from "../publish-bridge.js";
import { validateCaptivateRuntime } from "../captivate/runtime.js";
import { validateDropboxRuntime } from "../dropbox-runtime.js";
import { testDropboxCredentials } from "../dropbox-upload-service.js";
import { logPublishRecordsToSheet } from "../google-sheets-logger.js";
import { reportPublished } from "../email-report.js";
import { findPublishedEpisode } from "../published-catalogue.js";

export const handleDeletePublishedRecord = async (req, res) => {
  if (req.method !== "POST") return false;

  try {
    const payload = await readRequestBody(req);
    const allowedRoots = [
      path.join(projectRoot, "data", "publish-jobs"),
      path.join(projectRoot, "data", "publish-results"),
    ];
    const rawValues = [payload?.jobFilePath, payload?.resultFilePath].filter(
      (value) => typeof value === "string" && value.trim().length > 0,
    );

    for (const value of rawValues) {
      if (path.isAbsolute(value)) {
        throw new Error("Refusing to delete an absolute path.");
      }

      const candidatePath = path.resolve(projectRoot, value);
      const isContained = allowedRoots.some((root) => {
        const relative = path.relative(root, candidatePath);
        return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
      });

      if (!isContained) {
        throw new Error("Refusing to delete a file outside the publish data directories.");
      }

      await fs.rm(candidatePath, { force: true });
    }

    sendJson(res, 200, { ok: true });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

export const handleLocalPublish = async (req, res) => {
  if (req.method !== "POST") return false;

  try {
    const payload = await readRequestBody(req);
    if (payload?.destinations?.podcastEnabled) {
      const duplicate = await findPublishedEpisode({ ...payload.metadata, audioUrl: payload.audioUrl });
      if (duplicate) {
        sendJson(res, 409, {
          ok: false,
          error: `Already on Captivate as "${duplicate}". Nothing was uploaded. Reject this card to clear it.`,
        });
        return true;
      }
    }
    const records = await runPublishBridge(payload);

    // Log to Google Sheets (non-blocking — don't fail the publish if sheets fails)
    logPublishRecordsToSheet(records, {
      metadata: payload.metadata,
      audioUrl: payload.audioUrl,
      source: String(payload.reviewItemId).endsWith("-khatani") ? "Khatani" : "iHilal",
    }).catch((err) => console.error("[Sheets] Background log failed:", err.message));

    const published = (Array.isArray(records) ? records : [])
      .filter((record) => record?.status === "published" && record?.title)
      .map((record) => ({
        title: record.title,
        key: record.audioUrl || record.reviewItemId || record.title,
      }));
    reportPublished(published).catch((err) => console.error("[Email] Publish note failed:", err.message));

    sendJson(res, 200, { ok: true, records });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

export const handlePublishRuntime = async (req, res) => {
  if (req.method !== "GET") return false;

  try {
    const requestUrl = getRequestUrl(req);
    const shouldValidate = requestUrl.searchParams.get("validate") === "1";
    const runtime = shouldValidate
      ? {
          captivate: await validateCaptivateRuntime(),
          dropbox: validateDropboxRuntime(),
        }
      : {
          ...(await readPublishBridgeRuntime()),
          dropbox: validateDropboxRuntime(),
        };
    sendJson(res, 200, { ok: true, ...runtime });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};

export const handleTestDropboxCredentials = async (req, res) => {
  if (req.method !== "POST") return false;

  try {
    const payload = await readRequestBody(req);
    const { resolveDropboxAccessToken } = await import("../dropbox-runtime.js");
    const accessToken = payload.useEnv
      ? await resolveDropboxAccessToken()
      : await resolveDropboxAccessToken(payload.accessToken);
    const result = await testDropboxCredentials(accessToken);
    sendJson(res, 200, result);
  } catch (error) {
    logApiError("test-dropbox-credentials", error);
    sendJson(res, 500, {
      success: false,
      message: "Dropbox credential test failed.",
    });
  }
  return true;
};
