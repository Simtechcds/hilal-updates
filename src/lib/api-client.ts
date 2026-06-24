const viteEnv =
  typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : undefined;

const configuredApiBaseUrl = (viteEnv?.VITE_PUBLISH_API_BASE_URL as string | undefined)?.trim();

export const getApiUrl = (path: string) => {
  if (!path.startsWith("/")) {
    return path;
  }

  const apiBaseUrl = configuredApiBaseUrl?.replace(/\/+$/, "") ?? "";
  return apiBaseUrl ? `${apiBaseUrl}${path}` : path;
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

  return getApiUrl(`/api/proxy-audio?url=${encodeURIComponent(audioUrl)}`);
};
