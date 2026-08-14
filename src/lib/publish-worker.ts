export const LOCAL_PUBLISH_WORKER_MESSAGE =
  "Publish API unreachable (got HTML/404 from the static site). Rebuild the frontend so it calls https://hilal-updates-production.up.railway.app, or set VITE_PUBLISH_API_BASE_URL to that Railway URL.";

export const readJsonSafely = async (response: Response) => {
  const text = await response.text();

  try {
    return {
      payload: JSON.parse(text) as Record<string, unknown>,
      text,
    };
  } catch {
    return {
      payload: null,
      text,
    };
  }
};

export const getPublishWorkerErrorMessage = ({
  response,
  text,
  fallback,
}: {
  response: Response;
  text: string;
  fallback: string;
}) => {
  const normalized = text.trim().toLowerCase();

  if (
    response.status === 404 ||
    normalized.startsWith("<!doctype") ||
    normalized.startsWith("<html")
  ) {
    return LOCAL_PUBLISH_WORKER_MESSAGE;
  }

  return text || fallback;
};
