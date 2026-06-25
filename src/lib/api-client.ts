const viteEnv =
  typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : undefined;

const configuredApiBaseUrl = (viteEnv?.VITE_PUBLISH_API_BASE_URL as string | undefined)?.trim();
const configuredApiSecret = (viteEnv?.VITE_API_SECRET as string | undefined)?.trim();

export const getApiUrl = (path: string) => {
  if (!path.startsWith("/")) {
    return path;
  }

  const apiBaseUrl = configuredApiBaseUrl?.replace(/\/+$/, "") ?? "";
  return apiBaseUrl ? `${apiBaseUrl}${path}` : path;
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
