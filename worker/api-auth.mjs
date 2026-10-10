import { sendJson } from "./api-utils.mjs";

// The approve link is opened from an email, so it cannot carry the API secret.
const PUBLIC_API_PATHS = new Set(["/api/health", "/api/automation-schedule/confirm"]);

const getConfiguredApiSecret = () => (process.env.API_SECRET ?? "").trim();

const extractBearerToken = (req) => {
  const authorization = req.headers?.authorization;
  if (typeof authorization === "string" && authorization.startsWith("Bearer ")) {
    return authorization.slice("Bearer ".length).trim();
  }

  return "";
};

const extractQueryToken = (req) => {
  try {
    const requestUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    return (requestUrl.searchParams.get("access_token") ?? "").trim();
  } catch {
    return "";
  }
};

export const isApiAuthRequired = () => Boolean(getConfiguredApiSecret());

export const verifyApiAuth = (req, res) => {
  const pathname = (() => {
    try {
      return new URL(req.url ?? "/", "http://127.0.0.1").pathname;
    } catch {
      return req.url ?? "";
    }
  })();

  if (PUBLIC_API_PATHS.has(pathname)) {
    return true;
  }

  const configuredSecret = getConfiguredApiSecret();
  if (!configuredSecret) {
    return true;
  }

  const providedToken = extractBearerToken(req) || extractQueryToken(req);
  if (providedToken && providedToken === configuredSecret) {
    return true;
  }

  sendJson(res, 401, { ok: false, error: "Unauthorized" });
  return false;
};
