export const LOCAL_PUBLISH_WORKER_MESSAGE =
  "Publishing and runtime tests need a publish backend. Use the local Vite publish worker during local development, or set VITE_PUBLISH_API_BASE_URL to a hosted backend when running on Lovable hosting.";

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
