import { sendError, sendJson } from "../api-utils.mjs";
import { resetWorkspaceDataFiles } from "../reset-workspace-data.js";

export const handleHealth = async (req, res) => {
  if (req.method !== "GET") return false;

  sendJson(res, 200, { ok: true, service: "hilal-updates-api" });
  return true;
};

export const handleResetWorkspace = async (req, res) => {
  if (req.method !== "POST") return false;

  try {
    const result = await resetWorkspaceDataFiles();
    sendJson(res, 200, result);
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
