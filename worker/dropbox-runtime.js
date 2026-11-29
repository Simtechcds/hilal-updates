/**
 * Dropbox Runtime Configuration
 * Reads Dropbox credentials from environment variables.
 * Env is loaded once at startup by load-env.js — no need to re-parse .env here.
 */

import { resolveDropboxAccessToken as resolveAccessToken } from "./dropbox-auth.js";
import { normalizeDropboxFolderPath } from "./dropbox-upload-service.js";

const readDropboxEnv = () => {
  // Prefer Dropbox NE (DNEXUS). Fall back to DROPBOX_* for older deploys.
  const appKey =
    process.env.DROPBOX_DNEXUS_APP_KEY ||
    process.env.DROPBOX_APP_KEY ||
    process.env.DROPBOX_API_KEY ||
    "";
  const appSecret = process.env.DROPBOX_DNEXUS_APP_SECRET || process.env.DROPBOX_APP_SECRET || "";
  const refreshToken =
    process.env.DROPBOX_DNEXUS_REFRESH_TOKEN || process.env.DROPBOX_REFRESH_TOKEN || "";
  const legacyAccessToken = process.env.DROPBOX_ACCESS_TOKEN || "";

  return {
    appKey,
    appSecret,
    refreshToken,
    legacyAccessToken,
    uploadFolder:
      normalizeDropboxFolderPath(
        process.env.DROPBOX_UPLOAD_FOLDER_HILAL || process.env.DROPBOX_UPLOAD_FOLDER,
      ) || "/iHilal",
    shareUrl: (process.env.DROPBOX_SHARE_URL || "").trim(),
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
