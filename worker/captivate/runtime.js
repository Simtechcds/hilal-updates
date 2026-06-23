import { fetchWithTimeout } from "../http.js";
import { readJson, resolveFromRoot } from "./shared.js";

const defaultConfigPath = resolveFromRoot("config", "captivate-publishing.json");
const CAPTIVATE_API_BASE_URL = "https://api.captivate.fm";

const getShowIdMap = () => {
  const rawValue = process.env.CAPTIVATE_SHOW_ID_MAP;

  if (!rawValue) {
    return {};
  }

  try {
    return JSON.parse(rawValue);
  } catch {
    return {};
  }
};

export const readCaptivateRuntime = async (configPath = defaultConfigPath) => {
  const config = await readJson(configPath);
  const userIdEnv = config.credentials?.userIdEnv ?? "CAPTIVATE_USER_ID";
  const apiKeyEnv = config.credentials?.apiKeyEnv ?? "CAPTIVATE_API_KEY";
  const userId = process.env[userIdEnv] ?? "";
  const apiKey = process.env[apiKeyEnv] ?? "";
  const showIdMap = getShowIdMap();

  return {
    config,
    credentials: {
      userId,
      apiKey,
      configured: Boolean(userId && apiKey),
      userIdEnv,
      apiKeyEnv,
    },
    showIdMap,
    livePublishReady: Boolean(userId && apiKey),
  };
};

export const getCaptivateRuntimeStatus = async (configPath = defaultConfigPath) => {
  const runtime = await readCaptivateRuntime(configPath);

  return {
    provider: runtime.config.provider,
    credentialsConfigured: runtime.credentials.configured,
    livePublishReady: runtime.livePublishReady,
    credentialEnvKeys: {
      userIdEnv: runtime.credentials.userIdEnv,
      apiKeyEnv: runtime.credentials.apiKeyEnv,
    },
    configuredShowRoutes: Object.keys(runtime.showIdMap),
    mode: runtime.livePublishReady ? "live-ready" : "dry-run",
  };
};

export const validateCaptivateRuntime = async (configPath = defaultConfigPath) => {
  const runtime = await readCaptivateRuntime(configPath);

  if (!runtime.credentials.configured) {
    return {
      ...await getCaptivateRuntimeStatus(configPath),
      credentialsValidated: false,
      showCount: 0,
      validationMessage: "Captivate server env is missing.",
    };
  }

  const authBody = new URLSearchParams({
    username: runtime.credentials.userId,
    token: runtime.credentials.apiKey,
  });

  const authResponse = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL}/authenticate/token`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
    },
    body: authBody,
  });

  if (!authResponse.ok) {
    return {
      ...await getCaptivateRuntimeStatus(configPath),
      credentialsValidated: false,
      showCount: 0,
      validationMessage: `Captivate authentication failed with status ${authResponse.status}.`,
    };
  }

  const authData = await authResponse.json();
  const token = authData?.user?.token;

  if (typeof token !== "string" || token.trim().length === 0) {
    return {
      ...await getCaptivateRuntimeStatus(configPath),
      credentialsValidated: false,
      showCount: 0,
      validationMessage: "Captivate authentication succeeded but no bearer token was returned.",
    };
  }

  const showsResponse = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL}/users/${runtime.credentials.userId}/shows`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!showsResponse.ok) {
    return {
      ...await getCaptivateRuntimeStatus(configPath),
      credentialsValidated: true,
      showCount: 0,
      validationMessage: `Captivate show lookup failed with status ${showsResponse.status}.`,
    };
  }

  const showsData = await showsResponse.json();
  const showCount = Array.isArray(showsData?.shows) ? showsData.shows.length : 0;

  return {
    ...await getCaptivateRuntimeStatus(configPath),
    credentialsValidated: true,
    showCount,
    validationMessage: `Captivate authentication succeeded and ${showCount} show${showCount === 1 ? "" : "s"} were found.`,
  };
};
