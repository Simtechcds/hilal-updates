import { fetchWithTimeout } from "./http.js";

const DROPBOX_TOKEN_URL = "https://api.dropboxapi.com/oauth2/token";
const REFRESH_BUFFER_MS = 60_000;

let cachedAccessToken = null;
let expiresAtMs = 0;

const readTokenPayload = async (response) => {
  const text = await response.text();

  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Dropbox token response was not JSON: ${text.slice(0, 200)}`);
  }
};

export const refreshDropboxAccessToken = async ({ appKey, appSecret, refreshToken }) => {
  if (!appKey || !appSecret || !refreshToken) {
    throw new Error("Dropbox refresh token flow requires app key, app secret, and refresh token.");
  }

  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: appKey,
    client_secret: appSecret,
  });

  const response = await fetchWithTimeout(DROPBOX_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  const payload = await readTokenPayload(response);

  if (!response.ok || !payload.access_token) {
    const detail = payload.error_description || payload.error || JSON.stringify(payload);
    throw new Error(`Dropbox token refresh failed (${response.status}): ${detail}`);
  }

  return {
    accessToken: payload.access_token,
    expiresIn: Number(payload.expires_in) || 14_400,
  };
};

export const resolveDropboxAccessToken = async ({
  appKey,
  appSecret,
  refreshToken,
  legacyAccessToken,
  overrideAccessToken,
}) => {
  const trimmedOverride = overrideAccessToken?.trim();
  if (trimmedOverride) {
    return trimmedOverride;
  }

  const trimmedLegacy = legacyAccessToken?.trim();
  const hasRefreshFlow = Boolean(appKey && appSecret && refreshToken);

  if (hasRefreshFlow) {
    if (cachedAccessToken && Date.now() < expiresAtMs - REFRESH_BUFFER_MS) {
      return cachedAccessToken;
    }

    const refreshed = await refreshDropboxAccessToken({ appKey, appSecret, refreshToken });
    cachedAccessToken = refreshed.accessToken;
    expiresAtMs = Date.now() + refreshed.expiresIn * 1000;
    return cachedAccessToken;
  }

  if (trimmedLegacy) {
    return trimmedLegacy;
  }

  throw new Error(
    "Dropbox is not configured. Add DROPBOX_REFRESH_TOKEN (with app key + secret) or DROPBOX_ACCESS_TOKEN to .env.",
  );
};

export const clearDropboxAccessTokenCache = () => {
  cachedAccessToken = null;
  expiresAtMs = 0;
};
