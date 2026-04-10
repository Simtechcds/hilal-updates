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
