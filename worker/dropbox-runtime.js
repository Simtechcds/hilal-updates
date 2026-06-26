/**
 * Dropbox Runtime Configuration
 * Reads Dropbox credentials from environment variables
 */

import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { resolveDropboxAccessToken as resolveAccessToken } from "./dropbox-auth.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, "../.env");
const envLocalPath = path.resolve(__dirname, "../.env.local");

const reloadDropboxEnv = () => {
  dotenv.config({ path: envPath });
  dotenv.config({ path: envLocalPath, override: true });
};

const readDropboxEnv = () => {
  reloadDropboxEnv();

  const appKey = process.env.DROPBOX_APP_KEY || process.env.DROPBOX_API_KEY || "";
  const appSecret = process.env.DROPBOX_APP_SECRET || "";
  const refreshToken = process.env.DROPBOX_REFRESH_TOKEN || "";
  const legacyAccessToken = process.env.DROPBOX_ACCESS_TOKEN || "";

  return {
    appKey,
    appSecret,
    refreshToken,
    legacyAccessToken,
    uploadFolder: process.env.DROPBOX_UPLOAD_FOLDER_HILAL || process.env.DROPBOX_UPLOAD_FOLDER || "/iHilal",
    shareUrl: process.env.DROPBOX_SHARE_URL || "",
    usesRefreshToken: Boolean(appKey && appSecret && refreshToken),
    configured: Boolean(
      (appKey && appSecret && refreshToken) || legacyAccessToken,
    ),
  };
};

/**
 * Get Dropbox configuration from environment variables
 */
export function getDropboxRuntimeConfig() {
  const env = readDropboxEnv();

  return {
    appKey: env.appKey,
    appSecret: env.appSecret,
    refreshToken: env.refreshToken,
    accessToken: env.legacyAccessToken,
    uploadFolder: env.uploadFolder,
    shareUrl: env.shareUrl,
    usesRefreshToken: env.usesRefreshToken,
    configured: env.configured,
  };
}

/**
 * Resolve a short-lived Dropbox access token (refresh flow or legacy static token).
 */
export async function resolveDropboxAccessToken(overrideAccessToken) {
  const env = readDropboxEnv();

  return resolveAccessToken({
    appKey: env.appKey,
    appSecret: env.appSecret,
    refreshToken: env.refreshToken,
    legacyAccessToken: env.legacyAccessToken,
    overrideAccessToken,
  });
}

/**
 * Validate Dropbox runtime configuration
 */
export function validateDropboxRuntime() {
  const config = getDropboxRuntimeConfig();

  if (!config.configured) {
    return {
      configured: false,
      valid: false,
      usesRefreshToken: false,
      message: "Dropbox credentials not found in .env or .env.local",
    };
  }

  return {
    configured: true,
    valid: true,
    usesRefreshToken: config.usesRefreshToken,
    uploadFolder: config.uploadFolder,
    shareUrl: config.shareUrl,
    message: config.usesRefreshToken
      ? "Dropbox refresh token configured (access tokens auto-renew)"
      : "Dropbox static access token configured",
  };
}
