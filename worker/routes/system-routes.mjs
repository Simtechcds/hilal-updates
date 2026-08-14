import { sendError, sendJson } from "../api-utils.mjs";
import { resetWorkspaceDataFiles } from "../reset-workspace-data.js";

export const handleHealth = async (req, res) => {
  if (req.method !== "GET") return false;

  const checkVar = (key) => ({
    set: Boolean(process.env[key]),
    length: process.env[key]?.length ?? 0,
  });

  sendJson(res, 200, {
    ok: true,
    service: "hilal-updates-api",
    env: {
      GOOGLE_SHEET_ID:             checkVar("GOOGLE_SHEET_ID"),
      GOOGLE_SHEET_TAB_GID:        checkVar("GOOGLE_SHEET_TAB_GID"),
      GOOGLE_SERVICE_ACCOUNT_JSON: checkVar("GOOGLE_SERVICE_ACCOUNT_JSON"),
      GOOGLE_SERVICE_ACCOUNT_PATH: checkVar("GOOGLE_SERVICE_ACCOUNT_PATH"),
      CAPTIVATE_USER_ID:           checkVar("CAPTIVATE_USER_ID"),
      CAPTIVATE_API_KEY:           checkVar("CAPTIVATE_API_KEY"),
      CAPTIVATE_SHOW_ID_MAP:       checkVar("CAPTIVATE_SHOW_ID_MAP"),
      DROPBOX_APP_KEY:             checkVar("DROPBOX_APP_KEY"),
      DROPBOX_REFRESH_TOKEN:       checkVar("DROPBOX_REFRESH_TOKEN"),
      MEGA_EMAIL:                  checkVar("MEGA_EMAIL"),
      MEGA_PASSWORD:               checkVar("MEGA_PASSWORD"),
    },
  });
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
