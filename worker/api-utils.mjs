let errorSequence = 0;

export const getRequestUrl = (req) => new URL(req.url ?? "/", "http://127.0.0.1");

export const readRequestText = async (request) => {
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return Buffer.concat(chunks).toString("utf8");
};

export const readRequestBody = async (request) => {
  const body = await readRequestText(request);
  return body ? JSON.parse(body) : {};
};

export const sendJson = (res, statusCode, payload) => {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.end(JSON.stringify(payload));
};

export const logApiError = (context, error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[hilal-api] ${context}:`, message);
  if (error instanceof Error && error.stack) {
    console.error(error.stack);
  }
};

export const sendError = (res, error, statusCode = 500, context = "request failed") => {
  logApiError(context, error);

  const errorId = `err_${Date.now()}_${++errorSequence}`;
  const message = error instanceof Error ? error.message : String(error);
  sendJson(res, statusCode, {
    ok: false,
    error: "Request failed.",
    errorMessage: message,
    errorId,
  });
};
