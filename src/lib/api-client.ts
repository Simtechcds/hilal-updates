const configuredApiBaseUrl = (import.meta.env.VITE_PUBLISH_API_BASE_URL as string | undefined)?.trim();

const normalizeBaseUrl = (value?: string) => {
  if (!value) {
    return "";
  }

  return value.replace(/\/+$/, "");
};

export const getApiUrl = (path: string) => {
  if (!path.startsWith("/")) {
    return path;
  }

  const apiBaseUrl = normalizeBaseUrl(configuredApiBaseUrl);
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
    } catch {
      return audioUrl;
    }
  }

  return getApiUrl(`/api/proxy-audio?url=${encodeURIComponent(audioUrl)}`);
};
