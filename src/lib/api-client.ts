const viteEnv =
  typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : undefined;

/** Public Railway API — not a secret; used when the static host has no /api routes. */
export const DEFAULT_PRODUCTION_API_BASE_URL =
  "https://hilal-updates-production.up.railway.app";

const configuredApiBaseUrl = (viteEnv?.VITE_PUBLISH_API_BASE_URL as string | undefined)?.trim();
const configuredApiSecret = (viteEnv?.VITE_API_SECRET as string | undefined)?.trim();

const isStaticFrontendHost = () => {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return (
    host === "updates.ihilal.durban" ||
    host.endsWith(".lovable.app") ||
    host.endsWith(".lovableproject.com")
  );
};

const resolveApiBaseUrl = () => {
  const explicit = configuredApiBaseUrl?.replace(/\/+$/, "") ?? "";
  if (explicit) {
    return explicit;
  }

  // Lovable / static hosts serve only index.html — always call Railway.
  if (viteEnv?.PROD || isStaticFrontendHost()) {
    return DEFAULT_PRODUCTION_API_BASE_URL;
  }

  return "";
};

export const getApiUrl = (path: string) => {
  if (!path.startsWith("/")) {
    return path;
  }

  const apiBaseUrl = resolveApiBaseUrl();
  return apiBaseUrl ? `${apiBaseUrl}${path}` : path;
};

export const readApiJson = async <T>(response: Response): Promise<T> => {
  const text = await response.text();
  const trimmed = text.trimStart();

  if (
    trimmed.startsWith("<!") ||
    trimmed.toLowerCase().startsWith("<html") ||
    trimmed.toLowerCase().startsWith("<!doctype")
  ) {
    throw new Error(
      "API returned HTML instead of JSON. The static site host has no /api routes — rebuild with the latest frontend or set VITE_PUBLISH_API_BASE_URL to your Railway API URL.",
    );
  }

  try {
    return JSON.parse(text) as T;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`Invalid JSON from API (HTTP ${response.status}).`);
    }

    throw error;
  }
};

export const getApiAuthHeaders = (): Record<string, string> => {
  if (!configuredApiSecret) {
    return {};
  }

  return {
    Authorization: `Bearer ${configuredApiSecret}`,
  };
};

export const appendApiAccessToken = (url: string) => {
  if (!configuredApiSecret) {
    return url;
  }

  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}access_token=${encodeURIComponent(configuredApiSecret)}`;
};

export const apiFetch = (path: string, init: RequestInit = {}) => {
  const headers = new Headers(init.headers);
  const authHeaders = getApiAuthHeaders();

  Object.entries(authHeaders).forEach(([key, value]) => {
    if (!headers.has(key)) {
      headers.set(key, value);
    }
  });

  return fetch(getApiUrl(path), {
    ...init,
    headers,
  });
};

/** Fetch helper with exponential backoff retry for network resilience. */
export const apiFetchWithRetry = async (
  path: string,
  init: RequestInit = {},
  maxRetries = 2,
): Promise<Response> => {
  let attempt = 0;
  while (attempt <= maxRetries) {
    try {
      const res = await apiFetch(path, init);
      if (res.ok || attempt === maxRetries) return res;
    } catch (err) {
      if (attempt === maxRetries) throw err;
    }
    attempt += 1;
    await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
  }
  return apiFetch(path, init);
};

/** Proxy cross-origin audio through the dev/publish API so playback and tagging work. */
export const getProxiedAudioUrl = (audioUrl?: string) => {
  if (!audioUrl) {
    return undefined;
  }

  if (typeof window !== "undefined") {
    try {
      const target = new URL(audioUrl, window.location.origin);
      if (target.origin === window.location.origin) {
        return audioUrl;
      }
    } catch (error) {
      if (viteEnv?.DEV) {
        console.warn("[getProxiedAudioUrl] Invalid URL, using proxy:", audioUrl, error);
      }
    }
  }

  return appendApiAccessToken(
    getApiUrl(`/api/proxy-audio?url=${encodeURIComponent(audioUrl)}`),
  );
};
