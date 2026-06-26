var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// worker/http.js
var fetchWithTimeout, AUDIO_FETCH_TIMEOUT_MS;
var init_http = __esm({
  "worker/http.js"() {
    fetchWithTimeout = async (url, options = {}, timeoutMs = 3e4) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        return await fetch(url, { ...options, signal: controller.signal });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          throw new Error(`Request to ${String(url)} timed out after ${Math.round(timeoutMs / 1e3)}s.`);
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    };
    AUDIO_FETCH_TIMEOUT_MS = 5 * 6e4;
  }
});

// worker/dropbox-auth.js
var DROPBOX_TOKEN_URL, REFRESH_BUFFER_MS, cachedAccessToken, expiresAtMs, readTokenPayload, refreshDropboxAccessToken, resolveDropboxAccessToken;
var init_dropbox_auth = __esm({
  "worker/dropbox-auth.js"() {
    init_http();
    DROPBOX_TOKEN_URL = "https://api.dropboxapi.com/oauth2/token";
    REFRESH_BUFFER_MS = 6e4;
    cachedAccessToken = null;
    expiresAtMs = 0;
    readTokenPayload = async (response) => {
      const text = await response.text();
      try {
        return JSON.parse(text);
      } catch {
        throw new Error(`Dropbox token response was not JSON: ${text.slice(0, 200)}`);
      }
    };
    refreshDropboxAccessToken = async ({ appKey, appSecret, refreshToken }) => {
      if (!appKey || !appSecret || !refreshToken) {
        throw new Error("Dropbox refresh token flow requires app key, app secret, and refresh token.");
      }
      const body = new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: appKey,
        client_secret: appSecret
      });
      const response = await fetchWithTimeout(DROPBOX_TOKEN_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body
      });
      const payload = await readTokenPayload(response);
      if (!response.ok || !payload.access_token) {
        const detail = payload.error_description || payload.error || JSON.stringify(payload);
        throw new Error(`Dropbox token refresh failed (${response.status}): ${detail}`);
      }
      return {
        accessToken: payload.access_token,
        expiresIn: Number(payload.expires_in) || 14400
      };
    };
    resolveDropboxAccessToken = async ({
      appKey,
      appSecret,
      refreshToken,
      legacyAccessToken,
      overrideAccessToken
    }) => {
      const trimmedOverride = overrideAccessToken?.trim();
      if (trimmedOverride) {
        return trimmedOverride;
      }
      const trimmedLegacy = legacyAccessToken?.trim();
      const hasRefreshFlow = Boolean(appKey && appSecret && refreshToken);
      if (hasRefreshFlow) {
        if (cachedAccessToken && Date.now() < expiresAtMs - REFRESH_BUFFER_MS) {
          return cachedAccessToken;
        }
        const refreshed = await refreshDropboxAccessToken({ appKey, appSecret, refreshToken });
        cachedAccessToken = refreshed.accessToken;
        expiresAtMs = Date.now() + refreshed.expiresIn * 1e3;
        return cachedAccessToken;
      }
      if (trimmedLegacy) {
        return trimmedLegacy;
      }
      throw new Error(
        "Dropbox is not configured. Add DROPBOX_REFRESH_TOKEN (with app key + secret) or DROPBOX_ACCESS_TOKEN to .env."
      );
    };
  }
});

// worker/dropbox-runtime.js
var dropbox_runtime_exports = {};
__export(dropbox_runtime_exports, {
  getDropboxRuntimeConfig: () => getDropboxRuntimeConfig,
  resolveDropboxAccessToken: () => resolveDropboxAccessToken2,
  validateDropboxRuntime: () => validateDropboxRuntime
});
import dotenv2 from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/dotenv/lib/main.js";
import path5 from "path";
import { fileURLToPath as fileURLToPath2 } from "url";
function getDropboxRuntimeConfig() {
  const env = readDropboxEnv();
  return {
    appKey: env.appKey,
    appSecret: env.appSecret,
    refreshToken: env.refreshToken,
    accessToken: env.legacyAccessToken,
    uploadFolder: env.uploadFolder,
    shareUrl: env.shareUrl,
    usesRefreshToken: env.usesRefreshToken,
    configured: env.configured
  };
}
async function resolveDropboxAccessToken2(overrideAccessToken) {
  const env = readDropboxEnv();
  return resolveDropboxAccessToken({
    appKey: env.appKey,
    appSecret: env.appSecret,
    refreshToken: env.refreshToken,
    legacyAccessToken: env.legacyAccessToken,
    overrideAccessToken
  });
}
function validateDropboxRuntime() {
  const config = getDropboxRuntimeConfig();
  if (!config.configured) {
    return {
      configured: false,
      valid: false,
      usesRefreshToken: false,
      message: "Dropbox credentials not found in .env or .env.local"
    };
  }
  return {
    configured: true,
    valid: true,
    usesRefreshToken: config.usesRefreshToken,
    uploadFolder: config.uploadFolder,
    shareUrl: config.shareUrl,
    message: config.usesRefreshToken ? "Dropbox refresh token configured (access tokens auto-renew)" : "Dropbox static access token configured"
  };
}
var __vite_injected_original_import_meta_url3, __filename2, __dirname3, envPath, envLocalPath, reloadDropboxEnv, readDropboxEnv;
var init_dropbox_runtime = __esm({
  "worker/dropbox-runtime.js"() {
    init_dropbox_auth();
    __vite_injected_original_import_meta_url3 = "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/worker/dropbox-runtime.js";
    __filename2 = fileURLToPath2(__vite_injected_original_import_meta_url3);
    __dirname3 = path5.dirname(__filename2);
    envPath = path5.resolve(__dirname3, "../.env");
    envLocalPath = path5.resolve(__dirname3, "../.env.local");
    reloadDropboxEnv = () => {
      dotenv2.config({ path: envPath });
      dotenv2.config({ path: envLocalPath, override: true });
    };
    readDropboxEnv = () => {
      reloadDropboxEnv();
      const appKey = process.env.DROPBOX_APP_KEY || process.env.DROPBOX_API_KEY || "";
      const appSecret = process.env.DROPBOX_APP_SECRET || "";
      const refreshToken = process.env.DROPBOX_REFRESH_TOKEN || "";
      const legacyAccessToken = process.env.DROPBOX_ACCESS_TOKEN || "";
      return {
        appKey,
        appSecret,
        refreshToken,
        legacyAccessToken,
        uploadFolder: process.env.DROPBOX_UPLOAD_FOLDER_HILAL || process.env.DROPBOX_UPLOAD_FOLDER || "/iHilal",
        shareUrl: process.env.DROPBOX_SHARE_URL || "",
        usesRefreshToken: Boolean(appKey && appSecret && refreshToken),
        configured: Boolean(
          appKey && appSecret && refreshToken || legacyAccessToken
        )
      };
    };
  }
});

// src/lib/api-client.ts
var viteEnv, DEFAULT_PRODUCTION_API_BASE_URL, configuredApiBaseUrl, configuredApiSecret, resolveApiBaseUrl, getApiUrl, readApiJson, getApiAuthHeaders, apiFetch;
var init_api_client = __esm({
  "src/lib/api-client.ts"() {
    viteEnv = typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : void 0;
    DEFAULT_PRODUCTION_API_BASE_URL = "https://hilal-updates-production.up.railway.app";
    configuredApiBaseUrl = viteEnv?.VITE_PUBLISH_API_BASE_URL?.trim();
    configuredApiSecret = viteEnv?.VITE_API_SECRET?.trim();
    resolveApiBaseUrl = () => {
      const explicit = configuredApiBaseUrl?.replace(/\/+$/, "") ?? "";
      if (explicit) {
        return explicit;
      }
      if (viteEnv?.PROD) {
        return DEFAULT_PRODUCTION_API_BASE_URL;
      }
      return "";
    };
    getApiUrl = (path15) => {
      if (!path15.startsWith("/")) {
        return path15;
      }
      const apiBaseUrl = resolveApiBaseUrl();
      return apiBaseUrl ? `${apiBaseUrl}${path15}` : path15;
    };
    readApiJson = async (response) => {
      const text = await response.text();
      const trimmed = text.trimStart();
      if (trimmed.startsWith("<!") || trimmed.toLowerCase().startsWith("<html") || trimmed.toLowerCase().startsWith("<!doctype")) {
        throw new Error(
          "API returned HTML instead of JSON. The static site host has no /api routes \u2014 rebuild with the latest frontend or set VITE_PUBLISH_API_BASE_URL to your Railway API URL."
        );
      }
      try {
        return JSON.parse(text);
      } catch (error) {
        if (error instanceof SyntaxError) {
          throw new Error(`Invalid JSON from API (HTTP ${response.status}).`);
        }
        throw error;
      }
    };
    getApiAuthHeaders = () => {
      if (!configuredApiSecret) {
        return {};
      }
      return {
        Authorization: `Bearer ${configuredApiSecret}`
      };
    };
    apiFetch = (path15, init = {}) => {
      const headers = new Headers(init.headers);
      const authHeaders = getApiAuthHeaders();
      Object.entries(authHeaders).forEach(([key, value]) => {
        if (!headers.has(key)) {
          headers.set(key, value);
        }
      });
      return fetch(getApiUrl(path15), {
        ...init,
        headers
      });
    };
  }
});

// src/lib/audio-sources/config.ts
var MASJID_SITE_SCAN_URL, LIVE_MASJID_SOURCE_CONFIG, MASJID_SITE_SOURCE_CONFIG, DEFAULT_SCAN_LIMIT, LIVE_MASJID_RSS_FEED_ITEMS, LIVE_MASJID_RSS_URL;
var init_config = __esm({
  "src/lib/audio-sources/config.ts"() {
    MASJID_SITE_SCAN_URL = "https://alhilal.co.za/2026.html";
    LIVE_MASJID_SOURCE_CONFIG = {
      name: "Live Masjid",
      slug: "ihilal",
      recordingsUrl: "https://www.livemasjid.com/ihilal",
      cdnBaseUrl: "https://cdn.livemasjid.com/ihilal",
      scanIntervalMinutes: 10
    };
    MASJID_SITE_SOURCE_CONFIG = {
      name: "Masjid Site",
      baseUrl: "https://alhilal.co.za",
      year: 2026,
      pages: [
        { label: "Fajr", slug: "fajr", pattern: "{year}{slug}.html" },
        { label: "Jumuah", slug: "jumuah", pattern: "{year}{slug}.html" },
        { label: "Nikah", slug: "nikahs", pattern: "{year}{slug}.html" },
        { label: "Special", slug: "special", pattern: "{year}{slug}.html" }
      ]
    };
    DEFAULT_SCAN_LIMIT = 5;
    LIVE_MASJID_RSS_FEED_ITEMS = 80;
    LIVE_MASJID_RSS_URL = `https://www.livemasjid.com/api/get_mountrecordings.php?mountname=${LIVE_MASJID_SOURCE_CONFIG.slug}&feeditems=${LIVE_MASJID_RSS_FEED_ITEMS}`;
  }
});

// src/lib/audio-sources/shared.ts
var isBrowserRuntime, defaultSourceFetcher, getUniqueMatches, createSourceScanSummary;
var init_shared = __esm({
  "src/lib/audio-sources/shared.ts"() {
    isBrowserRuntime = typeof globalThis.window !== "undefined";
    defaultSourceFetcher = async (input) => {
      const response = await fetch(input);
      return {
        ok: response.ok,
        status: response.status,
        text: () => response.text()
      };
    };
    getUniqueMatches = (pageContent, pattern) => Array.from(pageContent.matchAll(pattern)).map((match) => match[0].trim()).map((value) => value.replace(/\s+/g, "")).filter((value, index, values) => values.indexOf(value) === index);
    createSourceScanSummary = ({
      sourceName,
      provider,
      scanUrl,
      scannedAt,
      transport,
      status,
      message,
      items
    }) => ({
      sourceName,
      provider,
      scanUrl,
      scannedAt,
      transport,
      status,
      message,
      items
    });
  }
});

// src/lib/audio-sources/masjid-site.ts
var masjid_site_exports = {};
__export(masjid_site_exports, {
  scanMasjidSiteSource: () => scanMasjidSiteSource
});
function buildMasjidSitePageUrl(page, source = MASJID_SITE_SOURCE_CONFIG) {
  const fileName = page.pattern.replace("{year}", String(source.year)).replace("{slug}", page.slug);
  return `${source.baseUrl}/${fileName}`;
}
function extractIframeUrl(pageContent) {
  const match = pageContent.match(/<iframe[^>]+src="([^"]+)"/i);
  return match?.[1];
}
function extractMp3Urls(pageContent) {
  return getUniqueMatches(pageContent, /https?:\/\/[^\s"'`]+\.mp3/gi);
}
function extractMasjidSiteRecordedAt(audioUrl) {
  const fileName = audioUrl.split("/").pop() ?? audioUrl;
  const match = fileName.match(/(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s](\d{4})/);
  if (!match) {
    return void 0;
  }
  const [, day, monthValue, year] = match;
  const monthIndex = {
    january: 0,
    jan: 0,
    february: 1,
    feb: 1,
    march: 2,
    mar: 2,
    april: 3,
    apr: 3,
    may: 4,
    june: 5,
    jun: 5,
    july: 6,
    jul: 6,
    august: 7,
    aug: 7,
    september: 8,
    sep: 8,
    october: 9,
    oct: 9,
    november: 10,
    nov: 10,
    december: 11,
    dec: 11
  }[monthValue.toLowerCase()];
  if (monthIndex === void 0) {
    return void 0;
  }
  return new Date(Date.UTC(Number(year), monthIndex, Number(day))).toISOString().slice(0, 10);
}
function createMasjidSiteItem(page, audioUrl) {
  const fileName = audioUrl.split("/").pop() ?? audioUrl;
  return {
    id: audioUrl,
    title: `${page.label} \u2022 ${fileName}`,
    audioUrl,
    section: page.label,
    recordedAt: extractMasjidSiteRecordedAt(fileName)
  };
}
async function scanMasjidSiteSource({
  fetcher,
  limit = DEFAULT_SCAN_LIMIT
} = {}) {
  if (isBrowserRuntime) {
    try {
      const response = await apiFetch(`/api/scan-masjid-site?limit=${limit}`);
      const payload = await readApiJson(response);
      if (response.ok && payload.ok && payload.summary) {
        return payload.summary;
      }
      const apiError = payload.error?.trim();
      if (apiError) {
        throw new Error(apiError);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Live Masjid Site scan is unavailable because the server scan proxy could not be reached.";
      return createSourceScanSummary({
        sourceName: MASJID_SITE_SOURCE_CONFIG.name,
        provider: "masjid-site",
        scanUrl: MASJID_SITE_SCAN_URL,
        scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
        transport: "live",
        status: "error",
        message,
        items: []
      });
    }
    return createSourceScanSummary({
      sourceName: MASJID_SITE_SOURCE_CONFIG.name,
      provider: "masjid-site",
      scanUrl: MASJID_SITE_SCAN_URL,
      scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
      transport: "live",
      status: "error",
      message: "Masjid Site scan returned no data. Run npm run dev so /api/scan-masjid-site is available.",
      items: []
    });
  }
  const sourceFetcher = fetcher ?? defaultSourceFetcher;
  const items = [];
  const itemsBySection = /* @__PURE__ */ new Map();
  const seenAudioUrls = /* @__PURE__ */ new Set();
  for (const page of MASJID_SITE_SOURCE_CONFIG.pages) {
    const pageUrl = buildMasjidSitePageUrl(page, MASJID_SITE_SOURCE_CONFIG);
    const pageResponse = await sourceFetcher(pageUrl);
    if (!pageResponse.ok) {
      continue;
    }
    const pageContent = await pageResponse.text();
    const iframeUrl = extractIframeUrl(pageContent);
    if (!iframeUrl) {
      continue;
    }
    const iframeResponse = await sourceFetcher(iframeUrl);
    if (!iframeResponse.ok) {
      continue;
    }
    const iframeContent = await iframeResponse.text();
    const audioUrls = extractMp3Urls(iframeContent);
    for (const audioUrl of audioUrls) {
      const currentSectionCount = itemsBySection.get(page.label) ?? 0;
      if (currentSectionCount >= limit) {
        break;
      }
      if (seenAudioUrls.has(audioUrl)) {
        continue;
      }
      seenAudioUrls.add(audioUrl);
      items.push(createMasjidSiteItem(page, audioUrl));
      itemsBySection.set(page.label, currentSectionCount + 1);
    }
  }
  return createSourceScanSummary({
    sourceName: MASJID_SITE_SOURCE_CONFIG.name,
    provider: "masjid-site",
    scanUrl: MASJID_SITE_SCAN_URL,
    scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
    transport: "live",
    status: items.length > 0 ? "success" : "empty",
    message: items.length > 0 ? `Found ${items.length} audio link${items.length === 1 ? "" : "s"} by scanning Masjid Site pages and their iframe embeds.` : "Masjid Site pages responded, but no iframe audio links were detected.",
    items
  });
}
var init_masjid_site = __esm({
  "src/lib/audio-sources/masjid-site.ts"() {
    init_api_client();
    init_config();
    init_shared();
  }
});

// src/lib/audio-sources/live-masjid.ts
var live_masjid_exports = {};
__export(live_masjid_exports, {
  LIVE_MASJID_RSS_URL: () => LIVE_MASJID_RSS_URL,
  buildLiveMasjidAudioUrl: () => buildLiveMasjidAudioUrl,
  findNewLiveMasjidRecordings: () => findNewLiveMasjidRecordings,
  parseLiveMasjidRecordings: () => parseLiveMasjidRecordings,
  scanLiveMasjidSource: () => scanLiveMasjidSource
});
function buildLiveMasjidAudioUrl(recordedAt, source = LIVE_MASJID_SOURCE_CONFIG) {
  const [datePart, timePart] = recordedAt.trim().split(/\s+/);
  if (!datePart || !timePart) {
    throw new Error(`Invalid Live Masjid timestamp: ${recordedAt}`);
  }
  const [year, month, day] = datePart.split("-").map(Number);
  const weekday = weekdayFormatter.format(new Date(Date.UTC(year, month - 1, day)));
  const compactDate = datePart.split("-").join("");
  const compactTime = timePart.split(":").join("");
  const cdnBaseUrl = source.cdnBaseUrl.replace(/\/$/, "");
  return `${cdnBaseUrl}/${source.slug}-${compactDate}-${weekday}-${compactTime}.mp3`;
}
function parseLiveMasjidRecordedAt(recordedAt) {
  const normalizedRecordedAt = recordedAt.trim().replace(/\s+/, " ");
  const timestamp = Date.parse(`${normalizedRecordedAt.replace(" ", "T")}+02:00`);
  return {
    normalizedRecordedAt,
    timestamp: Number.isNaN(timestamp) ? 0 : timestamp
  };
}
function formatBytesToHumanReadable(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "Unknown";
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(2)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
function convertRssPubDateToRecordedAt(pubDate) {
  const match = pubDate.match(
    /(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s+(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})\s+(\d{2}:\d{2}:\d{2})(?:\s+[A-Z]{2,5})?/
  );
  if (!match) {
    return void 0;
  }
  const [, day, monthValue, year, time] = match;
  const monthIndex = {
    jan: 0,
    feb: 1,
    mar: 2,
    apr: 3,
    may: 4,
    jun: 5,
    jul: 6,
    aug: 7,
    sep: 8,
    oct: 9,
    nov: 10,
    dec: 11
  }[monthValue.toLowerCase()];
  if (monthIndex === void 0) {
    return void 0;
  }
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")} ${time}`;
}
function parseLiveMasjidRecordingsFromRss(feedContent, source = LIVE_MASJID_SOURCE_CONFIG) {
  const itemPattern = /<item\b[\s\S]*?<\/item>/g;
  const items = [];
  const seenAudioUrls = /* @__PURE__ */ new Set();
  for (const itemMatch of feedContent.matchAll(itemPattern)) {
    const itemContent = itemMatch[0];
    const enclosureUrl = itemContent.match(/<enclosure[^>]+url=['"]([^'"]+\.mp3)['"]/i)?.[1];
    const enclosureLength = Number(itemContent.match(/<enclosure[^>]+length=['"](\d+)['"]/i)?.[1] ?? "0");
    const pubDate = itemContent.match(/<pubDate>([^<]+)<\/pubDate>/i)?.[1]?.trim();
    if (!enclosureUrl || !pubDate) {
      continue;
    }
    const recordedAt = convertRssPubDateToRecordedAt(pubDate);
    if (!recordedAt || seenAudioUrls.has(enclosureUrl)) {
      continue;
    }
    seenAudioUrls.add(enclosureUrl);
    items.push({
      recordedAt,
      size: formatBytesToHumanReadable(enclosureLength),
      duration: "Unknown",
      audioUrl: enclosureUrl,
      dedupeKey: enclosureUrl
    });
  }
  return items.sort(
    (left, right) => parseLiveMasjidRecordedAt(right.recordedAt).timestamp - parseLiveMasjidRecordedAt(left.recordedAt).timestamp
  );
}
function parseLiveMasjidRecordings(pageContent, source = LIVE_MASJID_SOURCE_CONFIG) {
  const parsedRows = [];
  const seenAudioUrls = /* @__PURE__ */ new Set();
  for (const match of pageContent.matchAll(LIVE_MASJID_ROW_PATTERN)) {
    const recordedAt = match.groups?.recordedAt?.trim();
    const size = match.groups?.size?.replace(/\s+/g, " ").trim();
    const duration = match.groups?.duration?.trim();
    if (!recordedAt || !size || !duration) {
      continue;
    }
    const { normalizedRecordedAt, timestamp } = parseLiveMasjidRecordedAt(recordedAt);
    parsedRows.push({
      recordedAt: normalizedRecordedAt,
      timestamp,
      size,
      duration
    });
  }
  const items = [];
  for (const { recordedAt, size, duration } of parsedRows.sort((left, right) => right.timestamp - left.timestamp)) {
    const audioUrl = buildLiveMasjidAudioUrl(recordedAt, source);
    if (seenAudioUrls.has(audioUrl)) {
      continue;
    }
    seenAudioUrls.add(audioUrl);
    items.push({
      recordedAt,
      size,
      duration,
      audioUrl,
      dedupeKey: audioUrl
    });
  }
  return items;
}
function findNewLiveMasjidRecordings(pageContent, { knownAudioUrls, limit, source = LIVE_MASJID_SOURCE_CONFIG } = {}) {
  const knownAudioUrlSet = new Set(knownAudioUrls ?? []);
  const items = parseLiveMasjidRecordings(pageContent, source);
  const newItems = [];
  for (const item of items) {
    if (knownAudioUrlSet.has(item.audioUrl)) {
      return {
        items: newItems,
        stoppedOnKnownItem: true
      };
    }
    newItems.push(item);
    if (limit && newItems.length >= limit) {
      break;
    }
  }
  return {
    items: newItems,
    stoppedOnKnownItem: false
  };
}
async function fetchLiveMasjidFromRss(limit, source, knownAudioUrls, fetcher = defaultSourceFetcher) {
  const feedLimit = Math.max(limit, 25);
  const response = await fetcher(buildLiveMasjidRssUrl(feedLimit));
  if (!response.ok) {
    throw new Error(`Live Masjid RSS request failed with status ${response.status}`);
  }
  const pageContent = await response.text();
  const knownAudioUrlSet = new Set(knownAudioUrls ?? []);
  const latestItems = parseLiveMasjidRecordingsFromRss(pageContent, source);
  const newItems = latestItems.filter((item) => !knownAudioUrlSet.has(item.audioUrl)).slice(0, limit);
  return {
    pageContent,
    scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
    transport: "live",
    errorMessage: void 0,
    items: newItems,
    stoppedOnKnownItem: newItems.length < latestItems.length
  };
}
async function scanLiveMasjidSource({
  source = LIVE_MASJID_SOURCE_CONFIG,
  knownAudioUrls,
  limit,
  fetcher
} = {}) {
  const resolvedLimit = limit ?? DEFAULT_SCAN_LIMIT;
  if (isBrowserRuntime) {
    try {
      const response = await apiFetch(`/api/scan-live-masjid?limit=${resolvedLimit}`);
      const payload = await readApiJson(response);
      if (!response.ok || !payload.ok || !payload.result) {
        throw new Error(payload.error || "Unable to scan Live Masjid. Run npm run dev so /api/scan-live-masjid is available.");
      }
      return payload.result;
    } catch (error) {
      return createScanFailure(error);
    }
  }
  try {
    return await fetchLiveMasjidFromRss(resolvedLimit, source, knownAudioUrls, fetcher);
  } catch (error) {
    return createScanFailure(error);
  }
}
var LIVE_MASJID_ROW_PATTERN, weekdayFormatter, buildLiveMasjidRssUrl, createScanFailure;
var init_live_masjid = __esm({
  "src/lib/audio-sources/live-masjid.ts"() {
    init_config();
    init_api_client();
    init_shared();
    LIVE_MASJID_ROW_PATTERN = /(?<recordedAt>\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})\s*(?<size>\d+(?:\.\d+)?\s*(?:KB|MB|GB))\s*(?<duration>\d{2}:\d{2}:\d{2})/g;
    weekdayFormatter = new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      timeZone: "UTC"
    });
    buildLiveMasjidRssUrl = (limit) => `https://www.livemasjid.com/api/get_mountrecordings.php?mountname=${LIVE_MASJID_SOURCE_CONFIG.slug}&feeditems=${limit}`;
    createScanFailure = (error) => {
      const errorMessage = error instanceof Error ? error.message : "Live Masjid scan failed";
      return {
        pageContent: "",
        scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
        transport: "snapshot",
        errorMessage,
        items: [],
        stoppedOnKnownItem: false
      };
    };
  }
});

// vite.config.ts
import { defineConfig, loadEnv } from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/vite/dist/node/index.js";
import react from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/@vitejs/plugin-react-swc/index.js";
import path14 from "path";
import { componentTagger } from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/lovable-tagger/dist/index.js";

// worker/api-routes.mjs
import fs8 from "node:fs/promises";
import path13 from "node:path";
import multiparty from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/multiparty/index.js";

// worker/captivate/runtime.js
init_http();

// worker/captivate/shared.js
import dotenv from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/dotenv/lib/main.js";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
var __vite_injected_original_import_meta_url = "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/worker/captivate/shared.js";
var __filename = fileURLToPath(__vite_injected_original_import_meta_url);
var __dirname2 = path.dirname(__filename);
var projectRoot = path.resolve(__dirname2, "..", "..");
var resolveFromRoot = (...segments) => path.resolve(projectRoot, ...segments);
dotenv.config({ path: resolveFromRoot(".env.local") });
dotenv.config({ path: resolveFromRoot(".env") });
var readJson = async (filePath) => JSON.parse(await readFile(filePath, "utf8"));
var writeJson = async (filePath, value) => {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}
`, "utf8");
};
var normalizeValue = (value) => String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
var getTimestamp = () => (/* @__PURE__ */ new Date()).toISOString();
var getOutputResultPath = (jobId) => resolveFromRoot("data", "publish-results", `${jobId}.result.json`);
var createProviderEpisodeId = (jobId) => `captivate_${jobId}_${Date.now()}`;

// worker/captivate/runtime.js
var defaultConfigPath = resolveFromRoot("config", "captivate-publishing.json");
var CAPTIVATE_API_BASE_URL = "https://api.captivate.fm";
var getShowIdMap = () => {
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
var readCaptivateRuntime = async (configPath2 = defaultConfigPath) => {
  const config = await readJson(configPath2);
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
      apiKeyEnv
    },
    showIdMap,
    livePublishReady: Boolean(userId && apiKey)
  };
};
var getCaptivateRuntimeStatus = async (configPath2 = defaultConfigPath) => {
  const runtime = await readCaptivateRuntime(configPath2);
  return {
    provider: runtime.config.provider,
    credentialsConfigured: runtime.credentials.configured,
    livePublishReady: runtime.livePublishReady,
    credentialEnvKeys: {
      userIdEnv: runtime.credentials.userIdEnv,
      apiKeyEnv: runtime.credentials.apiKeyEnv
    },
    configuredShowRoutes: Object.keys(runtime.showIdMap),
    mode: runtime.livePublishReady ? "live-ready" : "dry-run"
  };
};
var validateCaptivateRuntime = async (configPath2 = defaultConfigPath) => {
  const runtime = await readCaptivateRuntime(configPath2);
  if (!runtime.credentials.configured) {
    return {
      ...await getCaptivateRuntimeStatus(configPath2),
      credentialsValidated: false,
      showCount: 0,
      validationMessage: "Captivate server env is missing."
    };
  }
  const authBody = new URLSearchParams({
    username: runtime.credentials.userId,
    token: runtime.credentials.apiKey
  });
  const authResponse = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL}/authenticate/token`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded"
    },
    body: authBody
  });
  if (!authResponse.ok) {
    return {
      ...await getCaptivateRuntimeStatus(configPath2),
      credentialsValidated: false,
      showCount: 0,
      validationMessage: `Captivate authentication failed with status ${authResponse.status}.`
    };
  }
  const authData = await authResponse.json();
  const token = authData?.user?.token;
  if (typeof token !== "string" || token.trim().length === 0) {
    return {
      ...await getCaptivateRuntimeStatus(configPath2),
      credentialsValidated: false,
      showCount: 0,
      validationMessage: "Captivate authentication succeeded but no bearer token was returned."
    };
  }
  const showsResponse = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL}/users/${runtime.credentials.userId}/shows`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  if (!showsResponse.ok) {
    return {
      ...await getCaptivateRuntimeStatus(configPath2),
      credentialsValidated: true,
      showCount: 0,
      validationMessage: `Captivate show lookup failed with status ${showsResponse.status}.`
    };
  }
  const showsData = await showsResponse.json();
  const showCount = Array.isArray(showsData?.shows) ? showsData.shows.length : 0;
  return {
    ...await getCaptivateRuntimeStatus(configPath2),
    credentialsValidated: true,
    showCount,
    validationMessage: `Captivate authentication succeeded and ${showCount} show${showCount === 1 ? "" : "s"} were found.`
  };
};

// worker/local-publish-service.js
import path10 from "node:path";
import fs6 from "node:fs/promises";

// worker/captivate/run.js
import path3 from "node:path";
import { pathToFileURL } from "node:url";

// worker/captivate/publisher.js
init_http();
import { createWriteStream } from "node:fs";
import { mkdtemp, readFile as readFile2, rm } from "node:fs/promises";
import os from "node:os";
import path2 from "node:path";
import { pipeline } from "node:stream/promises";
var CAPTIVATE_API_BASE_URL2 = "https://api.captivate.fm";
var buildPayload = ({ job, config, route, credentials }) => ({
  provider: config.provider,
  authentication: {
    userId: credentials.userId,
    apiKey: credentials.apiKey
  },
  feedUrl: route.feedUrl,
  defaults: config.defaults,
  sourceItem: job.sourceItem,
  metadata: {
    ...job.metadata,
    thumbnail: route.artwork ?? job.metadata.thumbnail ?? config.artwork?.fallback
  },
  publishing: job.publishing
});
var publishDryRun = ({ job, config, route, credentials }) => ({
  mode: "dry-run",
  request: buildPayload({ job, config, route, credentials }),
  response: {
    providerEpisodeId: createProviderEpisodeId(job.jobId),
    publishedAt: getTimestamp(),
    status: "simulated"
  }
});
var normalizeUrl = (value) => normalizeValue(String(value ?? "").replace(/\/+$/, ""));
var getShowIdFromMap = ({ route, showIdMap }) => {
  const mappedId = showIdMap?.[route.routeId] ?? showIdMap?.[route.feedUrl];
  return typeof mappedId === "string" && mappedId.trim().length > 0 ? mappedId.trim() : void 0;
};
var getFeedCandidates = (show) => [
  show?.feedUrl,
  show?.feed_url,
  show?.rssFeed,
  show?.rss_feed,
  show?.rss,
  show?.feed
].map((value) => String(value ?? "").trim()).filter(Boolean);
var resolveShowId = ({ route, shows, showIdMap }) => {
  const mappedShowId = getShowIdFromMap({ route, showIdMap });
  if (mappedShowId) {
    return mappedShowId;
  }
  const matchingShow = shows.find((show) => {
    const feedCandidates = getFeedCandidates(show);
    return feedCandidates.some((candidate) => normalizeUrl(candidate) === normalizeUrl(route.feedUrl));
  });
  const showId = matchingShow?.id ?? matchingShow?.showId ?? matchingShow?.shows_id;
  if (typeof showId === "string" && showId.trim().length > 0) {
    return showId.trim();
  }
  throw new Error(
    `Unable to resolve a Captivate show for route "${route.routeId}". Add CAPTIVATE_SHOW_ID_MAP with a route-to-show mapping if the feed URL does not match automatically.`
  );
};
var downloadAudioToTempFile = async (audioUrl) => {
  if (!audioUrl) {
    throw new Error("Audio URL is required for live Captivate publishing.");
  }
  const response = await fetchWithTimeout(audioUrl, {}, AUDIO_FETCH_TIMEOUT_MS);
  if (!response.ok || !response.body) {
    throw new Error(`Unable to download source audio (${response.status}).`);
  }
  const extensionFromUrl = path2.extname(new URL(audioUrl).pathname) || ".mp3";
  const tempDirectory = await mkdtemp(path2.join(os.tmpdir(), "hilal-captivate-"));
  const filePath = path2.join(tempDirectory, `episode${extensionFromUrl}`);
  await pipeline(response.body, createWriteStream(filePath));
  return {
    filePath,
    cleanup: () => rm(tempDirectory, { recursive: true, force: true })
  };
};
var resolveEpisodeAudioFile = async (job) => {
  const preparedAudioPath = job.sourceItem?.preparedAudioPath;
  if (preparedAudioPath && preparedAudioPath.trim().length > 0) {
    return {
      filePath: preparedAudioPath,
      cleanup: async () => {
      }
    };
  }
  return downloadAudioToTempFile(job.sourceItem.audioUrl);
};
var getPublishDate = (job) => {
  const sourceDate = job.approvedAt ?? job.createdAt ?? getTimestamp();
  return new Date(sourceDate).toISOString().slice(0, 10);
};
var getEpisodeNumber = (job) => {
  const sourceDate = new Date(job.approvedAt ?? job.createdAt ?? getTimestamp());
  return Number(sourceDate.toISOString().slice(0, 10).replaceAll("-", ""));
};
var parseCaptivateResponse = async (response) => {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return response.json();
  }
  return response.text();
};
var assertCaptivateResponse = async (response, message) => {
  const data = await parseCaptivateResponse(response);
  if (!response.ok) {
    const detail = typeof data === "string" ? data : JSON.stringify(data);
    throw new Error(`${message} (${response.status}): ${detail}`);
  }
  return data;
};
var authenticateCaptivate = async (credentials) => {
  const formData = new FormData();
  formData.append("username", credentials.userId);
  formData.append("token", credentials.apiKey);
  const response = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL2}/authenticate/token`, {
    method: "POST",
    body: formData
  });
  const data = await assertCaptivateResponse(response, "Captivate authentication failed");
  const token = data?.user?.token;
  if (typeof token !== "string" || token.trim().length === 0) {
    throw new Error("Captivate authentication did not return a bearer token.");
  }
  return token;
};
var getCaptivateShows = async ({ credentials, token }) => {
  const response = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL2}/users/${credentials.userId}/shows`, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
  const data = await assertCaptivateResponse(response, "Unable to load Captivate shows");
  return Array.isArray(data?.shows) ? data.shows : [];
};
var uploadCaptivateMedia = async ({ token, showId, filePath }) => {
  const audioBuffer = await readFile2(filePath);
  const formData = new FormData();
  formData.append(
    "file",
    new Blob([audioBuffer], { type: "audio/mpeg" }),
    path2.basename(filePath)
  );
  const response = await fetchWithTimeout(
    `${CAPTIVATE_API_BASE_URL2}/shows/${showId}/media`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`
      },
      body: formData
    },
    AUDIO_FETCH_TIMEOUT_MS
  );
  const data = await assertCaptivateResponse(response, "Captivate media upload failed");
  const mediaId = data?.media?.id;
  if (typeof mediaId !== "string" || mediaId.trim().length === 0) {
    throw new Error("Captivate media upload did not return a media id.");
  }
  return mediaId;
};
var createCaptivateEpisode = async ({ token, payload, showId, mediaId, job }) => {
  const formData = new FormData();
  formData.append("shows_id", showId);
  formData.append("title", payload.metadata.title);
  formData.append("itunes_title", payload.metadata.title);
  formData.append("media_id", mediaId);
  formData.append("date", getPublishDate(job));
  formData.append("episode_number", String(getEpisodeNumber(job)));
  formData.append("episode_type", "full");
  formData.append("shownotes", payload.metadata.notes || payload.metadata.title);
  formData.append("summary", payload.metadata.notes || payload.metadata.title);
  const episodeStatus = job.publishing?.episodeStatus ?? "draft";
  formData.append("status", episodeStatus.charAt(0).toUpperCase() + episodeStatus.slice(1));
  formData.append("author", payload.defaults.author ?? "");
  formData.append("explicit", String(Boolean(payload.defaults.explicit)));
  formData.append("link", payload.defaults.websiteUrl ?? "");
  if (payload.metadata.thumbnail) {
    formData.append("episode_art", payload.metadata.thumbnail);
  }
  const response = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL2}/episodes`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: formData
  });
  return assertCaptivateResponse(response, "Captivate episode creation failed");
};
var publishLive = async ({ job, config, route, credentials, showIdMap }) => {
  const payload = buildPayload({ job, config, route, credentials });
  const token = await authenticateCaptivate(credentials);
  const shows = await getCaptivateShows({ credentials, token });
  if (!Array.isArray(shows) || shows.length === 0) {
    throw new Error("Captivate returned no available shows for this account.");
  }
  const showId = resolveShowId({ route, shows, showIdMap });
  const { filePath, cleanup } = await resolveEpisodeAudioFile(job);
  try {
    const mediaId = await uploadCaptivateMedia({
      token,
      showId,
      filePath
    });
    const data = await createCaptivateEpisode({ token, payload, showId, mediaId, job });
    return {
      mode: "live",
      request: payload,
      response: {
        providerEpisodeId: data?.episode?.id ?? data?.id ?? createProviderEpisodeId(job.jobId),
        publishedAt: data?.episode?.created_at ?? data?.publishedAt ?? getTimestamp(),
        status: "published",
        raw: data
      }
    };
  } finally {
    await cleanup();
  }
};
var publishToCaptivate = async ({ job, config, route, credentials, live: live2, showIdMap }) => live2 ? publishLive({ job, config, route, credentials, showIdMap }) : publishDryRun({ job, config, route, credentials });

// worker/captivate/routing.js
var includesMatch = (candidates = [], value) => candidates.map(normalizeValue).includes(normalizeValue(value));
var routeMatches = (route, metadata) => {
  const album = metadata.album ?? metadata.category;
  const category = metadata.category ?? metadata.album;
  return includesMatch(route.match?.album, album) || includesMatch(route.match?.category, category);
};
var resolvePublishingRoute = ({ config, metadata }) => {
  const album = metadata.album ?? metadata.category;
  const category = metadata.category ?? metadata.album;
  const year = String(metadata.year ?? "");
  const specialRoute = config.specialRoutes?.find((route) => routeMatches(route, { album, category }));
  if (specialRoute) {
    return {
      routeId: specialRoute.id,
      feedUrl: specialRoute.feedUrl,
      artwork: specialRoute.artwork ?? config.artwork?.fallback,
      matchedBy: "specialRoute"
    };
  }
  const yearBasedRoute = config.yearBasedFeeds?.find(
    (route) => normalizeValue(route.album) === normalizeValue(album) || normalizeValue(route.category) === normalizeValue(category)
  );
  if (yearBasedRoute) {
    const yearFeedUrl = yearBasedRoute.feeds?.[year];
    if (!yearFeedUrl) {
      throw new Error(`No year-based Captivate feed configured for ${album || category} ${year}.`);
    }
    return {
      routeId: `${yearBasedRoute.group}-${year}`,
      feedUrl: yearFeedUrl,
      artwork: yearBasedRoute.artwork ?? config.artwork?.fallback,
      matchedBy: "yearBasedFeed"
    };
  }
  const feedRoute = config.feeds?.find((route) => routeMatches(route, { album, category }));
  if (feedRoute) {
    return {
      routeId: feedRoute.id,
      feedUrl: feedRoute.feedUrl,
      artwork: feedRoute.artwork ?? config.artwork?.fallback,
      matchedBy: "feed"
    };
  }
  throw new Error(`No Captivate feed mapping found for album "${album}" and category "${category}".`);
};

// worker/captivate/run.js
var __vite_injected_original_import_meta_url2 = "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/worker/captivate/run.js";
var args = process.argv.slice(2);
var live = args.includes("--live");
var jobArg = args.find((value) => value.startsWith("--job="));
var configArg = args.find((value) => value.startsWith("--config="));
var configPath = configArg ? resolveFromRoot(configArg.slice("--config=".length)) : resolveFromRoot("config", "captivate-publishing.json");
var jobPath = jobArg ? resolveFromRoot(jobArg.slice("--job=".length)) : resolveFromRoot("data", "publish-jobs", "example-approved-audio.json");
var redactPublishRequest = (request) => {
  if (!request || typeof request !== "object") {
    return request;
  }
  const { authentication, ...rest } = request;
  if (!authentication) {
    return rest;
  }
  return {
    ...rest,
    authentication: {
      userId: authentication.userId,
      apiKey: authentication.apiKey ? "[redacted]" : void 0
    }
  };
};
var createResultPayload = ({ job, route, publishResult, config, jobFilePath }) => ({
  jobId: job.jobId,
  status: publishResult.mode === "live" ? "published" : "dry-run",
  publishedAt: publishResult.response.publishedAt,
  provider: config.provider,
  feedUrl: route.feedUrl,
  routeId: route.routeId,
  matchedBy: route.matchedBy,
  sourceJobFile: path3.relative(resolveFromRoot(), jobFilePath).replaceAll("\\", "/"),
  episode: {
    providerEpisodeId: publishResult.response.providerEpisodeId,
    title: job.metadata.title,
    audioUrl: job.sourceItem.audioUrl,
    artworkUrl: route.artwork ?? job.metadata.thumbnail ?? config.artwork?.fallback
  },
  tagging: {
    title: job.metadata.title,
    artist: job.metadata.artist,
    album: job.metadata.album,
    category: job.metadata.category,
    year: job.metadata.year,
    genre: job.metadata.genre,
    thumbnail: route.artwork ?? job.metadata.thumbnail ?? config.artwork?.fallback
  },
  publishRequest: redactPublishRequest(publishResult.request),
  updatedAt: getTimestamp()
});
var runPublishJob = async ({
  jobPath: jobPath2,
  configPath: configPath2 = resolveFromRoot("config", "captivate-publishing.json"),
  live: live2 = false
}) => {
  const [runtime, job] = await Promise.all([readCaptivateRuntime(configPath2), readJson(jobPath2)]);
  const { config, credentials, showIdMap, livePublishReady } = runtime;
  if (!config.enabled) {
    throw new Error("Captivate publishing is disabled in config.");
  }
  const route = resolvePublishingRoute({ config, metadata: job.metadata });
  const publishResult = await publishToCaptivate({
    job,
    config,
    route,
    credentials,
    showIdMap,
    live: live2 && livePublishReady
  });
  const resultPayload = createResultPayload({
    job,
    route,
    publishResult,
    config,
    jobFilePath: jobPath2
  });
  const resultPath = getOutputResultPath(job.jobId);
  await writeJson(resultPath, resultPayload);
  return {
    mode: publishResult.mode,
    jobId: job.jobId,
    routeId: route.routeId,
    feedUrl: route.feedUrl,
    resultPath,
    resultPayload
  };
};
var run = async () => {
  const summary = await runPublishJob({ jobPath, configPath, live });
  console.log(
    JSON.stringify(
      {
        ok: true,
        mode: summary.mode,
        jobId: summary.jobId,
        routeId: summary.routeId,
        feedUrl: summary.feedUrl,
        resultPath: path3.relative(resolveFromRoot(), summary.resultPath).replaceAll("\\", "/")
      },
      null,
      2
    )
  );
};
var isDirectRun = process.argv[1] && pathToFileURL(process.argv[1]).href === __vite_injected_original_import_meta_url2;
if (isDirectRun) {
  run().catch((error) => {
    console.error(
      JSON.stringify(
        {
          ok: false,
          error: error instanceof Error ? error.message : String(error)
        },
        null,
        2
      )
    );
    process.exitCode = 1;
  });
}

// worker/dropbox-upload-service.js
import fs from "fs/promises";
init_http();
var DROPBOX_UPLOAD_URL = "https://content.dropboxapi.com/2/files/upload";
var DROPBOX_SHARE_URL = "https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings";
var DROPBOX_ACCOUNT_URL = "https://api.dropboxapi.com/2/users/get_current_account";
var DROPBOX_CREATE_FOLDER_URL = "https://api.dropboxapi.com/2/files/create_folder_v2";
var DROPBOX_GET_METADATA_URL = "https://api.dropboxapi.com/2/files/get_metadata";
async function ensureDropboxFolder({ accessToken, targetFolder }) {
  if (!targetFolder || targetFolder === "/") {
    return;
  }
  const metadataResponse = await fetchWithTimeout(DROPBOX_GET_METADATA_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      path: targetFolder
    })
  });
  if (metadataResponse.ok) {
    return;
  }
  if (metadataResponse.status !== 409) {
    const metadataError = await metadataResponse.text();
    throw new Error(`Dropbox folder lookup failed (${metadataResponse.status}): ${metadataError}`);
  }
  const createFolderResponse = await fetchWithTimeout(DROPBOX_CREATE_FOLDER_URL, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      path: targetFolder,
      autorename: false
    })
  });
  if (!createFolderResponse.ok) {
    const createFolderError = await createFolderResponse.text();
    throw new Error(`Dropbox folder creation failed (${createFolderResponse.status}): ${createFolderError}`);
  }
}
async function uploadToDropbox({ audioFilePath, accessToken, targetFolder, fileName }) {
  try {
    console.log(`[Dropbox Upload] Starting upload: ${fileName}`);
    const fileBuffer = await fs.readFile(audioFilePath);
    const fileSize = fileBuffer.length;
    const dropboxPath = `${targetFolder}/${fileName}`.replace(/\/+/g, "/");
    console.log(`[Dropbox Upload] File size: ${(fileSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`[Dropbox Upload] Target path: ${dropboxPath}`);
    await ensureDropboxFolder({ accessToken, targetFolder });
    const uploadResponse = await fetchWithTimeout(
      DROPBOX_UPLOAD_URL,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Dropbox-API-Arg": JSON.stringify({
            path: dropboxPath,
            mode: "add",
            autorename: true,
            mute: false
          }),
          "Content-Type": "application/octet-stream"
        },
        body: fileBuffer
      },
      AUDIO_FETCH_TIMEOUT_MS
    );
    if (!uploadResponse.ok) {
      const errorBody = await uploadResponse.text();
      throw new Error(`Dropbox upload failed (${uploadResponse.status}): ${errorBody}`);
    }
    const uploadResult = await uploadResponse.json();
    console.log("[Dropbox Upload] Upload complete");
    let fileShareLink = null;
    try {
      const shareResponse = await fetchWithTimeout(DROPBOX_SHARE_URL, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          path: uploadResult.path_display,
          settings: { requested_visibility: "public" }
        })
      });
      if (shareResponse.ok) {
        const shareResult = await shareResponse.json();
        fileShareLink = shareResult.url;
      }
    } catch (err) {
      console.warn("[Dropbox Upload] Could not create shared link:", err.message);
    }
    return {
      success: true,
      fileName: uploadResult.name,
      fileSize: uploadResult.size,
      fileShareLink,
      folderShareLink: null,
      uploadedAt: (/* @__PURE__ */ new Date()).toISOString(),
      targetFolder,
      locationVerified: true
    };
  } catch (error) {
    console.error("[Dropbox Upload] Error:", error);
    throw new Error(`Dropbox upload failed: ${error.message}`);
  }
}
async function testDropboxCredentials(accessToken) {
  try {
    const response = await fetchWithTimeout(DROPBOX_ACCOUNT_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`
      }
    });
    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Authentication failed (${response.status}): ${errorBody}`);
    }
    const account = await response.json();
    return {
      success: true,
      message: "Dropbox credentials are valid",
      accountInfo: {
        email: account.email,
        name: account.name?.display_name || "Unknown",
        available: true
      }
    };
  } catch (error) {
    return {
      success: false,
      message: `Dropbox authentication failed: ${error.message}`
    };
  }
}

// worker/audio-output-config.js
var AUDIO_OUTPUT_BITRATE_KBPS = 64;
var AUDIO_OUTPUT_SAMPLE_RATE = 44100;
var AUDIO_OUTPUT_CHANNELS = 2;
var AUDIO_OUTPUT_LABEL = `${AUDIO_OUTPUT_BITRATE_KBPS}kbps stereo @ ${AUDIO_OUTPUT_SAMPLE_RATE}Hz`;

// worker/embed-metadata-service.js
import NodeID3 from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/node-id3/index.js";
import sharp from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/sharp/lib/index.js";
import { parseBuffer } from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/music-metadata/lib/index.js";

// worker/strip-id3-tags.js
var ID3V2_HEADER_SIZE = 10;
var decodeSyncsafeSize = (bytes) => (bytes[0] & 127) << 21 | (bytes[1] & 127) << 14 | (bytes[2] & 127) << 7 | bytes[3] & 127;
var stripLeadingId3v2 = (buffer) => {
  let result = buffer;
  while (result.length >= ID3V2_HEADER_SIZE && result.subarray(0, 3).toString("ascii") === "ID3") {
    const tagSize = decodeSyncsafeSize(result.subarray(6, 10));
    const totalSize = ID3V2_HEADER_SIZE + tagSize;
    if (!Number.isFinite(tagSize) || totalSize <= 0 || totalSize > result.length) {
      break;
    }
    result = result.subarray(totalSize);
  }
  return result;
};
var stripId3v1Footer = (buffer) => {
  if (buffer.length < 128) {
    return buffer;
  }
  const footer = buffer.subarray(buffer.length - 128);
  if (footer.subarray(0, 3).toString("ascii") === "TAG") {
    return buffer.subarray(0, buffer.length - 128);
  }
  return buffer;
};
var stripAllId3Tags = (buffer) => stripId3v1Footer(stripLeadingId3v2(buffer));

// worker/embed-metadata-service.js
async function detectAudioBitrate(audioBuffer) {
  try {
    const metadata = await parseBuffer(audioBuffer, "audio/mpeg");
    const bitrate = metadata.format.bitrate;
    if (bitrate) {
      return Math.round(bitrate / 1e3);
    }
    return null;
  } catch (error) {
    console.warn("Failed to detect audio bitrate:", error);
    return null;
  }
}
async function embedMetadataIntoAudio(audioBuffer, metadata, artworkBuffer) {
  try {
    const detectedBitrate = await detectAudioBitrate(audioBuffer);
    const tags = {
      title: metadata.title || "Unknown Title",
      artist: metadata.artist || "Unknown Artist",
      album: metadata.album || "Unknown Album",
      year: metadata.year || (/* @__PURE__ */ new Date()).getFullYear().toString(),
      genre: metadata.genre || "Lecture",
      comment: {
        language: "eng",
        text: metadata.category ? `Category: ${metadata.category}` : ""
      }
    };
    if (artworkBuffer) {
      try {
        const jpegBuffer = await sharp(artworkBuffer).resize(600, 600, { fit: "cover" }).jpeg({ quality: 90 }).toBuffer();
        tags.image = {
          mime: "image/jpeg",
          type: {
            id: 3,
            // Front cover
            name: "front cover"
          },
          description: "Cover",
          imageBuffer: jpegBuffer
        };
      } catch (artworkError) {
        console.warn("Failed to process artwork:", artworkError);
      }
    }
    if (!audioBuffer || audioBuffer.length < 256) {
      throw new Error("Audio file is empty or too small to tag.");
    }
    const cleanAudioBuffer = stripAllId3Tags(audioBuffer);
    const taggedAudioBuffer = NodeID3.write(tags, cleanAudioBuffer);
    if (!Buffer.isBuffer(taggedAudioBuffer)) {
      throw taggedAudioBuffer instanceof Error ? taggedAudioBuffer : new Error("Failed to write ID3 tags to audio file");
    }
    return {
      audioBuffer: taggedAudioBuffer,
      bitrate: detectedBitrate
    };
  } catch (error) {
    console.error("Error embedding metadata:", error);
    throw new Error(`Failed to embed metadata: ${error.message}`);
  }
}

// worker/transcode-audio.js
import { randomUUID } from "node:crypto";
import fs2 from "node:fs/promises";
import os2 from "node:os";
import path4 from "node:path";
import ffmpeg from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/fluent-ffmpeg/index.js";
import ffmpegStatic from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/ffmpeg-static/index.js";
if (ffmpegStatic) {
  ffmpeg.setFfmpegPath(ffmpegStatic);
}
async function transcodeAudioBuffer(audioBuffer, {
  bitrateKbps = AUDIO_OUTPUT_BITRATE_KBPS,
  sampleRate = AUDIO_OUTPUT_SAMPLE_RATE,
  channels = AUDIO_OUTPUT_CHANNELS,
  onProgress
} = {}) {
  if (!ffmpegStatic) {
    throw new Error(
      "FFmpeg binary not found. Reinstall dependencies (ffmpeg-static) or install FFmpeg on your system."
    );
  }
  if (!audioBuffer || audioBuffer.length < 256) {
    throw new Error("Audio file is empty or too small to transcode.");
  }
  const tempDir = await fs2.mkdtemp(path4.join(os2.tmpdir(), "hilal-audio-"));
  const inputPath = path4.join(tempDir, `${randomUUID()}-in.mp3`);
  const outputPath = path4.join(tempDir, `${randomUUID()}-out.mp3`);
  try {
    await fs2.writeFile(inputPath, audioBuffer);
    await new Promise((resolve, reject) => {
      ffmpeg(inputPath).audioCodec("libmp3lame").audioBitrate(`${bitrateKbps}k`).audioFrequency(sampleRate).audioChannels(channels).format("mp3").outputOptions(["-map_metadata", "-1", "-write_id3v1", "0"]).on("progress", (progress) => {
        if (!onProgress || !Number.isFinite(progress.percent)) {
          return;
        }
        onProgress({
          step: "transcode",
          status: "active",
          message: `Transcoding to ${bitrateKbps}kbps stereo @ ${sampleRate}Hz\u2026 ${Math.round(progress.percent)}%`,
          percent: 45 + Math.min(30, progress.percent * 0.3)
        });
      }).on("end", () => resolve()).on("error", (error) => reject(error)).save(outputPath);
    });
    const outputBuffer = await fs2.readFile(outputPath);
    if (!outputBuffer || outputBuffer.length < 256) {
      throw new Error("Transcoding produced an empty output file.");
    }
    return outputBuffer;
  } finally {
    await fs2.rm(tempDir, { recursive: true, force: true }).catch(() => {
    });
  }
}

// worker/prepare-audio-for-output.js
async function prepareAudioForOutput(audioBuffer, metadata, artworkBuffer, { onProgress } = {}) {
  onProgress?.({
    step: "transcode",
    status: "active",
    message: `Transcoding to ${AUDIO_OUTPUT_BITRATE_KBPS}kbps stereo @ 44.1kHz\u2026`,
    percent: 45
  });
  const transcodedBuffer = await transcodeAudioBuffer(audioBuffer, { onProgress });
  onProgress?.({
    step: "transcode",
    status: "done",
    message: "Transcode complete.",
    percent: 75
  });
  onProgress?.({
    step: "metadata",
    status: "active",
    message: "Embedding title, artist, album, year, genre, and artwork into ID3 tags\u2026",
    percent: 80
  });
  const result = await embedMetadataIntoAudio(transcodedBuffer, metadata, artworkBuffer);
  onProgress?.({
    step: "metadata",
    status: "done",
    message: "ID3 metadata and artwork embedded.",
    percent: 92
  });
  return {
    ...result,
    bitrate: AUDIO_OUTPUT_BITRATE_KBPS
  };
}

// worker/local-publish-service.js
init_dropbox_runtime();

// worker/load-artwork-buffer.js
import fs3 from "node:fs/promises";
import path6 from "node:path";

// worker/category-thumbnail.js
var CATEGORY_THUMBNAIL_MAP = {
  jumuah: "01iHilalJumuah.webp",
  "morning program": "02iHilalMorning.webp",
  morning: "02iHilalMorning.webp",
  "special program": "03iHilalSpecial.webp",
  special: "03iHilalSpecial.webp",
  "nikah collection": "04iHilalNikah.webp",
  nikah: "04iHilalNikah.webp",
  shubguzari: "05iHilalShubguzari.webp",
  ramadaan: "06iHilalRamadaan.webp",
  ramadan: "06iHilalRamadaan.webp",
  taraweeh: "07iHilalTaraweeh.webp",
  "jalsa collection": "08iHilalJalsa.webp",
  jalsa: "08iHilalJalsa.webp",
  miscellaneous: "09iHilalMiscellaneous.webp"
};
var resolveCategoryThumbnailPath = (value) => {
  if (!value || typeof value !== "string") {
    return "/audio/iHilal_webp/09iHilalMiscellaneous.webp";
  }
  const normalized = value.toLowerCase().trim();
  if (CATEGORY_THUMBNAIL_MAP[normalized]) {
    return `/audio/iHilal_webp/${CATEGORY_THUMBNAIL_MAP[normalized]}`;
  }
  for (const [key, file] of Object.entries(CATEGORY_THUMBNAIL_MAP)) {
    if (normalized.includes(key)) {
      return `/audio/iHilal_webp/${file}`;
    }
  }
  return "/audio/iHilal_webp/09iHilalMiscellaneous.webp";
};

// worker/load-artwork-buffer.js
async function loadArtworkBuffer(thumbnailPath, { category, album } = {}) {
  const resolvedPath = thumbnailPath || resolveCategoryThumbnailPath(category || album || "miscellaneous");
  if (!resolvedPath || typeof resolvedPath !== "string") {
    return null;
  }
  try {
    const publicRoot = resolveFromRoot("public");
    const artworkPath = path6.resolve(publicRoot, resolvedPath.replace(/^\//, ""));
    const relative = path6.relative(publicRoot, artworkPath);
    if (relative.startsWith("..") || path6.isAbsolute(relative)) {
      console.warn("Refusing to load artwork outside the public directory:", resolvedPath);
      return null;
    }
    return await fs3.readFile(artworkPath);
  } catch (error) {
    console.warn(
      "Could not load artwork:",
      error instanceof Error ? error.message : String(error)
    );
    return null;
  }
}

// worker/fetch-remote-audio.js
init_http();

// worker/mega-shared-utils.js
import { File } from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/megajs/dist/main.node-es.mjs";

// worker/mega-auth.js
import { Storage } from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/megajs/dist/main.node-es.mjs";

// worker/mega-runtime.js
import dotenv3 from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/dotenv/lib/main.js";
import path7 from "path";
import { fileURLToPath as fileURLToPath3 } from "url";
var __vite_injected_original_import_meta_url4 = "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/worker/mega-runtime.js";
var __filename3 = fileURLToPath3(__vite_injected_original_import_meta_url4);
var __dirname4 = path7.dirname(__filename3);
dotenv3.config({ path: path7.resolve(__dirname4, "../.env") });
dotenv3.config({ path: path7.resolve(__dirname4, "../.env.local") });
function getMegaRuntimeConfig() {
  return {
    email: process.env.MEGA_EMAIL || "",
    password: process.env.MEGA_PASSWORD || "",
    uploadFolder: process.env.MEGA_UPLOAD_FOLDER || "/Masjid Audio Archive",
    shareUrl: process.env.MEGA_SHARE_URL || "",
    configured: Boolean(process.env.MEGA_EMAIL && process.env.MEGA_PASSWORD)
  };
}

// worker/mega-auth.js
var _session = null;
var _sessionPromise = null;
var getAuthenticatedStorage = async () => {
  const config = getMegaRuntimeConfig();
  if (!config.email || !config.password) return null;
  if (_session) return _session;
  if (!_sessionPromise) {
    _sessionPromise = new Storage({
      email: config.email,
      password: config.password
    }).ready.then((storage) => {
      _session = storage;
      console.log(`[MEGA] Authenticated session opened for ${config.email}`);
      return storage;
    }).catch((err) => {
      _sessionPromise = null;
      console.warn("[MEGA] Authenticated login failed:", err.message);
      throw err;
    });
  }
  return _sessionPromise;
};

// worker/mega-shared-utils.js
var MEGA_FOLDER_SHARE_URLS = [
  "https://mega.nz/folder/J4NWybLS#nW5-_7b4jkEXXireUdWcKQ",
  "https://mega.nz/folder/IgMihZDL#TwkEzJiz6yd-qxPyHn2jJg",
  "https://mega.nz/folder/Y4EHCD6B#NFTyCOtH0syyY1oISL7GGA",
  "https://mega.nz/folder/I0NHgajK#JHGoiVMW63egFSQ2i9uwzA",
  "https://mega.nz/folder/dtlnGapY#Gd4EnWxoV3XTN32waoMp6w"
];
var FOLDER_CACHE_TTL_MS = 5 * 60 * 1e3;
var folderCache = /* @__PURE__ */ new Map();
var patchMegaFolderRoot = (folder) => {
  const originalRequest = folder.api.request.bind(folder.api);
  folder.api.request = (req, cb) => originalRequest(req, (error, response) => {
    if (response && Array.isArray(response.f)) {
      const handles = new Set(response.f.map((node) => node.h));
      const rootNode = response.f.find((node) => node.t === 1 && node.p && !handles.has(node.p));
      if (rootNode?.k && rootNode.k.split(":")[0] !== rootNode.h) {
        rootNode.k = `${rootNode.h}:${rootNode.k}`;
      }
    }
    cb(error, response);
  });
};
var parseMegaFileUrl = (url) => {
  if (!url || typeof url !== "string") {
    return null;
  }
  const commaFormat = url.match(/mega\.nz\/file\/([^,#]+),([^#/?]+)#([^/?#]+)/i);
  if (commaFormat) {
    return {
      folderId: commaFormat[1],
      fileId: commaFormat[2],
      fileKey: commaFormat[3]
    };
  }
  return null;
};
var isMegaPublicFileUrl = (url) => {
  if (!url || typeof url !== "string") {
    return false;
  }
  if (parseMegaFileUrl(url)) {
    return true;
  }
  return /mega\.nz\/file\/[^#/?]+#/i.test(url) || /mega\.nz\/#!/i.test(url);
};
var findFolderShareUrl = (folderId) => MEGA_FOLDER_SHARE_URLS.find((shareUrl) => shareUrl.includes(`/folder/${folderId}#`));
var parseFolderIdFromShareUrl = (shareUrl) => {
  const match = shareUrl.match(/mega\.nz\/folder\/([^#/?]+)/i);
  return match?.[1] ?? null;
};
var loadMegaFolder = async (shareUrl) => {
  const cached = folderCache.get(shareUrl);
  if (cached && Date.now() - cached.loadedAt < FOLDER_CACHE_TTL_MS) {
    return cached.folder;
  }
  let folder;
  try {
    const storage = await getAuthenticatedStorage();
    if (storage) {
      const folderId = parseFolderIdFromShareUrl(shareUrl);
      const node = folderId ? storage.files?.[folderId] : null;
      if (node) {
        if (!node.children) {
          try {
            await node.loadAttributes();
          } catch {
          }
        }
        folder = node;
      } else {
        const fallback = Object.values(storage.files ?? {}).find(
          (f) => f && (f.directory || f.t === 1) && f.downloadId === folderId
        );
        if (fallback) {
          if (!fallback.children) {
            try {
              await fallback.loadAttributes();
            } catch {
            }
          }
          folder = fallback;
        } else {
          folder = File.fromURL(shareUrl);
          patchMegaFolderRoot(folder);
          await folder.loadAttributes();
        }
      }
    } else {
      folder = File.fromURL(shareUrl);
      patchMegaFolderRoot(folder);
      await folder.loadAttributes();
    }
  } catch {
    folder = File.fromURL(shareUrl);
    patchMegaFolderRoot(folder);
    await folder.loadAttributes();
  }
  folderCache.set(shareUrl, { folder, loadedAt: Date.now() });
  return folder;
};
var findMegaFileNode = (node, fileId) => {
  if (!node) {
    return null;
  }
  if (!node.children) {
    const downloadId = node.downloadId ?? [];
    return downloadId.includes(fileId) ? node : null;
  }
  for (const child of node.children) {
    const match = findMegaFileNode(child, fileId);
    if (match) {
      return match;
    }
  }
  return null;
};
var fetchMegaAudioBuffer = async (url, { onProgress } = {}) => {
  const parsed = parseMegaFileUrl(url);
  if (!parsed) {
    throw new Error("Invalid MEGA file URL.");
  }
  onProgress?.({
    step: "extract",
    status: "active",
    message: "Opening MEGA shared folder\u2026",
    percent: 14
  });
  const shareUrl = findFolderShareUrl(parsed.folderId);
  if (!shareUrl) {
    throw new Error(`No configured MEGA folder link for folder id "${parsed.folderId}".`);
  }
  const folder = await loadMegaFolder(shareUrl);
  onProgress?.({
    step: "extract",
    status: "active",
    message: "Locating audio file in MEGA folder\u2026",
    percent: 22
  });
  const fileNode = findMegaFileNode(folder, parsed.fileId);
  if (!fileNode) {
    throw new Error("MEGA file was not found in the configured shared folder.");
  }
  onProgress?.({
    step: "extract",
    status: "active",
    message: `Downloading ${fileNode.name ?? "audio"} from MEGA\u2026`,
    percent: 28
  });
  const buffer = await fileNode.downloadBuffer();
  if (!buffer || buffer.length < 256) {
    throw new Error("MEGA download returned an empty audio file.");
  }
  onProgress?.({
    step: "extract",
    status: "done",
    message: `Extracted ${Math.round(buffer.length / 1024 / 1024)} MB from MEGA.`,
    percent: 40
  });
  return buffer;
};
var fetchMegaFromPublicLink = async (url, { onProgress } = {}) => {
  onProgress?.({
    step: "extract",
    status: "active",
    message: "Downloading audio from MEGA link\u2026",
    percent: 18
  });
  const file = File.fromURL(url);
  await file.loadAttributes();
  const buffer = await file.downloadBuffer();
  if (!buffer || buffer.length < 256) {
    throw new Error("MEGA download returned an empty audio file.");
  }
  onProgress?.({
    step: "extract",
    status: "done",
    message: `Extracted ${Math.round(buffer.length / 1024 / 1024)} MB from MEGA.`,
    percent: 40
  });
  return buffer;
};

// worker/mega-repair-service.js
import { File as File2 } from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/megajs/dist/main.node-es.mjs";
import fs4 from "node:fs/promises";
import os3 from "node:os";
import path8 from "node:path";

// worker/mega-queue.js
var QUEUE_DELAY_MS = 1e4;
var MegaQueue = class {
  constructor(delayMs = QUEUE_DELAY_MS) {
    this.delayMs = delayMs;
    this.queue = [];
    this.isProcessing = false;
  }
  /**
   * Adds a task to the queue and returns a promise that resolves
   * when the task completes.
   * 
   * @param {Function} taskFn An async function to execute
   */
  add(taskFn) {
    return new Promise((resolve, reject) => {
      this.queue.push({
        taskFn,
        resolve,
        reject
      });
      this._processNext();
    });
  }
  async _processNext() {
    if (this.isProcessing || this.queue.length === 0) {
      return;
    }
    this.isProcessing = true;
    const { taskFn, resolve, reject } = this.queue.shift();
    try {
      const result = await taskFn();
      resolve(result);
    } catch (err) {
      reject(err);
    } finally {
      if (this.queue.length > 0) {
        console.log(`[MegaQueue] Waiting ${this.delayMs / 1e3} seconds before next task...`);
        await new Promise((r) => setTimeout(r, this.delayMs));
      }
      this.isProcessing = false;
      this._processNext();
    }
  }
};
var megaQueue = new MegaQueue();

// worker/mega-repair-service.js
var AUDIO_FILE_PATTERN = /\.(mp3|m4a|aac|wav|ogg)$/i;
var parseFolderIdFromShareUrl2 = (shareUrl) => {
  const match = shareUrl?.match(/mega\.nz\/folder\/([^#/?]+)/i);
  return match?.[1] ?? null;
};
var ensureChildren = async (node) => {
  if (node?.children?.length > 0) {
    return node;
  }
  try {
    await node?.loadAttributes();
  } catch {
  }
  return node;
};
var findYearFolder = async (storage, year = (/* @__PURE__ */ new Date()).getFullYear()) => {
  const root = storage.root;
  await ensureChildren(root);
  const uploadsFolder = root.children?.find(
    (child) => child.name && /megasync.{0,4}uploads?/i.test(child.name)
  );
  if (!uploadsFolder) {
    return null;
  }
  await ensureChildren(uploadsFolder);
  const yearFolder = uploadsFolder.children?.find((child) => child.name === String(year));
  if (!yearFolder) {
    return null;
  }
  await ensureChildren(yearFolder);
  return yearFolder;
};
var findProgrammeFolder = async (storage, section, year = (/* @__PURE__ */ new Date()).getFullYear()) => {
  const yearFolder = await findYearFolder(storage, year);
  if (!yearFolder) {
    return null;
  }
  const normalizedSection = String(section ?? "").trim().toLowerCase();
  const programmeFolder = (yearFolder.children ?? []).find((child) => {
    const name = String(child.name ?? "").toLowerCase();
    return name === normalizedSection || name.includes(normalizedSection);
  });
  if (!programmeFolder) {
    return null;
  }
  await ensureChildren(programmeFolder);
  return programmeFolder;
};
var findMegaFileNode2 = (node, fileId) => {
  if (!node || !fileId) {
    return null;
  }
  if (!node.children) {
    const downloadId = node.downloadId ?? [];
    return downloadId.includes(fileId) ? node : null;
  }
  for (const child of node.children) {
    const match = findMegaFileNode2(child, fileId);
    if (match) {
      return match;
    }
  }
  return null;
};
var collectAudioNodes = (node, folderNames = []) => {
  if (!node) {
    return [];
  }
  if (!node.children) {
    const hasAudio = AUDIO_FILE_PATTERN.test(node.name ?? "");
    const undisclosed = !node.name;
    return hasAudio || undisclosed ? [{ file: node, folderNames }] : [];
  }
  const nextNames = node.name ? [...folderNames, node.name] : folderNames;
  return node.children.flatMap((child) => collectAudioNodes(child, nextNames));
};
var inferFileName = ({ fileNode, folderNames, timestamp }) => {
  if (fileNode?.name) {
    return fileNode.name;
  }
  const folderDate = folderNames.slice().reverse().find((part) => /\d{1,2}[-\s][A-Za-z]{3,9}[-\s]\d{2,4}/.test(part));
  if (folderDate) {
    return `${folderDate.replace(/\s+/g, "-")}.mp3`;
  }
  if (timestamp) {
    const date = new Date(timestamp * 1e3).toISOString().slice(0, 10);
    return `mega-repaired-${date}.mp3`;
  }
  return `mega-repaired-${Date.now()}.mp3`;
};
var loadSharedFolder = async (shareUrl) => {
  const storage = await getAuthenticatedStorage().catch(() => null);
  const folderId = parseFolderIdFromShareUrl2(shareUrl);
  if (storage && folderId) {
    const accountNode = storage.files?.[folderId];
    if (accountNode) {
      await ensureChildren(accountNode);
      return accountNode;
    }
  }
  const folder = File2.fromURL(shareUrl);
  patchMegaFolderRoot(folder);
  await folder.loadAttributes();
  return folder;
};
var locateRepairTarget = async ({ shareUrl, section, audioUrl, megaFileId, timestamp }) => {
  const parsed = audioUrl ? parseMegaFileUrl(audioUrl) : null;
  const fileId = megaFileId ?? parsed?.fileId ?? null;
  const storage = await getAuthenticatedStorage().catch(() => null);
  if (storage && section) {
    const programmeFolder = await findProgrammeFolder(storage, section);
    if (programmeFolder) {
      if (fileId) {
        const match = findMegaFileNode2(programmeFolder, fileId);
        if (match) {
          return { fileNode: match, parentFolder: match.parent ?? programmeFolder, storage };
        }
      }
      const candidates = collectAudioNodes(programmeFolder);
      const timestampMatch2 = candidates.find(
        (entry) => timestamp != null && Number(entry.file.timestamp) === Number(timestamp)
      );
      if (timestampMatch2) {
        return {
          fileNode: timestampMatch2.file,
          parentFolder: timestampMatch2.file.parent ?? programmeFolder,
          storage,
          folderNames: timestampMatch2.folderNames
        };
      }
    }
  }
  const sharedFolder = await loadSharedFolder(shareUrl);
  if (fileId) {
    const match = findMegaFileNode2(sharedFolder, fileId);
    if (match) {
      return { fileNode: match, parentFolder: match.parent ?? sharedFolder, storage };
    }
  }
  const sharedCandidates = collectAudioNodes(sharedFolder);
  const timestampMatch = timestamp != null ? sharedCandidates.find(
    (entry) => Number(entry.file.timestamp) === Number(timestamp)
  ) : null;
  if (timestampMatch) {
    return {
      fileNode: timestampMatch.file,
      parentFolder: timestampMatch.file.parent ?? sharedFolder,
      storage,
      folderNames: timestampMatch.folderNames
    };
  }
  const undisclosed = sharedCandidates.find(
    (entry) => !entry.file.name && (timestamp == null || Number(entry.file.timestamp) === Number(timestamp))
  );
  if (undisclosed) {
    return {
      fileNode: undisclosed.file,
      parentFolder: undisclosed.file.parent ?? sharedFolder,
      storage,
      folderNames: undisclosed.folderNames
    };
  }
  throw new Error("Could not locate the MEGA file to repair.");
};
var repairMegaFile = async ({
  shareUrl,
  section,
  audioUrl,
  megaFileId,
  timestamp,
  dryRun = false
}) => {
  return megaQueue.add(async () => {
    if (!shareUrl) {
      throw new Error("shareUrl is required to repair a MEGA file.");
    }
    const storage = await getAuthenticatedStorage();
    if (!storage) {
      throw new Error("MEGA login is not configured. Add MEGA_EMAIL and MEGA_PASSWORD to .env.");
    }
    const target = await locateRepairTarget({ shareUrl, section, audioUrl, megaFileId, timestamp });
    const { fileNode, parentFolder, folderNames = [] } = target;
    const fileName = inferFileName({ fileNode, folderNames, timestamp: fileNode.timestamp });
    if (dryRun) {
      return {
        ok: true,
        dryRun: true,
        title: fileName,
        message: `Ready to repair as "${fileName}" in ${section ?? "MEGA folder"}.`
      };
    }
    console.log(`[MEGA Repair] Downloading undisclosed file for re-upload as ${fileName}`);
    const buffer = await fileNode.downloadBuffer();
    if (!buffer || buffer.length < 256) {
      throw new Error("MEGA repair download returned an empty file.");
    }
    const tempDir = await fs4.mkdtemp(path8.join(os3.tmpdir(), "mega-repair-"));
    const tempPath = path8.join(tempDir, fileName);
    try {
      await fs4.writeFile(tempPath, buffer);
      const uploadedFile = await parentFolder.upload(
        {
          name: fileName,
          size: buffer.length
        },
        buffer
      ).complete;
      try {
        await fileNode.delete(true);
      } catch (error) {
        console.warn("[MEGA Repair] Could not delete old node:", error instanceof Error ? error.message : error);
      }
      const repairedAudioUrl = await uploadedFile.link();
      return {
        ok: true,
        title: uploadedFile.name ?? fileName,
        audioUrl: repairedAudioUrl,
        size: buffer.length,
        section,
        message: `Repaired and re-uploaded "${uploadedFile.name ?? fileName}" to MEGA.`
      };
    } finally {
      await fs4.rm(tempDir, { recursive: true, force: true }).catch(() => void 0);
    }
  });
};
var tryRepairMegaFromUrl = async (audioUrl, options = {}) => {
  const parsed = parseMegaFileUrl(audioUrl);
  if (!parsed) {
    return null;
  }
  const shareUrl = MEGA_FOLDER_SHARE_URLS.find((url) => url.includes(`/folder/${parsed.folderId}#`));
  if (!shareUrl) {
    return null;
  }
  try {
    return await repairMegaFile({
      shareUrl,
      audioUrl,
      megaFileId: parsed.fileId,
      ...options
    });
  } catch (error) {
    console.warn("[MEGA Repair] Auto-repair failed:", error instanceof Error ? error.message : error);
    return null;
  }
};
var countSharedFolder = async (shareUrl, limit = 100) => {
  const folder = await loadSharedFolder(shareUrl);
  const entries = collectAudioNodes(folder);
  const needsRepair = entries.filter((entry) => !entry.file.name).length;
  return {
    total: Math.min(entries.length, limit),
    needsRepair
  };
};
var countAccountSection = async (storage, section, limit = 100) => {
  const programmeFolder = await findProgrammeFolder(storage, section);
  if (!programmeFolder) {
    return { total: 0, needsRepair: 0 };
  }
  const entries = collectAudioNodes(programmeFolder);
  const needsRepair = entries.filter((entry) => !entry.file.name).length;
  return {
    total: Math.min(entries.length, limit),
    needsRepair
  };
};
var verifyMegaSharedFolders = async ({
  folderLinks = MEGA_FOLDER_SHARE_URLS.map((shareUrl, index) => ({
    section: ["Morning", "Jumuah", "Shubguzari", "Special", "Jalsa"][index] ?? `Folder ${index + 1}`,
    shareUrl
  })),
  limit = 100
} = {}) => {
  const storage = await getAuthenticatedStorage().catch(() => null);
  const sections = await Promise.all(
    folderLinks.map(async ({ section, shareUrl }) => {
      const shared = await countSharedFolder(shareUrl, limit).catch((error) => ({
        total: 0,
        needsRepair: 0,
        error: error instanceof Error ? error.message : String(error)
      }));
      const account = storage ? await countAccountSection(storage, section, limit).catch(() => ({ total: 0, needsRepair: 0 })) : { total: 0, needsRepair: 0 };
      const sharedTotal = shared.total ?? 0;
      const accountTotal = account.total ?? 0;
      const sharedNeedsRepair = shared.needsRepair ?? 0;
      const accountNeedsRepair = account.needsRepair ?? 0;
      let status = "ok";
      if (shared.error) {
        status = "error";
      } else if (sharedNeedsRepair > 0 || accountNeedsRepair > 0) {
        status = "needs_repair";
      } else if (storage && Math.abs(sharedTotal - accountTotal) > 2) {
        status = "mismatch";
      }
      return {
        section,
        shareUrl,
        sharedCount: sharedTotal,
        accountCount: accountTotal,
        sharedNeedsRepair,
        accountNeedsRepair,
        status,
        error: shared.error,
        message: status === "ok" ? `Shared link matches account (${sharedTotal} files).` : status === "needs_repair" ? `${Math.max(sharedNeedsRepair, accountNeedsRepair)} undisclosed file(s) need repair.` : status === "mismatch" ? `Shared (${sharedTotal}) vs account (${accountTotal}) counts differ.` : shared.error ?? "Share folder could not be read."
      };
    })
  );
  const needsRepairCount = sections.reduce(
    (total, entry) => total + Math.max(entry.sharedNeedsRepair, entry.accountNeedsRepair),
    0
  );
  const mismatchCount = sections.filter((entry) => entry.status === "mismatch").length;
  const errorCount = sections.filter((entry) => entry.status === "error").length;
  return {
    ok: errorCount === 0,
    authenticated: Boolean(storage),
    needsRepairCount,
    mismatchCount,
    errorCount,
    sections,
    message: errorCount > 0 ? `${errorCount} folder(s) could not be verified.` : needsRepairCount > 0 ? `${needsRepairCount} undisclosed file(s) flagged for repair.` : mismatchCount > 0 ? `${mismatchCount} folder(s) have count mismatches.` : "All shared MEGA folders look in sync with the account."
  };
};

// worker/fetch-remote-audio.js
var isLikelyMp3Buffer = (buffer) => {
  if (!buffer || buffer.length < 256) {
    return false;
  }
  if (buffer[0] === 73 && buffer[1] === 68 && buffer[2] === 51) {
    return true;
  }
  return buffer[0] === 255 && (buffer[1] & 224) === 224;
};
var describeUnexpectedDownload = (buffer, contentType) => {
  const trimmed = buffer.slice(0, 64).toString("utf8").replace(/\s+/g, " ").trim();
  if (trimmed.startsWith("<!") || trimmed.toLowerCase().startsWith("<html")) {
    return "Server returned an HTML page instead of audio (link may be blocked or expired).";
  }
  if (contentType && !contentType.includes("audio") && !contentType.includes("octet-stream")) {
    return `Server returned ${contentType} instead of audio.`;
  }
  return "Downloaded file does not look like a valid MP3.";
};
var buildHttpFetchHeaders = (url) => {
  const headers = {
    "User-Agent": "hilal-updates-audio-fetch/1.0",
    Accept: "audio/mpeg,audio/*,*/*"
  };
  if (/alhilal\.co\.za/i.test(url)) {
    headers.Referer = "https://alhilal.co.za/";
  }
  if (/livemasjid\.com|cdn\.livemasjid\.com/i.test(url)) {
    headers.Referer = "https://www.livemasjid.com/";
  }
  return headers;
};
var fetchHttpAudioBuffer = async (url, { onProgress } = {}) => {
  onProgress?.({
    step: "extract",
    status: "active",
    message: "Downloading source audio\u2026",
    percent: 18
  });
  const response = await fetchWithTimeout(
    url,
    {
      headers: buildHttpFetchHeaders(url),
      redirect: "follow"
    },
    AUDIO_FETCH_TIMEOUT_MS
  );
  if (!response.ok) {
    throw new Error(`Failed to download audio (HTTP ${response.status}).`);
  }
  const contentType = response.headers.get("content-type") ?? "";
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!isLikelyMp3Buffer(buffer)) {
    throw new Error(describeUnexpectedDownload(buffer, contentType));
  }
  onProgress?.({
    step: "extract",
    status: "done",
    message: `Downloaded ${Math.round(buffer.length / 1024 / 1024)} MB source audio.`,
    percent: 40
  });
  return buffer;
};
var fetchRemoteAudioBuffer = async (url, { onProgress, allowMegaRepair = true } = {}) => {
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error("A valid http(s) audio URL is required.");
  }
  const fetchMegaWithRepair = async (targetUrl) => {
    try {
      return await fetchMegaAudioBuffer(targetUrl, { onProgress });
    } catch (error) {
      if (!allowMegaRepair || !parseMegaFileUrl(targetUrl)) {
        throw error;
      }
      onProgress?.({
        step: "extract",
        status: "active",
        message: "MEGA download failed \u2014 attempting login repair\u2026",
        percent: 20
      });
      const repaired = await tryRepairMegaFromUrl(targetUrl, { onProgress });
      if (!repaired?.audioUrl) {
        throw error;
      }
      onProgress?.({
        step: "extract",
        status: "active",
        message: "Retrying download after MEGA repair\u2026",
        percent: 28
      });
      return fetchMegaAudioBuffer(repaired.audioUrl, { onProgress });
    }
  };
  if (parseMegaFileUrl(url)) {
    return fetchMegaWithRepair(url);
  }
  if (isMegaPublicFileUrl(url)) {
    try {
      return await fetchMegaFromPublicLink(url, { onProgress });
    } catch (error) {
      if (!allowMegaRepair) {
        throw error;
      }
      const repaired = await tryRepairMegaFromUrl(url, { onProgress });
      if (repaired?.audioUrl) {
        return fetchMegaFromPublicLink(repaired.audioUrl, { onProgress });
      }
      throw error;
    }
  }
  return fetchHttpAudioBuffer(url, { onProgress });
};

// worker/prepared-audio-store.js
import path9 from "node:path";
import fs5 from "node:fs/promises";
var sanitizeKey = (key) => String(key ?? "audio").replace(/[^a-zA-Z0-9_-]/g, "_") || "audio";
var getPreparedDir = () => resolveFromRoot("data", "temp", "prepared");
var getPreparedAudioPath = (key) => path9.join(getPreparedDir(), `${sanitizeKey(key)}.mp3`);
var savePreparedAudio = async (key, buffer) => {
  const safeKey = sanitizeKey(key);
  const dir = getPreparedDir();
  await fs5.mkdir(dir, { recursive: true });
  const filePath = path9.join(dir, `${safeKey}.mp3`);
  await fs5.writeFile(filePath, buffer);
  return safeKey;
};
var readPreparedAudio = async (key) => fs5.readFile(getPreparedAudioPath(key));

// worker/local-publish-service.js
var sanitizeSlug = (value) => String(value ?? "audio").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "audio";
var createJobId = () => `pub_${Date.now()}`;
var createPodcastJobPayload = ({ jobId, reviewItemId, metadata, audioUrl, preparedAudioPath }) => ({
  jobId,
  status: "queued",
  createdAt: getTimestamp(),
  approvedAt: getTimestamp(),
  sourceItem: {
    id: reviewItemId,
    source: "Approve",
    audioUrl: audioUrl ?? "",
    preparedAudioPath: preparedAudioPath ?? "",
    duration: "00:00:00",
    size: "Unknown"
  },
  metadata: {
    title: metadata.title,
    artist: metadata.speaker,
    album: metadata.album,
    category: metadata.category,
    year: metadata.year,
    genre: metadata.genre,
    notes: metadata.notes,
    thumbnail: metadata.thumbnail
  },
  publishing: {
    provider: "captivate",
    publishMode: "immediate",
    episodeStatus: "draft",
    shouldTagAudioBeforeUpload: true,
    shouldEmbedArtwork: true
  }
});
var createCloudJobPayload = ({ jobId, reviewItemId, metadata, audioUrl, cloudDriveConfig }) => ({
  jobId,
  destination: "cloudDrive",
  status: "queued",
  createdAt: getTimestamp(),
  approvedAt: getTimestamp(),
  sourceItem: {
    id: reviewItemId,
    source: "Approve",
    audioUrl: audioUrl ?? ""
  },
  metadata,
  archive: {
    provider: cloudDriveConfig.provider,
    shareUrl: cloudDriveConfig.shareUrl,
    archiveFolder: cloudDriveConfig.archiveFolder
  }
});
var createCloudResultPayload = ({ job, resultPath, uploadResult }) => ({
  jobId: job.jobId,
  status: uploadResult ? "published" : "failed",
  publishedAt: getTimestamp(),
  provider: job.archive.provider,
  destination: "cloudDrive",
  archive: {
    targetUrl: uploadResult?.folderShareLink || job.archive.shareUrl,
    targetLabel: job.archive.archiveFolder,
    fileName: uploadResult?.fileName,
    fileSize: uploadResult?.fileSize,
    fileShareLink: uploadResult?.fileShareLink,
    uploadedAt: uploadResult?.uploadedAt,
    locationVerified: uploadResult?.locationVerified,
    bitrate: uploadResult?.bitrate,
    uploadError: uploadResult ? void 0 : "Dropbox upload did not complete."
  },
  episode: {
    title: job.metadata.title,
    audioUrl: job.sourceItem.audioUrl,
    artworkUrl: job.metadata.thumbnail
  },
  tagging: {
    title: job.metadata.title,
    artist: job.metadata.speaker,
    album: job.metadata.album,
    category: job.metadata.category,
    year: job.metadata.year,
    genre: job.metadata.genre,
    thumbnail: job.metadata.thumbnail,
    bitrate: uploadResult?.bitrate
  },
  resultPath: path10.relative(resolveFromRoot(), resultPath).replaceAll("\\", "/")
});
var toPublishedRecord = ({
  result,
  metadata,
  audioUrl,
  destination,
  targetLabel,
  targetUrl,
  provider,
  reviewItemId,
  jobFilePath,
  resultFilePath,
  routeId
}) => ({
  id: `${destination}-${result.jobId}`,
  reviewItemId,
  destination,
  status: result.status ?? "published",
  title: metadata.title,
  speaker: metadata.speaker,
  album: metadata.album,
  category: metadata.category,
  year: metadata.year,
  genre: metadata.genre,
  audioUrl,
  thumbnail: metadata.thumbnail,
  provider,
  targetLabel,
  targetUrl,
  routeId,
  jobFilePath,
  resultFilePath,
  createdAt: result.publishedAt,
  publishedAt: result.publishedAt
});
var resolveTaggedAudio = async ({ audioUrl, metadata, preparedAudioKey }) => {
  if (preparedAudioKey) {
    const audioBuffer2 = await readPreparedAudio(preparedAudioKey);
    return {
      audioBuffer: audioBuffer2,
      bitrate: AUDIO_OUTPUT_BITRATE_KBPS,
      preparedAudioPath: getPreparedAudioPath(preparedAudioKey)
    };
  }
  const audioBuffer = await fetchRemoteAudioBuffer(audioUrl);
  const artworkBuffer = await loadArtworkBuffer(metadata.thumbnail, {
    category: metadata.category,
    album: metadata.album
  });
  const embeddedResult = await prepareAudioForOutput(
    audioBuffer,
    {
      title: metadata.title,
      artist: metadata.speaker,
      album: metadata.album,
      year: metadata.year,
      genre: metadata.genre,
      category: metadata.category
    },
    artworkBuffer
  );
  return {
    audioBuffer: embeddedResult.audioBuffer,
    bitrate: embeddedResult.bitrate,
    preparedAudioPath: null
  };
};
var executeSinglePublish = async ({
  reviewItemId,
  metadata,
  audioUrl,
  preparedAudioKey,
  destinations,
  cloudDriveConfig,
  podcastFeedConfig,
  configPath: configPath2
}) => {
  const records = [];
  let sharedPreparedAudioPath = preparedAudioKey ? getPreparedAudioPath(preparedAudioKey) : null;
  if (destinations.cloudDriveEnabled) {
    const cloudJobId = `${createJobId()}_cloud`;
    const cloudJob = createCloudJobPayload({
      jobId: cloudJobId,
      reviewItemId,
      metadata,
      audioUrl,
      cloudDriveConfig
    });
    const cloudJobPath = resolveFromRoot("data", "publish-jobs", `${cloudJobId}.json`);
    const cloudResultPath = resolveFromRoot("data", "publish-results", `${cloudJobId}.result.json`);
    await writeJson(cloudJobPath, cloudJob);
    let uploadResult = null;
    let uploadErrorMessage = null;
    const dropboxEnvConfig = getDropboxRuntimeConfig();
    const hasCredentials = dropboxEnvConfig.configured || cloudDriveConfig.accessToken;
    if (hasCredentials) {
      try {
        console.log(`[Cloud Drive] Starting Dropbox upload for: ${metadata.title}`);
        const accessToken = dropboxEnvConfig.configured ? await resolveDropboxAccessToken2() : await resolveDropboxAccessToken2(cloudDriveConfig.accessToken);
        const targetFolder = cloudDriveConfig?.archiveFolder || dropboxEnvConfig.uploadFolder;
        console.log(`[Cloud Drive] Using credentials from: ${dropboxEnvConfig.configured ? ".env file" : "browser config"}`);
        if (dropboxEnvConfig.usesRefreshToken) {
          console.log("[Cloud Drive] Dropbox access token refreshed from refresh token.");
        }
        const taggedAudio = await resolveTaggedAudio({ audioUrl, metadata, preparedAudioKey });
        const taggedAudioBuffer = taggedAudio.audioBuffer;
        const detectedBitrate = taggedAudio.bitrate;
        if (taggedAudio.preparedAudioPath) {
          sharedPreparedAudioPath = taggedAudio.preparedAudioPath;
        }
        console.log(`[Cloud Drive] Detected bitrate: ${detectedBitrate || "unknown"} kbps`);
        const tempDir = resolveFromRoot("data", "temp");
        await fs6.mkdir(tempDir, { recursive: true });
        const sanitizedTitle = sanitizeSlug(metadata.title);
        const tempFilePath = path10.join(tempDir, `${sanitizedTitle}.mp3`);
        await fs6.writeFile(tempFilePath, taggedAudioBuffer);
        uploadResult = await uploadToDropbox({
          audioFilePath: tempFilePath,
          accessToken,
          targetFolder,
          fileName: `${sanitizedTitle}.mp3`
        });
        if (detectedBitrate) {
          uploadResult.bitrate = detectedBitrate;
        }
        await fs6.unlink(tempFilePath);
        console.log(`[Cloud Drive] Upload successful: ${uploadResult.fileShareLink}`);
      } catch (error) {
        console.error(`[Cloud Drive] Upload failed: ${error.message}`);
        uploadErrorMessage = error.message;
      }
    }
    const cloudResult = createCloudResultPayload({
      job: cloudJob,
      resultPath: cloudResultPath,
      uploadResult
    });
    if (!uploadResult && uploadErrorMessage) {
      cloudResult.archive.uploadError = uploadErrorMessage;
    }
    await writeJson(cloudResultPath, cloudResult);
    records.push(
      toPublishedRecord({
        result: cloudResult,
        metadata,
        audioUrl,
        destination: "cloudDrive",
        provider: cloudDriveConfig.provider || "Cloud Drive",
        targetLabel: cloudDriveConfig.archiveFolder || "Archive Folder",
        targetUrl: uploadResult?.fileShareLink || uploadResult?.folderShareLink || cloudDriveConfig.shareUrl || "",
        reviewItemId,
        jobFilePath: path10.relative(resolveFromRoot(), cloudJobPath).replaceAll("\\", "/"),
        resultFilePath: path10.relative(resolveFromRoot(), cloudResultPath).replaceAll("\\", "/")
      })
    );
  }
  if (destinations.podcastEnabled) {
    const captivateRuntimeStatus = await validateCaptivateRuntime(configPath2);
    const podcastJobId = `${createJobId()}_${sanitizeSlug(metadata.title)}`;
    const podcastJob = createPodcastJobPayload({
      jobId: podcastJobId,
      reviewItemId,
      metadata,
      audioUrl,
      preparedAudioPath: sharedPreparedAudioPath
    });
    const podcastJobPath = resolveFromRoot("data", "publish-jobs", `${podcastJobId}.json`);
    await writeJson(podcastJobPath, podcastJob);
    const publishSummary = await runPublishJob({
      jobPath: podcastJobPath,
      configPath: configPath2,
      live: Boolean(captivateRuntimeStatus.credentialsValidated)
    });
    records.push(
      toPublishedRecord({
        result: publishSummary.resultPayload,
        metadata,
        audioUrl,
        destination: "podcast",
        provider: podcastFeedConfig.provider || "Podcast",
        targetLabel: publishSummary.routeId,
        targetUrl: publishSummary.feedUrl,
        reviewItemId,
        routeId: publishSummary.routeId,
        jobFilePath: path10.relative(resolveFromRoot(), podcastJobPath).replaceAll("\\", "/"),
        resultFilePath: path10.relative(resolveFromRoot(), publishSummary.resultPath).replaceAll("\\", "/")
      })
    );
  }
  return records;
};
var executeLocalPublish = async (params) => {
  const { metadata } = params;
  const speakerLower = String(metadata.speaker || "").trim().toLowerCase();
  const isKhatani = speakerLower.includes("khatani");
  const records = await executeSinglePublish(params);
  if (isKhatani) {
    try {
      const khataniJsonPath = resolveFromRoot("public", "audio", "khatani_json.json");
      const khataniJson = await readJson(khataniJsonPath);
      const metaCat = String(metadata.category || "").trim().toLowerCase();
      const metaAlb = String(metadata.album || "").trim().toLowerCase();
      const khataniMatch = khataniJson.find((k) => {
        const c = String(k.Category || "").trim().toLowerCase();
        const a = String(k.Albums || "").trim().toLowerCase();
        return c && c === metaCat || a && a === metaAlb;
      });
      if (khataniMatch) {
        console.log(`[Dual Publish] Khatani speaker detected. Executing secondary publish for category: ${khataniMatch.Category}`);
        const khataniMetadata = {
          ...metadata,
          album: khataniMatch.Albums,
          category: khataniMatch.Category
        };
        const khataniCloudDriveConfig = {
          ...params.cloudDriveConfig,
          archiveFolder: process.env.DROPBOX_UPLOAD_FOLDER_KHATANI || "/Khatani Updates"
        };
        const khataniParams = {
          ...params,
          metadata: khataniMetadata,
          cloudDriveConfig: khataniCloudDriveConfig,
          configPath: resolveFromRoot("config", "khatani-publishing.json")
        };
        const khataniRecords = await executeSinglePublish(khataniParams);
        records.push(...khataniRecords);
      } else {
        console.warn(`[Dual Publish] Khatani speaker detected but no mapping found in khatani_json for category: ${metadata.category}`);
      }
    } catch (err) {
      console.error("[Dual Publish] Failed to execute secondary Khatani publish:", err);
    }
  }
  return records;
};

// worker/publish-bridge.js
var runPublishBridge = async (payload) => executeLocalPublish({
  reviewItemId: payload.reviewItemId,
  metadata: payload.metadata,
  audioUrl: payload.audioUrl,
  preparedAudioKey: payload.preparedAudioKey,
  destinations: payload.destinations,
  cloudDriveConfig: payload.cloudDriveConfig,
  podcastFeedConfig: payload.podcastFeedConfig
});
var readPublishBridgeRuntime = async () => ({
  captivate: await getCaptivateRuntimeStatus()
});

// worker/audio-pipeline-progress.js
var writePipelineProgress = (res, event) => {
  if (res.writableEnded) {
    return;
  }
  res.write(`PROGRESS:${JSON.stringify(event)}
`);
};
var beginProgressStream = (res) => {
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/vnd.hilal.audio-progress");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Connection", "keep-alive");
};
var endProgressStreamWithAudio = (res, audioBuffer) => {
  res.write("BINARY:\n");
  res.end(audioBuffer);
};
var endProgressStreamWithError = (res, error) => {
  if (!res.headersSent) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        ok: false,
        error: error instanceof Error ? error.message : String(error)
      })
    );
    return;
  }
  res.write(
    `PROGRESS:${JSON.stringify({
      step: "error",
      status: "error",
      message: error instanceof Error ? error.message : String(error),
      percent: 0
    })}
`
  );
  res.end();
};

// worker/api-routes.mjs
init_dropbox_runtime();

// worker/mega-scan-service.js
import { File as File3 } from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/megajs/dist/main.node-es.mjs";
var AUDIO_FILE_PATTERN2 = /\.(mp3|m4a|aac|wav|ogg)$/i;
var MONTH_INDEX = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11
};
var parseRecordedDateFromTitle = (title) => {
  if (!title) return void 0;
  const spacedMatch = title.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})\b/);
  if (spacedMatch) {
    const [, day, month, year] = spacedMatch;
    const idx = MONTH_INDEX[month.toLowerCase()];
    if (idx !== void 0)
      return `${year}-${String(idx + 1).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")}`;
  }
  const dashedMatch = title.match(/\b(\d{1,2})-([A-Za-z]{3})-(\d{2,4})\b/);
  if (dashedMatch) {
    const [, day, month, year] = dashedMatch;
    const idx = MONTH_INDEX[month.toLowerCase()];
    if (idx !== void 0) {
      const yr = year.length === 2 ? `20${year}` : year;
      return `${yr}-${String(idx + 1).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")}`;
    }
  }
  return void 0;
};
var parseRecordedDateFromFolderNames = (folderNames) => {
  for (let i = folderNames.length - 1; i >= 0; i--) {
    const d = parseRecordedDateFromTitle(folderNames[i]);
    if (d) return d;
  }
  return void 0;
};
var formatDateFromTimestamp = (ts) => {
  if (!ts) return void 0;
  const d = new Date(ts * 1e3);
  return Number.isNaN(d.getTime()) ? void 0 : d.toISOString().slice(0, 10);
};
var resolveRecordedDate = ({ title, folderNames, fileTimestamp }) => parseRecordedDateFromTitle(title) ?? parseRecordedDateFromFolderNames(folderNames) ?? formatDateFromTimestamp(fileTimestamp);
var getRecordedSortTimestamp = ({ title, folderNames, fileTimestamp }) => {
  const parsed = parseRecordedDateFromTitle(title) ?? parseRecordedDateFromFolderNames(folderNames);
  if (parsed) {
    const ts = Date.parse(`${parsed}T00:00:00Z`);
    if (!Number.isNaN(ts)) return ts;
  }
  return fileTimestamp ? fileTimestamp * 1e3 : 0;
};
var formatBytes = (value) => {
  if (!Number.isFinite(value) || value <= 0) return void 0;
  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = value;
  let ui = 0;
  while (size >= 1024 && ui < units.length - 1) {
    size /= 1024;
    ui++;
  }
  return `${size.toFixed(size >= 10 || ui === 0 ? 0 : 1)} ${units[ui]}`;
};
var collectAudioFiles = (node, folderNames = []) => {
  if (!node) return [];
  if (!node.children) {
    const hasAudio = AUDIO_FILE_PATTERN2.test(node.name ?? "");
    const undecrypted = !node.name;
    return hasAudio || undecrypted ? [{ file: node, folderNames }] : [];
  }
  const next = node.name ? [...folderNames, node.name] : folderNames;
  return node.children.flatMap((child) => collectAudioFiles(child, next));
};
var inferMegaSection = ({ folderNames, title }) => {
  const value = [...folderNames, title].join(" ").toLowerCase();
  if (value.includes("morning")) return "Morning";
  if (/jumu|jumuah|jummuah/.test(value)) return "Jumuah";
  if (/shubg/.test(value)) return "Shubguzari";
  if (value.includes("special")) return "Special";
  if (value.includes("jalsa") || value.includes("hifz")) return "Jalsa";
  if (value.includes("ramadaan") || value.includes("ramadan")) return "Ramadaan";
  return folderNames.at(-1) || "Other";
};
var ensureChildren2 = async (node) => {
  if (node?.children?.length > 0) return node;
  try {
    await node?.loadAttributes();
  } catch {
  }
  return node;
};
var findYearFolder2 = async (storage, year) => {
  const root = storage.root;
  await ensureChildren2(root);
  const uploadsFolder = root.children?.find(
    (c) => c.name && /megasync.{0,4}uploads?/i.test(c.name)
  );
  if (!uploadsFolder) {
    console.warn("[MEGA] Could not find 'MEGAsync Uploads' folder in account root.");
    return null;
  }
  await ensureChildren2(uploadsFolder);
  const yearFolder = uploadsFolder.children?.find((c) => c.name === String(year));
  if (!yearFolder) {
    console.warn(`[MEGA] Year folder "${year}" not found inside ${uploadsFolder.name}.`);
    return null;
  }
  await ensureChildren2(yearFolder);
  return yearFolder;
};
var buildItems = async (files, limit, { shareUrl } = {}) => {
  const sorted = files.sort(
    (l, r) => getRecordedSortTimestamp({ title: r.file.name, folderNames: r.folderNames, fileTimestamp: r.file.timestamp }) - getRecordedSortTimestamp({ title: l.file.name, folderNames: l.folderNames, fileTimestamp: l.file.timestamp })
  );
  const seenTitles = /* @__PURE__ */ new Set();
  const items = [];
  for (const entry of sorted) {
    if (items.length >= limit) break;
    const file = entry.file;
    const fallbackDate = formatDateFromTimestamp(file.timestamp);
    const title = file.name ?? (fallbackDate ? `Undecrypted MEGA audio (${fallbackDate})` : "Undecrypted MEGA audio");
    const dedupeKey = file.name ? title.trim().toLowerCase() : `${file.downloadId ?? "unknown"}-${file.timestamp ?? 0}`;
    const section = inferMegaSection({ folderNames: entry.folderNames, title });
    if (seenTitles.has(dedupeKey)) continue;
    seenTitles.add(dedupeKey);
    let audioUrl;
    try {
      audioUrl = await file.link({});
    } catch {
      audioUrl = void 0;
    }
    const recordedDate = resolveRecordedDate({
      title,
      folderNames: entry.folderNames,
      fileTimestamp: file.timestamp
    });
    const needsRepair = !file.name;
    const megaFileId = Array.isArray(file.downloadId) ? file.downloadId[0] : void 0;
    items.push({
      id: audioUrl ?? `${file.downloadId ?? "unknown"}-${dedupeKey}`,
      title,
      recordedAt: recordedDate ? `${recordedDate}T00:00:00.000Z` : void 0,
      size: formatBytes(file.size),
      audioUrl,
      section,
      needsRepair,
      megaShareUrl: shareUrl,
      megaFileId,
      megaTimestamp: file.timestamp ?? void 0
    });
  }
  return items;
};
var loadFolderAnonymous = async (shareUrl) => {
  const folder = File3.fromURL(shareUrl);
  patchMegaFolderRoot(folder);
  await folder.loadAttributes();
  return folder;
};
var scanMegaAccountFolders = async ({ year = (/* @__PURE__ */ new Date()).getFullYear(), limit = 100 } = {}) => {
  const storage = await getAuthenticatedStorage().catch(() => null);
  if (!storage) return null;
  const yearFolder = await findYearFolder2(storage, year);
  if (!yearFolder) return null;
  const programmeFolders = (yearFolder.children ?? []).filter(
    (c) => c && (c.directory || c.t === 1)
  );
  console.log(`[MEGA] Authenticated scan: found ${programmeFolders.length} programme folder(s) in ${year}.`);
  await Promise.all(programmeFolders.map(ensureChildren2));
  const allFiles = programmeFolders.flatMap((folder) => collectAudioFiles(folder));
  const items = await buildItems(allFiles, limit);
  return {
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl: yearFolder.name ?? String(year),
    scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
    transport: "live",
    status: items.length > 0 ? "success" : "empty",
    message: items.length > 0 ? `Loaded ${items.length} audio file${items.length === 1 ? "" : "s"} from ${programmeFolders.length} MEGA folder${programmeFolders.length === 1 ? "" : "s"} (authenticated).` : "No audio files found in MEGA account folders.",
    items
  };
};
var scanMegaSharedFolder = async ({ shareUrl, limit = 20 }) => {
  let folder;
  try {
    folder = await loadFolderAnonymous(shareUrl);
  } catch (err) {
    return {
      sourceName: "Mega Drive",
      provider: "mega-drive",
      scanUrl: shareUrl,
      scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
      transport: "live",
      status: "error",
      message: `MEGA scan failed: ${err.message}`,
      items: []
    };
  }
  const files = collectAudioFiles(folder);
  const items = await buildItems(files, limit, { shareUrl });
  return {
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl: shareUrl,
    scannedAt: (/* @__PURE__ */ new Date()).toISOString(),
    transport: "live",
    status: items.length > 0 ? "success" : "empty",
    message: items.length > 0 ? `Loaded ${items.length} audio file${items.length === 1 ? "" : "s"} from MEGA folder.` : "The MEGA folder responded but no audio files were detected.",
    items
  };
};

// worker/mega-enrich-service.js
var AUDIO_FILE_PATTERN3 = /\.(mp3|m4a|aac|wav|ogg)$/i;
var UNDISCLOSED_TITLE_PATTERN = /^undecrypted mega audio/i;
var MONTH_INDEX2 = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11
};
var parseRecordedDateFromTitle2 = (title) => {
  if (!title) return void 0;
  const spacedMatch = title.match(/\b(\d{1,2})\s+([A-Za-z]{3,9})\s+(\d{4})\b/);
  if (spacedMatch) {
    const [, day, month, year] = spacedMatch;
    const idx = MONTH_INDEX2[month.toLowerCase()];
    if (idx !== void 0) {
      return `${year}-${String(idx + 1).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")}`;
    }
  }
  const dashedMatch = title.match(/\b(\d{1,2})-([A-Za-z]{3})-(\d{2,4})\b/);
  if (dashedMatch) {
    const [, day, month, year] = dashedMatch;
    const idx = MONTH_INDEX2[month.toLowerCase()];
    if (idx !== void 0) {
      const yr = year.length === 2 ? `20${year}` : year;
      return `${yr}-${String(idx + 1).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")}`;
    }
  }
  return void 0;
};
var formatDateFromTimestamp2 = (ts) => {
  if (!ts) return void 0;
  const d = new Date(ts * 1e3);
  return Number.isNaN(d.getTime()) ? void 0 : d.toISOString().slice(0, 10);
};
var resolveRecordedDate2 = ({ title, folderNames, fileTimestamp }) => {
  for (let i = folderNames.length - 1; i >= 0; i--) {
    const fromFolder = parseRecordedDateFromTitle2(folderNames[i]);
    if (fromFolder) return fromFolder;
  }
  return parseRecordedDateFromTitle2(title) ?? formatDateFromTimestamp2(fileTimestamp);
};
var formatBytes2 = (value) => {
  if (!Number.isFinite(value) || value <= 0) return void 0;
  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = value;
  let ui = 0;
  while (size >= 1024 && ui < units.length - 1) {
    size /= 1024;
    ui++;
  }
  return `${size.toFixed(size >= 10 || ui === 0 ? 0 : 1)} ${units[ui]}`;
};
var ensureChildren3 = async (node) => {
  if (node?.children?.length > 0) return node;
  try {
    await node?.loadAttributes();
  } catch {
  }
  return node;
};
var findYearFolder3 = async (storage, year) => {
  const root = storage.root;
  await ensureChildren3(root);
  const uploadsFolder = root.children?.find(
    (child) => child.name && /megasync.{0,4}uploads?/i.test(child.name)
  );
  if (!uploadsFolder) return null;
  await ensureChildren3(uploadsFolder);
  const yearFolder = uploadsFolder.children?.find((child) => child.name === String(year));
  if (!yearFolder) return null;
  await ensureChildren3(yearFolder);
  return yearFolder;
};
var findProgrammeFolder2 = async (storage, section, year) => {
  const yearFolder = await findYearFolder3(storage, year);
  if (!yearFolder) return null;
  const normalizedSection = String(section ?? "").trim().toLowerCase();
  const programmeFolder = (yearFolder.children ?? []).find((child) => {
    const name = String(child.name ?? "").toLowerCase();
    return name === normalizedSection || name.includes(normalizedSection);
  });
  if (!programmeFolder) return null;
  await ensureChildren3(programmeFolder);
  return programmeFolder;
};
var collectAudioEntries = (node, folderNames = []) => {
  if (!node) return [];
  if (!node.children) {
    const hasAudio = AUDIO_FILE_PATTERN3.test(node.name ?? "");
    const undisclosed = !node.name;
    return hasAudio || undisclosed ? [{ file: node, folderNames }] : [];
  }
  const nextNames = node.name ? [...folderNames, node.name] : folderNames;
  return node.children.flatMap((child) => collectAudioEntries(child, nextNames));
};
var fileMatchesId = (file, fileId) => {
  if (!fileId) return false;
  const downloadId = file.downloadId ?? [];
  return downloadId.includes(fileId) || downloadId[0] === fileId;
};
var isUndisclosedItem = (item) => Boolean(item?.needsRepair || UNDISCLOSED_TITLE_PATTERN.test(String(item?.title ?? "")));
var resolveItemYear = (item) => {
  if (item.recordedAt) {
    const year = new Date(item.recordedAt).getFullYear();
    if (!Number.isNaN(year)) return year;
  }
  if (item.megaTimestamp) {
    return new Date(item.megaTimestamp * 1e3).getFullYear();
  }
  return (/* @__PURE__ */ new Date()).getFullYear();
};
var locateAccountEntryForItem = (candidates, item) => {
  if (item.megaFileId) {
    const byId = candidates.find((entry) => fileMatchesId(entry.file, item.megaFileId));
    if (byId?.file?.name) return byId;
  }
  if (item.megaTimestamp == null) {
    return null;
  }
  const targetTs = Number(item.megaTimestamp);
  const namedMatches = candidates.filter(
    (entry) => entry.file.name && Number(entry.file.timestamp) === targetTs
  );
  if (namedMatches.length === 1) {
    return namedMatches[0];
  }
  return null;
};
var buildEnrichedItem = async (item, entry) => {
  const file = entry.file;
  const title = file.name;
  if (!title) return item;
  const recordedDate = resolveRecordedDate2({
    title,
    folderNames: entry.folderNames,
    fileTimestamp: file.timestamp
  });
  let audioUrl = item.audioUrl;
  try {
    audioUrl = await file.link({});
  } catch {
  }
  const megaFileId = Array.isArray(file.downloadId) ? file.downloadId[0] : item.megaFileId;
  return {
    ...item,
    id: audioUrl ?? item.id,
    title,
    audioUrl,
    recordedAt: recordedDate ? `${recordedDate}T00:00:00.000Z` : item.recordedAt,
    size: formatBytes2(file.size) ?? item.size,
    needsRepair: false,
    megaFileId,
    megaTimestamp: file.timestamp ?? item.megaTimestamp
  };
};
var enrichMegaScanItems = async (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    return { items: [], enrichedCount: 0 };
  }
  const undisclosed = items.filter(isUndisclosedItem);
  if (undisclosed.length === 0) {
    return { items, enrichedCount: 0 };
  }
  const storage = await getAuthenticatedStorage().catch(() => null);
  if (!storage) {
    console.warn("[MEGA Enrich] Skipped \u2014 MEGA login not configured.");
    return { items, enrichedCount: 0 };
  }
  const folderCache2 = /* @__PURE__ */ new Map();
  const getCandidates = async (section, year) => {
    const key = `${section}:${year}`;
    if (folderCache2.has(key)) {
      return folderCache2.get(key);
    }
    const folder = await findProgrammeFolder2(storage, section, year);
    const candidates = folder ? collectAudioEntries(folder) : [];
    folderCache2.set(key, candidates);
    return candidates;
  };
  const enrichedById = /* @__PURE__ */ new Map();
  let enrichedCount = 0;
  for (const item of undisclosed) {
    if (!item.section) continue;
    try {
      const candidates = await getCandidates(item.section, resolveItemYear(item));
      const match = locateAccountEntryForItem(candidates, item);
      if (!match?.file?.name) continue;
      const enriched = await buildEnrichedItem(item, match);
      enrichedById.set(item.id, enriched);
      enrichedCount++;
    } catch (error) {
      console.warn(
        "[MEGA Enrich] Item lookup failed:",
        error instanceof Error ? error.message : error
      );
    }
  }
  if (enrichedCount === 0) {
    return { items, enrichedCount: 0 };
  }
  console.log(`[MEGA Enrich] Resolved ${enrichedCount} undisclosed item(s) from account folders.`);
  return {
    items: items.map((item) => enrichedById.get(item.id) ?? item),
    enrichedCount
  };
};

// worker/reset-workspace-data.js
import fs7 from "node:fs/promises";
import path11 from "node:path";
var PUBLISH_DATA_DIRS = ["data/publish-jobs", "data/publish-results"];
var shouldKeepPublishFile = (fileName) => fileName.startsWith("example-");
async function resetWorkspaceDataFiles() {
  const removed = [];
  for (const relativeDir of PUBLISH_DATA_DIRS) {
    const directory = resolveFromRoot(relativeDir);
    let entries = [];
    try {
      entries = await fs7.readdir(directory);
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (shouldKeepPublishFile(entry)) {
        continue;
      }
      const filePath = path11.join(directory, entry);
      const stat = await fs7.stat(filePath).catch(() => null);
      if (!stat?.isFile()) {
        continue;
      }
      await fs7.unlink(filePath);
      removed.push(path11.relative(resolveFromRoot("."), filePath));
    }
  }
  return {
    ok: true,
    removedCount: removed.length,
    removed
  };
}

// worker/load-env.js
import dotenv4 from "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/node_modules/dotenv/lib/main.js";
import path12 from "node:path";
import { fileURLToPath as fileURLToPath4 } from "node:url";
var __vite_injected_original_import_meta_url5 = "file:///C:/Users/simte/Documents/Gitkraken/C/hilal-updates/worker/load-env.js";
var __dirname5 = path12.dirname(fileURLToPath4(__vite_injected_original_import_meta_url5));
var rootDirectory = path12.resolve(__dirname5, "..");
dotenv4.config({ path: path12.join(rootDirectory, ".env") });
dotenv4.config({ path: path12.join(rootDirectory, ".env.local"), override: true });
var projectRoot2 = rootDirectory;

// worker/api-utils.mjs
var errorSequence = 0;
var readRequestBody = async (request) => {
  const chunks = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const body = Buffer.concat(chunks).toString("utf8");
  return body ? JSON.parse(body) : {};
};
var sendJson = (res, statusCode, payload) => {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
};
var logApiError = (context, error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[hilal-api] ${context}:`, message);
  if (error instanceof Error && error.stack) {
    console.error(error.stack);
  }
};
var sendError = (res, error, statusCode = 500, context = "request failed") => {
  logApiError(context, error);
  const errorId = `err_${Date.now()}_${++errorSequence}`;
  sendJson(res, statusCode, {
    ok: false,
    error: "Request failed.",
    errorId
  });
};

// worker/api-auth.mjs
var PUBLIC_API_PATHS = /* @__PURE__ */ new Set(["/api/health"]);
var getConfiguredApiSecret = () => (process.env.API_SECRET ?? "").trim();
var extractBearerToken = (req) => {
  const authorization = req.headers?.authorization;
  if (typeof authorization === "string" && authorization.startsWith("Bearer ")) {
    return authorization.slice("Bearer ".length).trim();
  }
  return "";
};
var extractQueryToken = (req) => {
  try {
    const requestUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    return (requestUrl.searchParams.get("access_token") ?? "").trim();
  } catch {
    return "";
  }
};
var verifyApiAuth = (req, res) => {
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

// worker/proxy-audio-policy.mjs
var BLOCKED_HOSTNAMES = /* @__PURE__ */ new Set([
  "localhost",
  "metadata.google.internal",
  "metadata.goog"
]);
var ALLOWED_HOST_SUFFIXES = [
  "livemasjid.com",
  "mega.nz",
  "mega.co.nz",
  "mixlr.com",
  "alhilal.co.za",
  "dropbox.com",
  "dropboxusercontent.com",
  "captivate.fm",
  "jwplatform.com",
  "jwplayer.com",
  "soundcloud.com",
  "sndcdn.com",
  "archive.org"
];
var isPrivateIpv4 = (hostname) => {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname);
  if (!match) {
    return false;
  }
  const octets = match.slice(1).map(Number);
  if (octets.some((value) => value > 255)) {
    return true;
  }
  const [a, b] = octets;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
};
var isPrivateIpv6 = (hostname) => {
  const normalized = hostname.toLowerCase();
  return normalized === "::1" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe80:");
};
var isAllowedHostname = (hostname) => {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!normalized || BLOCKED_HOSTNAMES.has(normalized)) {
    return false;
  }
  if (isPrivateIpv4(normalized) || isPrivateIpv6(normalized)) {
    return false;
  }
  return ALLOWED_HOST_SUFFIXES.some(
    (suffix) => normalized === suffix || normalized.endsWith(`.${suffix}`)
  );
};
var assertProxyAudioUrlAllowed = (targetUrl) => {
  if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
    throw new Error("Invalid audio URL.");
  }
  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    throw new Error("Invalid audio URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Invalid audio URL.");
  }
  if (!isAllowedHostname(parsed.hostname)) {
    throw new Error("Audio host is not allowed.");
  }
  return parsed.toString();
};

// worker/api-routes.mjs
var getRequestUrl = (req) => new URL(req.url ?? "/", "http://127.0.0.1");
var handleDeletePublishedRecord = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }
  try {
    const payload = await readRequestBody(req);
    const allowedRoots = [
      path13.join(projectRoot2, "data", "publish-jobs"),
      path13.join(projectRoot2, "data", "publish-results")
    ];
    const rawValues = [payload?.jobFilePath, payload?.resultFilePath].filter(
      (value) => typeof value === "string" && value.trim().length > 0
    );
    for (const value of rawValues) {
      if (path13.isAbsolute(value)) {
        throw new Error("Refusing to delete an absolute path.");
      }
      const candidatePath = path13.resolve(projectRoot2, value);
      const isContained = allowedRoots.some((root) => {
        const relative = path13.relative(root, candidatePath);
        return relative !== "" && !relative.startsWith("..") && !path13.isAbsolute(relative);
      });
      if (!isContained) {
        throw new Error("Refusing to delete a file outside the publish data directories.");
      }
      await fs8.rm(candidatePath, { force: true });
    }
    sendJson(res, 200, { ok: true });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var handleLocalPublish = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }
  try {
    const payload = await readRequestBody(req);
    const records = await runPublishBridge(payload);
    sendJson(res, 200, { ok: true, records });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var handlePublishRuntime = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }
  try {
    const requestUrl = getRequestUrl(req);
    const shouldValidate = requestUrl.searchParams.get("validate") === "1";
    const runtime = shouldValidate ? {
      captivate: await validateCaptivateRuntime(),
      dropbox: validateDropboxRuntime()
    } : {
      ...await readPublishBridgeRuntime(),
      dropbox: validateDropboxRuntime()
    };
    sendJson(res, 200, { ok: true, ...runtime });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var handleHealth = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }
  sendJson(res, 200, { ok: true, service: "hilal-updates-api" });
  return true;
};
var handleScanMasjidSite = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }
  try {
    const { scanMasjidSiteSource: scanMasjidSiteSource2 } = await Promise.resolve().then(() => (init_masjid_site(), masjid_site_exports));
    const summary = await scanMasjidSiteSource2({ limit: 30 });
    sendJson(res, 200, { ok: true, summary });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var handleScanMegaAll = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }
  try {
    const requestUrl = getRequestUrl(req);
    const limit = Number(requestUrl.searchParams.get("limit") ?? "100");
    const summary = await scanMegaAccountFolders({ limit });
    if (!summary) {
      sendJson(res, 503, { ok: false, error: "Authenticated MEGA session not available." });
      return true;
    }
    sendJson(res, 200, { ok: true, summary });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var handleScanMega = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }
  try {
    const requestUrl = getRequestUrl(req);
    const shareUrl = requestUrl.searchParams.get("shareUrl");
    const limit = Number(requestUrl.searchParams.get("limit") ?? "20");
    if (!shareUrl) {
      throw new Error("shareUrl query parameter is required.");
    }
    const summary = await scanMegaSharedFolder({ shareUrl, limit });
    sendJson(res, 200, { ok: true, summary });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var handleMegaEnrich = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }
  try {
    const body = await readRequestBody(req);
    const inputItems = Array.isArray(body.items) ? body.items : [];
    const { items, enrichedCount } = await enrichMegaScanItems(inputItems);
    sendJson(res, 200, { ok: true, items, enrichedCount });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var handleMegaRepair = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }
  try {
    const body = await readRequestBody(req);
    const result = await repairMegaFile({
      shareUrl: typeof body.shareUrl === "string" ? body.shareUrl : "",
      section: typeof body.section === "string" ? body.section : void 0,
      audioUrl: typeof body.audioUrl === "string" ? body.audioUrl : void 0,
      megaFileId: typeof body.megaFileId === "string" ? body.megaFileId : void 0,
      timestamp: typeof body.megaTimestamp === "number" ? body.megaTimestamp : Number(body.megaTimestamp) || void 0,
      dryRun: body.dryRun === true
    });
    sendJson(res, 200, { ok: true, result });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var handleMegaVerify = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }
  try {
    const requestUrl = getRequestUrl(req);
    const limit = Number(requestUrl.searchParams.get("limit") ?? "100");
    const folderLinksParam = requestUrl.searchParams.get("folderLinks");
    const folderLinks = folderLinksParam ? JSON.parse(folderLinksParam) : void 0;
    const report = await verifyMegaSharedFolders({ folderLinks, limit });
    sendJson(res, 200, { ok: true, report });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var handleScanLiveMasjid = async (req, res) => {
  if (req.method !== "GET") {
    return false;
  }
  try {
    const requestUrl = getRequestUrl(req);
    const limit = Number(requestUrl.searchParams.get("limit") ?? "5");
    const { scanLiveMasjidSource: scanLiveMasjidSource2 } = await Promise.resolve().then(() => (init_live_masjid(), live_masjid_exports));
    const result = await scanLiveMasjidSource2({ limit });
    sendJson(res, 200, { ok: true, result });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var handleEmbedMetadata = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }
  try {
    const form = new multiparty.Form();
    const { fields, files } = await new Promise((resolve, reject) => {
      form.parse(req, (err, parsedFields, parsedFiles) => {
        if (err) {
          reject(err);
        } else {
          resolve({ fields: parsedFields, files: parsedFiles });
        }
      });
    });
    const wantsProgressStream = fields.stream?.[0] === "1";
    const metadata = {
      title: fields.title?.[0],
      artist: fields.artist?.[0],
      album: fields.album?.[0],
      year: fields.year?.[0],
      genre: fields.genre?.[0],
      category: fields.category?.[0]
    };
    const report = (event) => {
      if (wantsProgressStream) {
        writePipelineProgress(res, event);
      }
    };
    if (wantsProgressStream) {
      beginProgressStream(res);
    }
    report({
      step: "artwork",
      status: "active",
      message: "Loading category artwork for ID3 embed\u2026",
      percent: 5
    });
    const audioFile = files.audio?.[0];
    const remoteAudioUrl = fields.audioUrl?.[0];
    let artworkBuffer = null;
    const artworkFile = files.artwork?.[0];
    if (artworkFile) {
      artworkBuffer = await fs8.readFile(artworkFile.path);
      await fs8.unlink(artworkFile.path);
    } else {
      artworkBuffer = await loadArtworkBuffer(fields.thumbnail?.[0], {
        category: metadata.category,
        album: metadata.album
      });
    }
    report({
      step: "artwork",
      status: "done",
      message: artworkBuffer ? "Artwork loaded." : "Continuing without artwork.",
      percent: 10
    });
    let audioBuffer;
    if (audioFile) {
      report({
        step: "extract",
        status: "active",
        message: "Reading uploaded audio file\u2026",
        percent: 15
      });
      audioBuffer = await fs8.readFile(audioFile.path);
      await fs8.unlink(audioFile.path);
      report({
        step: "extract",
        status: "done",
        message: `Loaded ${Math.round(audioBuffer.length / 1024 / 1024)} MB uploaded audio.`,
        percent: 40
      });
    } else if (remoteAudioUrl) {
      const extractMessage = parseMegaFileUrl(remoteAudioUrl) ? "Extracting encrypted audio from MEGA shared folder\u2026" : "Downloading source audio from remote URL\u2026";
      report({
        step: "extract",
        status: "active",
        message: extractMessage,
        percent: 12
      });
      audioBuffer = await fetchRemoteAudioBuffer(remoteAudioUrl, { onProgress: report });
    } else {
      throw new Error("No audio file or audioUrl provided.");
    }
    const result = await prepareAudioForOutput(audioBuffer, metadata, artworkBuffer, {
      onProgress: report
    });
    report({
      step: "download",
      status: "active",
      message: "Packaging tagged MP3 for download\u2026",
      percent: 96
    });
    const savePreparedKey = fields.savePreparedKey?.[0];
    if (savePreparedKey) {
      await savePreparedAudio(savePreparedKey, result.audioBuffer);
    }
    if (wantsProgressStream) {
      report({
        step: "download",
        status: "done",
        message: "Ready to save file.",
        percent: 100
      });
      endProgressStreamWithAudio(res, result.audioBuffer);
      return true;
    }
    res.statusCode = 200;
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${metadata.title || "audio"}.mp3"`
    );
    if (result.bitrate) {
      res.setHeader("X-Audio-Bitrate", result.bitrate.toString());
    }
    res.end(result.audioBuffer);
  } catch (error) {
    if (res.headersSent) {
      endProgressStreamWithError(res, error);
      return true;
    }
    sendError(res, error);
  }
  return true;
};
var megaAudioCache = /* @__PURE__ */ new Map();
var handleProxyAudio = async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return false;
  }
  try {
    const requestUrl = getRequestUrl(req);
    const targetUrl = requestUrl.searchParams.get("url");
    const validatedUrl = assertProxyAudioUrlAllowed(targetUrl);
    if (parseMegaFileUrl(validatedUrl)) {
      let buffer2 = megaAudioCache.get(validatedUrl);
      if (!buffer2) {
        buffer2 = await fetchRemoteAudioBuffer(validatedUrl);
        megaAudioCache.set(validatedUrl, buffer2);
        setTimeout(() => megaAudioCache.delete(validatedUrl), 5 * 60 * 1e3);
      }
      if (req.method === "HEAD") {
        res.statusCode = 200;
        res.setHeader("Content-Type", "audio/mpeg");
        res.setHeader("Content-Length", String(buffer2.length));
        res.setHeader("Accept-Ranges", "bytes");
        res.end();
        return true;
      }
      const rangeHeader = req.headers.range ? String(req.headers.range) : "";
      const rangeMatch = /^bytes=(\d+)-(\d*)$/i.exec(rangeHeader);
      res.statusCode = 200;
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Length", String(buffer2.length));
      if (rangeMatch) {
        const start = Number(rangeMatch[1]);
        const end = rangeMatch[2] ? Number(rangeMatch[2]) : buffer2.length - 1;
        const chunk = buffer2.subarray(start, end + 1);
        res.statusCode = 206;
        res.setHeader("Content-Range", `bytes ${start}-${end}/${buffer2.length}`);
        res.setHeader("Content-Length", String(chunk.length));
        res.end(chunk);
        return true;
      }
      res.end(buffer2);
      return true;
    }
    const upstreamHeaders = {
      "User-Agent": "hilal-updates-audio-fetch/1.0",
      Accept: "audio/mpeg,audio/*,*/*"
    };
    if (req.headers.range) {
      upstreamHeaders.Range = String(req.headers.range);
    }
    const upstream = await fetch(validatedUrl, {
      method: req.method,
      headers: upstreamHeaders,
      redirect: "follow"
    });
    res.statusCode = upstream.status;
    for (const headerName of ["content-type", "content-length", "accept-ranges", "content-range"]) {
      const value = upstream.headers.get(headerName);
      if (value) {
        res.setHeader(headerName, value);
      }
    }
    if (!upstream.headers.get("content-type")) {
      res.setHeader("Content-Type", "audio/mpeg");
    }
    if (req.method === "HEAD") {
      res.end();
      return true;
    }
    const buffer = Buffer.from(await upstream.arrayBuffer());
    res.end(buffer);
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var handleTestDropboxCredentials = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }
  try {
    const payload = await readRequestBody(req);
    const { resolveDropboxAccessToken: resolveDropboxAccessToken3 } = await Promise.resolve().then(() => (init_dropbox_runtime(), dropbox_runtime_exports));
    const accessToken = payload.useEnv ? await resolveDropboxAccessToken3() : await resolveDropboxAccessToken3(payload.accessToken);
    const result = await testDropboxCredentials(accessToken);
    sendJson(res, 200, result);
  } catch (error) {
    logApiError("test-dropbox-credentials", error);
    sendJson(res, 500, {
      success: false,
      message: "Dropbox credential test failed."
    });
  }
  return true;
};
var handleResetWorkspace = async (req, res) => {
  if (req.method !== "POST") {
    return false;
  }
  try {
    const result = await resetWorkspaceDataFiles();
    sendJson(res, 200, result);
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
var API_ROUTES = [
  { path: "/api/health", handler: handleHealth },
  { path: "/api/delete-published-record", handler: handleDeletePublishedRecord },
  { path: "/api/local-publish", handler: handleLocalPublish },
  { path: "/api/publish-runtime", handler: handlePublishRuntime },
  { path: "/api/scan-masjid-site", handler: handleScanMasjidSite },
  { path: "/api/scan-mega-all", handler: handleScanMegaAll },
  { path: "/api/scan-mega", handler: handleScanMega },
  { path: "/api/mega-enrich", handler: handleMegaEnrich },
  { path: "/api/mega-repair", handler: handleMegaRepair },
  { path: "/api/mega-verify", handler: handleMegaVerify },
  { path: "/api/scan-live-masjid", handler: handleScanLiveMasjid },
  { path: "/api/embed-metadata", handler: handleEmbedMetadata },
  { path: "/api/proxy-audio", handler: handleProxyAudio },
  { path: "/api/test-dropbox-credentials", handler: handleTestDropboxCredentials },
  { path: "/api/reset-workspace", handler: handleResetWorkspace }
];
var handleApiRequest = async (req, res) => {
  if (!verifyApiAuth(req, res)) {
    return true;
  }
  const pathname = getRequestUrl(req).pathname;
  const route = API_ROUTES.find((entry) => entry.path === pathname);
  if (!route) {
    return false;
  }
  const handled = await route.handler(req, res);
  if (!handled) {
    sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }
  return true;
};

// worker/api-plugin.mjs
var createApiServerPlugin = () => ({
  name: "hilal-api-server",
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.startsWith("/api/")) {
        next();
        return;
      }
      const handled = await handleApiRequest(req, res);
      if (!handled) {
        next();
      }
    });
  }
});

// vite.config.ts
init_api_client();
var __vite_injected_original_dirname = "C:\\Users\\simte\\Documents\\Gitkraken\\C\\hilal-updates";
var vite_config_default = defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const publishApiBaseUrl = env.VITE_PUBLISH_API_BASE_URL?.trim() || process.env.API_BASE_URL?.trim() || (mode === "production" ? DEFAULT_PRODUCTION_API_BASE_URL : "");
  const apiSecret = env.VITE_API_SECRET?.trim() || process.env.API_SECRET?.trim() || "";
  const envDefines = {};
  if (publishApiBaseUrl) {
    envDefines["import.meta.env.VITE_PUBLISH_API_BASE_URL"] = JSON.stringify(publishApiBaseUrl);
  }
  if (apiSecret) {
    envDefines["import.meta.env.VITE_API_SECRET"] = JSON.stringify(apiSecret);
  }
  return {
    server: {
      host: "::",
      port: 8080
    },
    plugins: [
      react(),
      mode === "development" && componentTagger(),
      mode === "development" && createApiServerPlugin()
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path14.resolve(__vite_injected_original_dirname, "./src")
      }
    },
    define: Object.keys(envDefines).length > 0 ? envDefines : void 0
  };
});
export {
  vite_config_default as default
};
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsid29ya2VyL2h0dHAuanMiLCAid29ya2VyL2Ryb3Bib3gtYXV0aC5qcyIsICJ3b3JrZXIvZHJvcGJveC1ydW50aW1lLmpzIiwgInNyYy9saWIvYXBpLWNsaWVudC50cyIsICJzcmMvbGliL2F1ZGlvLXNvdXJjZXMvY29uZmlnLnRzIiwgInNyYy9saWIvYXVkaW8tc291cmNlcy9zaGFyZWQudHMiLCAic3JjL2xpYi9hdWRpby1zb3VyY2VzL21hc2ppZC1zaXRlLnRzIiwgInNyYy9saWIvYXVkaW8tc291cmNlcy9saXZlLW1hc2ppZC50cyIsICJ2aXRlLmNvbmZpZy50cyIsICJ3b3JrZXIvYXBpLXJvdXRlcy5tanMiLCAid29ya2VyL2NhcHRpdmF0ZS9ydW50aW1lLmpzIiwgIndvcmtlci9jYXB0aXZhdGUvc2hhcmVkLmpzIiwgIndvcmtlci9sb2NhbC1wdWJsaXNoLXNlcnZpY2UuanMiLCAid29ya2VyL2NhcHRpdmF0ZS9ydW4uanMiLCAid29ya2VyL2NhcHRpdmF0ZS9wdWJsaXNoZXIuanMiLCAid29ya2VyL2NhcHRpdmF0ZS9yb3V0aW5nLmpzIiwgIndvcmtlci9kcm9wYm94LXVwbG9hZC1zZXJ2aWNlLmpzIiwgIndvcmtlci9hdWRpby1vdXRwdXQtY29uZmlnLmpzIiwgIndvcmtlci9lbWJlZC1tZXRhZGF0YS1zZXJ2aWNlLmpzIiwgIndvcmtlci9zdHJpcC1pZDMtdGFncy5qcyIsICJ3b3JrZXIvdHJhbnNjb2RlLWF1ZGlvLmpzIiwgIndvcmtlci9wcmVwYXJlLWF1ZGlvLWZvci1vdXRwdXQuanMiLCAid29ya2VyL2xvYWQtYXJ0d29yay1idWZmZXIuanMiLCAid29ya2VyL2NhdGVnb3J5LXRodW1ibmFpbC5qcyIsICJ3b3JrZXIvZmV0Y2gtcmVtb3RlLWF1ZGlvLmpzIiwgIndvcmtlci9tZWdhLXNoYXJlZC11dGlscy5qcyIsICJ3b3JrZXIvbWVnYS1hdXRoLmpzIiwgIndvcmtlci9tZWdhLXJ1bnRpbWUuanMiLCAid29ya2VyL21lZ2EtcmVwYWlyLXNlcnZpY2UuanMiLCAid29ya2VyL21lZ2EtcXVldWUuanMiLCAid29ya2VyL3ByZXBhcmVkLWF1ZGlvLXN0b3JlLmpzIiwgIndvcmtlci9wdWJsaXNoLWJyaWRnZS5qcyIsICJ3b3JrZXIvYXVkaW8tcGlwZWxpbmUtcHJvZ3Jlc3MuanMiLCAid29ya2VyL21lZ2Etc2Nhbi1zZXJ2aWNlLmpzIiwgIndvcmtlci9tZWdhLWVucmljaC1zZXJ2aWNlLmpzIiwgIndvcmtlci9yZXNldC13b3Jrc3BhY2UtZGF0YS5qcyIsICJ3b3JrZXIvbG9hZC1lbnYuanMiLCAid29ya2VyL2FwaS11dGlscy5tanMiLCAid29ya2VyL2FwaS1hdXRoLm1qcyIsICJ3b3JrZXIvcHJveHktYXVkaW8tcG9saWN5Lm1qcyIsICJ3b3JrZXIvYXBpLXBsdWdpbi5tanMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclxcXFxodHRwLmpzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9zaW10ZS9Eb2N1bWVudHMvR2l0a3Jha2VuL0MvaGlsYWwtdXBkYXRlcy93b3JrZXIvaHR0cC5qc1wiOy8qKlxyXG4gKiBmZXRjaCB3cmFwcGVyIHRoYXQgYWJvcnRzIGFmdGVyIGEgdGltZW91dCBzbyBhIGh1bmcgdXBzdHJlYW0gbmV2ZXIgYmxvY2tzIHRoZVxyXG4gKiBkZXYgc2VydmVyIGluZGVmaW5pdGVseS5cclxuICpcclxuICogQHBhcmFtIHtzdHJpbmcgfCBVUkx9IHVybFxyXG4gKiBAcGFyYW0ge1JlcXVlc3RJbml0fSBbb3B0aW9uc11cclxuICogQHBhcmFtIHtudW1iZXJ9IFt0aW1lb3V0TXNdIC0gZGVmYXVsdHMgdG8gMzBzOyB1c2UgYSBsYXJnZXIgdmFsdWUgZm9yIGxhcmdlIGRvd25sb2Fkcy5cclxuICogQHJldHVybnMge1Byb21pc2U8UmVzcG9uc2U+fVxyXG4gKi9cclxuZXhwb3J0IGNvbnN0IGZldGNoV2l0aFRpbWVvdXQgPSBhc3luYyAodXJsLCBvcHRpb25zID0ge30sIHRpbWVvdXRNcyA9IDMwXzAwMCkgPT4ge1xyXG4gIGNvbnN0IGNvbnRyb2xsZXIgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XHJcbiAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IGNvbnRyb2xsZXIuYWJvcnQoKSwgdGltZW91dE1zKTtcclxuXHJcbiAgdHJ5IHtcclxuICAgIHJldHVybiBhd2FpdCBmZXRjaCh1cmwsIHsgLi4ub3B0aW9ucywgc2lnbmFsOiBjb250cm9sbGVyLnNpZ25hbCB9KTtcclxuICB9IGNhdGNoIChlcnJvcikge1xyXG4gICAgaWYgKGVycm9yIGluc3RhbmNlb2YgRXJyb3IgJiYgZXJyb3IubmFtZSA9PT0gXCJBYm9ydEVycm9yXCIpIHtcclxuICAgICAgdGhyb3cgbmV3IEVycm9yKGBSZXF1ZXN0IHRvICR7U3RyaW5nKHVybCl9IHRpbWVkIG91dCBhZnRlciAke01hdGgucm91bmQodGltZW91dE1zIC8gMTAwMCl9cy5gKTtcclxuICAgIH1cclxuICAgIHRocm93IGVycm9yO1xyXG4gIH0gZmluYWxseSB7XHJcbiAgICBjbGVhclRpbWVvdXQodGltZXIpO1xyXG4gIH1cclxufTtcclxuXHJcbi8qKiBUaW1lb3V0IGZvciBsYXJnZSBtZWRpYSBkb3dubG9hZHMgd2hlcmUgMzBzIGlzIHRvbyBhZ2dyZXNzaXZlLiAqL1xyXG5leHBvcnQgY29uc3QgQVVESU9fRkVUQ0hfVElNRU9VVF9NUyA9IDUgKiA2MF8wMDA7XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcZHJvcGJveC1hdXRoLmpzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9zaW10ZS9Eb2N1bWVudHMvR2l0a3Jha2VuL0MvaGlsYWwtdXBkYXRlcy93b3JrZXIvZHJvcGJveC1hdXRoLmpzXCI7aW1wb3J0IHsgZmV0Y2hXaXRoVGltZW91dCB9IGZyb20gXCIuL2h0dHAuanNcIjtcclxuXHJcbmNvbnN0IERST1BCT1hfVE9LRU5fVVJMID0gXCJodHRwczovL2FwaS5kcm9wYm94YXBpLmNvbS9vYXV0aDIvdG9rZW5cIjtcclxuY29uc3QgUkVGUkVTSF9CVUZGRVJfTVMgPSA2MF8wMDA7XHJcblxyXG5sZXQgY2FjaGVkQWNjZXNzVG9rZW4gPSBudWxsO1xyXG5sZXQgZXhwaXJlc0F0TXMgPSAwO1xyXG5cclxuY29uc3QgcmVhZFRva2VuUGF5bG9hZCA9IGFzeW5jIChyZXNwb25zZSkgPT4ge1xyXG4gIGNvbnN0IHRleHQgPSBhd2FpdCByZXNwb25zZS50ZXh0KCk7XHJcblxyXG4gIHRyeSB7XHJcbiAgICByZXR1cm4gSlNPTi5wYXJzZSh0ZXh0KTtcclxuICB9IGNhdGNoIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihgRHJvcGJveCB0b2tlbiByZXNwb25zZSB3YXMgbm90IEpTT046ICR7dGV4dC5zbGljZSgwLCAyMDApfWApO1xyXG4gIH1cclxufTtcclxuXHJcbmV4cG9ydCBjb25zdCByZWZyZXNoRHJvcGJveEFjY2Vzc1Rva2VuID0gYXN5bmMgKHsgYXBwS2V5LCBhcHBTZWNyZXQsIHJlZnJlc2hUb2tlbiB9KSA9PiB7XHJcbiAgaWYgKCFhcHBLZXkgfHwgIWFwcFNlY3JldCB8fCAhcmVmcmVzaFRva2VuKSB7XHJcbiAgICB0aHJvdyBuZXcgRXJyb3IoXCJEcm9wYm94IHJlZnJlc2ggdG9rZW4gZmxvdyByZXF1aXJlcyBhcHAga2V5LCBhcHAgc2VjcmV0LCBhbmQgcmVmcmVzaCB0b2tlbi5cIik7XHJcbiAgfVxyXG5cclxuICBjb25zdCBib2R5ID0gbmV3IFVSTFNlYXJjaFBhcmFtcyh7XHJcbiAgICBncmFudF90eXBlOiBcInJlZnJlc2hfdG9rZW5cIixcclxuICAgIHJlZnJlc2hfdG9rZW46IHJlZnJlc2hUb2tlbixcclxuICAgIGNsaWVudF9pZDogYXBwS2V5LFxyXG4gICAgY2xpZW50X3NlY3JldDogYXBwU2VjcmV0LFxyXG4gIH0pO1xyXG5cclxuICBjb25zdCByZXNwb25zZSA9IGF3YWl0IGZldGNoV2l0aFRpbWVvdXQoRFJPUEJPWF9UT0tFTl9VUkwsIHtcclxuICAgIG1ldGhvZDogXCJQT1NUXCIsXHJcbiAgICBoZWFkZXJzOiB7XHJcbiAgICAgIFwiQ29udGVudC1UeXBlXCI6IFwiYXBwbGljYXRpb24veC13d3ctZm9ybS11cmxlbmNvZGVkXCIsXHJcbiAgICB9LFxyXG4gICAgYm9keSxcclxuICB9KTtcclxuXHJcbiAgY29uc3QgcGF5bG9hZCA9IGF3YWl0IHJlYWRUb2tlblBheWxvYWQocmVzcG9uc2UpO1xyXG5cclxuICBpZiAoIXJlc3BvbnNlLm9rIHx8ICFwYXlsb2FkLmFjY2Vzc190b2tlbikge1xyXG4gICAgY29uc3QgZGV0YWlsID0gcGF5bG9hZC5lcnJvcl9kZXNjcmlwdGlvbiB8fCBwYXlsb2FkLmVycm9yIHx8IEpTT04uc3RyaW5naWZ5KHBheWxvYWQpO1xyXG4gICAgdGhyb3cgbmV3IEVycm9yKGBEcm9wYm94IHRva2VuIHJlZnJlc2ggZmFpbGVkICgke3Jlc3BvbnNlLnN0YXR1c30pOiAke2RldGFpbH1gKTtcclxuICB9XHJcblxyXG4gIHJldHVybiB7XHJcbiAgICBhY2Nlc3NUb2tlbjogcGF5bG9hZC5hY2Nlc3NfdG9rZW4sXHJcbiAgICBleHBpcmVzSW46IE51bWJlcihwYXlsb2FkLmV4cGlyZXNfaW4pIHx8IDE0XzQwMCxcclxuICB9O1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IHJlc29sdmVEcm9wYm94QWNjZXNzVG9rZW4gPSBhc3luYyAoe1xyXG4gIGFwcEtleSxcclxuICBhcHBTZWNyZXQsXHJcbiAgcmVmcmVzaFRva2VuLFxyXG4gIGxlZ2FjeUFjY2Vzc1Rva2VuLFxyXG4gIG92ZXJyaWRlQWNjZXNzVG9rZW4sXHJcbn0pID0+IHtcclxuICBjb25zdCB0cmltbWVkT3ZlcnJpZGUgPSBvdmVycmlkZUFjY2Vzc1Rva2VuPy50cmltKCk7XHJcbiAgaWYgKHRyaW1tZWRPdmVycmlkZSkge1xyXG4gICAgcmV0dXJuIHRyaW1tZWRPdmVycmlkZTtcclxuICB9XHJcblxyXG4gIGNvbnN0IHRyaW1tZWRMZWdhY3kgPSBsZWdhY3lBY2Nlc3NUb2tlbj8udHJpbSgpO1xyXG4gIGNvbnN0IGhhc1JlZnJlc2hGbG93ID0gQm9vbGVhbihhcHBLZXkgJiYgYXBwU2VjcmV0ICYmIHJlZnJlc2hUb2tlbik7XHJcblxyXG4gIGlmIChoYXNSZWZyZXNoRmxvdykge1xyXG4gICAgaWYgKGNhY2hlZEFjY2Vzc1Rva2VuICYmIERhdGUubm93KCkgPCBleHBpcmVzQXRNcyAtIFJFRlJFU0hfQlVGRkVSX01TKSB7XHJcbiAgICAgIHJldHVybiBjYWNoZWRBY2Nlc3NUb2tlbjtcclxuICAgIH1cclxuXHJcbiAgICBjb25zdCByZWZyZXNoZWQgPSBhd2FpdCByZWZyZXNoRHJvcGJveEFjY2Vzc1Rva2VuKHsgYXBwS2V5LCBhcHBTZWNyZXQsIHJlZnJlc2hUb2tlbiB9KTtcclxuICAgIGNhY2hlZEFjY2Vzc1Rva2VuID0gcmVmcmVzaGVkLmFjY2Vzc1Rva2VuO1xyXG4gICAgZXhwaXJlc0F0TXMgPSBEYXRlLm5vdygpICsgcmVmcmVzaGVkLmV4cGlyZXNJbiAqIDEwMDA7XHJcbiAgICByZXR1cm4gY2FjaGVkQWNjZXNzVG9rZW47XHJcbiAgfVxyXG5cclxuICBpZiAodHJpbW1lZExlZ2FjeSkge1xyXG4gICAgcmV0dXJuIHRyaW1tZWRMZWdhY3k7XHJcbiAgfVxyXG5cclxuICB0aHJvdyBuZXcgRXJyb3IoXHJcbiAgICBcIkRyb3Bib3ggaXMgbm90IGNvbmZpZ3VyZWQuIEFkZCBEUk9QQk9YX1JFRlJFU0hfVE9LRU4gKHdpdGggYXBwIGtleSArIHNlY3JldCkgb3IgRFJPUEJPWF9BQ0NFU1NfVE9LRU4gdG8gLmVudi5cIixcclxuICApO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGNsZWFyRHJvcGJveEFjY2Vzc1Rva2VuQ2FjaGUgPSAoKSA9PiB7XHJcbiAgY2FjaGVkQWNjZXNzVG9rZW4gPSBudWxsO1xyXG4gIGV4cGlyZXNBdE1zID0gMDtcclxufTtcclxuIiwgImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclxcXFxkcm9wYm94LXJ1bnRpbWUuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9kcm9wYm94LXJ1bnRpbWUuanNcIjsvKipcclxuICogRHJvcGJveCBSdW50aW1lIENvbmZpZ3VyYXRpb25cclxuICogUmVhZHMgRHJvcGJveCBjcmVkZW50aWFscyBmcm9tIGVudmlyb25tZW50IHZhcmlhYmxlc1xyXG4gKi9cclxuXHJcbmltcG9ydCBkb3RlbnYgZnJvbSBcImRvdGVudlwiO1xyXG5pbXBvcnQgcGF0aCBmcm9tIFwicGF0aFwiO1xyXG5pbXBvcnQgeyBmaWxlVVJMVG9QYXRoIH0gZnJvbSBcInVybFwiO1xyXG5pbXBvcnQgeyByZXNvbHZlRHJvcGJveEFjY2Vzc1Rva2VuIGFzIHJlc29sdmVBY2Nlc3NUb2tlbiB9IGZyb20gXCIuL2Ryb3Bib3gtYXV0aC5qc1wiO1xyXG5cclxuY29uc3QgX19maWxlbmFtZSA9IGZpbGVVUkxUb1BhdGgoaW1wb3J0Lm1ldGEudXJsKTtcclxuY29uc3QgX19kaXJuYW1lID0gcGF0aC5kaXJuYW1lKF9fZmlsZW5hbWUpO1xyXG5jb25zdCBlbnZQYXRoID0gcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgXCIuLi8uZW52XCIpO1xyXG5jb25zdCBlbnZMb2NhbFBhdGggPSBwYXRoLnJlc29sdmUoX19kaXJuYW1lLCBcIi4uLy5lbnYubG9jYWxcIik7XHJcblxyXG5jb25zdCByZWxvYWREcm9wYm94RW52ID0gKCkgPT4ge1xyXG4gIGRvdGVudi5jb25maWcoeyBwYXRoOiBlbnZQYXRoIH0pO1xyXG4gIGRvdGVudi5jb25maWcoeyBwYXRoOiBlbnZMb2NhbFBhdGgsIG92ZXJyaWRlOiB0cnVlIH0pO1xyXG59O1xyXG5cclxuY29uc3QgcmVhZERyb3Bib3hFbnYgPSAoKSA9PiB7XHJcbiAgcmVsb2FkRHJvcGJveEVudigpO1xyXG5cclxuICBjb25zdCBhcHBLZXkgPSBwcm9jZXNzLmVudi5EUk9QQk9YX0FQUF9LRVkgfHwgcHJvY2Vzcy5lbnYuRFJPUEJPWF9BUElfS0VZIHx8IFwiXCI7XHJcbiAgY29uc3QgYXBwU2VjcmV0ID0gcHJvY2Vzcy5lbnYuRFJPUEJPWF9BUFBfU0VDUkVUIHx8IFwiXCI7XHJcbiAgY29uc3QgcmVmcmVzaFRva2VuID0gcHJvY2Vzcy5lbnYuRFJPUEJPWF9SRUZSRVNIX1RPS0VOIHx8IFwiXCI7XHJcbiAgY29uc3QgbGVnYWN5QWNjZXNzVG9rZW4gPSBwcm9jZXNzLmVudi5EUk9QQk9YX0FDQ0VTU19UT0tFTiB8fCBcIlwiO1xyXG5cclxuICByZXR1cm4ge1xyXG4gICAgYXBwS2V5LFxyXG4gICAgYXBwU2VjcmV0LFxyXG4gICAgcmVmcmVzaFRva2VuLFxyXG4gICAgbGVnYWN5QWNjZXNzVG9rZW4sXHJcbiAgICB1cGxvYWRGb2xkZXI6IHByb2Nlc3MuZW52LkRST1BCT1hfVVBMT0FEX0ZPTERFUl9ISUxBTCB8fCBwcm9jZXNzLmVudi5EUk9QQk9YX1VQTE9BRF9GT0xERVIgfHwgXCIvaUhpbGFsXCIsXHJcbiAgICBzaGFyZVVybDogcHJvY2Vzcy5lbnYuRFJPUEJPWF9TSEFSRV9VUkwgfHwgXCJcIixcclxuICAgIHVzZXNSZWZyZXNoVG9rZW46IEJvb2xlYW4oYXBwS2V5ICYmIGFwcFNlY3JldCAmJiByZWZyZXNoVG9rZW4pLFxyXG4gICAgY29uZmlndXJlZDogQm9vbGVhbihcclxuICAgICAgKGFwcEtleSAmJiBhcHBTZWNyZXQgJiYgcmVmcmVzaFRva2VuKSB8fCBsZWdhY3lBY2Nlc3NUb2tlbixcclxuICAgICksXHJcbiAgfTtcclxufTtcclxuXHJcbi8qKlxyXG4gKiBHZXQgRHJvcGJveCBjb25maWd1cmF0aW9uIGZyb20gZW52aXJvbm1lbnQgdmFyaWFibGVzXHJcbiAqL1xyXG5leHBvcnQgZnVuY3Rpb24gZ2V0RHJvcGJveFJ1bnRpbWVDb25maWcoKSB7XHJcbiAgY29uc3QgZW52ID0gcmVhZERyb3Bib3hFbnYoKTtcclxuXHJcbiAgcmV0dXJuIHtcclxuICAgIGFwcEtleTogZW52LmFwcEtleSxcclxuICAgIGFwcFNlY3JldDogZW52LmFwcFNlY3JldCxcclxuICAgIHJlZnJlc2hUb2tlbjogZW52LnJlZnJlc2hUb2tlbixcclxuICAgIGFjY2Vzc1Rva2VuOiBlbnYubGVnYWN5QWNjZXNzVG9rZW4sXHJcbiAgICB1cGxvYWRGb2xkZXI6IGVudi51cGxvYWRGb2xkZXIsXHJcbiAgICBzaGFyZVVybDogZW52LnNoYXJlVXJsLFxyXG4gICAgdXNlc1JlZnJlc2hUb2tlbjogZW52LnVzZXNSZWZyZXNoVG9rZW4sXHJcbiAgICBjb25maWd1cmVkOiBlbnYuY29uZmlndXJlZCxcclxuICB9O1xyXG59XHJcblxyXG4vKipcclxuICogUmVzb2x2ZSBhIHNob3J0LWxpdmVkIERyb3Bib3ggYWNjZXNzIHRva2VuIChyZWZyZXNoIGZsb3cgb3IgbGVnYWN5IHN0YXRpYyB0b2tlbikuXHJcbiAqL1xyXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZURyb3Bib3hBY2Nlc3NUb2tlbihvdmVycmlkZUFjY2Vzc1Rva2VuKSB7XHJcbiAgY29uc3QgZW52ID0gcmVhZERyb3Bib3hFbnYoKTtcclxuXHJcbiAgcmV0dXJuIHJlc29sdmVBY2Nlc3NUb2tlbih7XHJcbiAgICBhcHBLZXk6IGVudi5hcHBLZXksXHJcbiAgICBhcHBTZWNyZXQ6IGVudi5hcHBTZWNyZXQsXHJcbiAgICByZWZyZXNoVG9rZW46IGVudi5yZWZyZXNoVG9rZW4sXHJcbiAgICBsZWdhY3lBY2Nlc3NUb2tlbjogZW52LmxlZ2FjeUFjY2Vzc1Rva2VuLFxyXG4gICAgb3ZlcnJpZGVBY2Nlc3NUb2tlbixcclxuICB9KTtcclxufVxyXG5cclxuLyoqXHJcbiAqIFZhbGlkYXRlIERyb3Bib3ggcnVudGltZSBjb25maWd1cmF0aW9uXHJcbiAqL1xyXG5leHBvcnQgZnVuY3Rpb24gdmFsaWRhdGVEcm9wYm94UnVudGltZSgpIHtcclxuICBjb25zdCBjb25maWcgPSBnZXREcm9wYm94UnVudGltZUNvbmZpZygpO1xyXG5cclxuICBpZiAoIWNvbmZpZy5jb25maWd1cmVkKSB7XHJcbiAgICByZXR1cm4ge1xyXG4gICAgICBjb25maWd1cmVkOiBmYWxzZSxcclxuICAgICAgdmFsaWQ6IGZhbHNlLFxyXG4gICAgICB1c2VzUmVmcmVzaFRva2VuOiBmYWxzZSxcclxuICAgICAgbWVzc2FnZTogXCJEcm9wYm94IGNyZWRlbnRpYWxzIG5vdCBmb3VuZCBpbiAuZW52IG9yIC5lbnYubG9jYWxcIixcclxuICAgIH07XHJcbiAgfVxyXG5cclxuICByZXR1cm4ge1xyXG4gICAgY29uZmlndXJlZDogdHJ1ZSxcclxuICAgIHZhbGlkOiB0cnVlLFxyXG4gICAgdXNlc1JlZnJlc2hUb2tlbjogY29uZmlnLnVzZXNSZWZyZXNoVG9rZW4sXHJcbiAgICB1cGxvYWRGb2xkZXI6IGNvbmZpZy51cGxvYWRGb2xkZXIsXHJcbiAgICBzaGFyZVVybDogY29uZmlnLnNoYXJlVXJsLFxyXG4gICAgbWVzc2FnZTogY29uZmlnLnVzZXNSZWZyZXNoVG9rZW5cclxuICAgICAgPyBcIkRyb3Bib3ggcmVmcmVzaCB0b2tlbiBjb25maWd1cmVkIChhY2Nlc3MgdG9rZW5zIGF1dG8tcmVuZXcpXCJcclxuICAgICAgOiBcIkRyb3Bib3ggc3RhdGljIGFjY2VzcyB0b2tlbiBjb25maWd1cmVkXCIsXHJcbiAgfTtcclxufVxyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHNyY1xcXFxsaWJcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHNyY1xcXFxsaWJcXFxcYXBpLWNsaWVudC50c1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvc3JjL2xpYi9hcGktY2xpZW50LnRzXCI7Y29uc3Qgdml0ZUVudiA9XHJcbiAgdHlwZW9mIGltcG9ydC5tZXRhICE9PSBcInVuZGVmaW5lZFwiICYmIGltcG9ydC5tZXRhLmVudiA/IGltcG9ydC5tZXRhLmVudiA6IHVuZGVmaW5lZDtcclxuXHJcbi8qKiBQdWJsaWMgUmFpbHdheSBBUEkgXHUyMDE0IG5vdCBhIHNlY3JldDsgdXNlZCB3aGVuIHRoZSBzdGF0aWMgaG9zdCBoYXMgbm8gL2FwaSByb3V0ZXMuICovXHJcbmV4cG9ydCBjb25zdCBERUZBVUxUX1BST0RVQ1RJT05fQVBJX0JBU0VfVVJMID1cclxuICBcImh0dHBzOi8vaGlsYWwtdXBkYXRlcy1wcm9kdWN0aW9uLnVwLnJhaWx3YXkuYXBwXCI7XHJcblxyXG5jb25zdCBjb25maWd1cmVkQXBpQmFzZVVybCA9ICh2aXRlRW52Py5WSVRFX1BVQkxJU0hfQVBJX0JBU0VfVVJMIGFzIHN0cmluZyB8IHVuZGVmaW5lZCk/LnRyaW0oKTtcclxuY29uc3QgY29uZmlndXJlZEFwaVNlY3JldCA9ICh2aXRlRW52Py5WSVRFX0FQSV9TRUNSRVQgYXMgc3RyaW5nIHwgdW5kZWZpbmVkKT8udHJpbSgpO1xyXG5cclxuY29uc3QgcmVzb2x2ZUFwaUJhc2VVcmwgPSAoKSA9PiB7XHJcbiAgY29uc3QgZXhwbGljaXQgPSBjb25maWd1cmVkQXBpQmFzZVVybD8ucmVwbGFjZSgvXFwvKyQvLCBcIlwiKSA/PyBcIlwiO1xyXG4gIGlmIChleHBsaWNpdCkge1xyXG4gICAgcmV0dXJuIGV4cGxpY2l0O1xyXG4gIH1cclxuXHJcbiAgLy8gTG92YWJsZSAvIHN0YXRpYyBob3N0cyBzZXJ2ZSBvbmx5IGluZGV4Lmh0bWwgXHUyMDE0IHByb2R1Y3Rpb24gYnVpbGRzIG11c3QgY2FsbCBSYWlsd2F5LlxyXG4gIGlmICh2aXRlRW52Py5QUk9EKSB7XHJcbiAgICByZXR1cm4gREVGQVVMVF9QUk9EVUNUSU9OX0FQSV9CQVNFX1VSTDtcclxuICB9XHJcblxyXG4gIHJldHVybiBcIlwiO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGdldEFwaVVybCA9IChwYXRoOiBzdHJpbmcpID0+IHtcclxuICBpZiAoIXBhdGguc3RhcnRzV2l0aChcIi9cIikpIHtcclxuICAgIHJldHVybiBwYXRoO1xyXG4gIH1cclxuXHJcbiAgY29uc3QgYXBpQmFzZVVybCA9IHJlc29sdmVBcGlCYXNlVXJsKCk7XHJcbiAgcmV0dXJuIGFwaUJhc2VVcmwgPyBgJHthcGlCYXNlVXJsfSR7cGF0aH1gIDogcGF0aDtcclxufTtcclxuXHJcbmV4cG9ydCBjb25zdCByZWFkQXBpSnNvbiA9IGFzeW5jIDxUPihyZXNwb25zZTogUmVzcG9uc2UpOiBQcm9taXNlPFQ+ID0+IHtcclxuICBjb25zdCB0ZXh0ID0gYXdhaXQgcmVzcG9uc2UudGV4dCgpO1xyXG4gIGNvbnN0IHRyaW1tZWQgPSB0ZXh0LnRyaW1TdGFydCgpO1xyXG5cclxuICBpZiAoXHJcbiAgICB0cmltbWVkLnN0YXJ0c1dpdGgoXCI8IVwiKSB8fFxyXG4gICAgdHJpbW1lZC50b0xvd2VyQ2FzZSgpLnN0YXJ0c1dpdGgoXCI8aHRtbFwiKSB8fFxyXG4gICAgdHJpbW1lZC50b0xvd2VyQ2FzZSgpLnN0YXJ0c1dpdGgoXCI8IWRvY3R5cGVcIilcclxuICApIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihcclxuICAgICAgXCJBUEkgcmV0dXJuZWQgSFRNTCBpbnN0ZWFkIG9mIEpTT04uIFRoZSBzdGF0aWMgc2l0ZSBob3N0IGhhcyBubyAvYXBpIHJvdXRlcyBcdTIwMTQgcmVidWlsZCB3aXRoIHRoZSBsYXRlc3QgZnJvbnRlbmQgb3Igc2V0IFZJVEVfUFVCTElTSF9BUElfQkFTRV9VUkwgdG8geW91ciBSYWlsd2F5IEFQSSBVUkwuXCIsXHJcbiAgICApO1xyXG4gIH1cclxuXHJcbiAgdHJ5IHtcclxuICAgIHJldHVybiBKU09OLnBhcnNlKHRleHQpIGFzIFQ7XHJcbiAgfSBjYXRjaCAoZXJyb3IpIHtcclxuICAgIGlmIChlcnJvciBpbnN0YW5jZW9mIFN5bnRheEVycm9yKSB7XHJcbiAgICAgIHRocm93IG5ldyBFcnJvcihgSW52YWxpZCBKU09OIGZyb20gQVBJIChIVFRQICR7cmVzcG9uc2Uuc3RhdHVzfSkuYCk7XHJcbiAgICB9XHJcblxyXG4gICAgdGhyb3cgZXJyb3I7XHJcbiAgfVxyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGdldEFwaUF1dGhIZWFkZXJzID0gKCk6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPT4ge1xyXG4gIGlmICghY29uZmlndXJlZEFwaVNlY3JldCkge1xyXG4gICAgcmV0dXJuIHt9O1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIHtcclxuICAgIEF1dGhvcml6YXRpb246IGBCZWFyZXIgJHtjb25maWd1cmVkQXBpU2VjcmV0fWAsXHJcbiAgfTtcclxufTtcclxuXHJcbmV4cG9ydCBjb25zdCBhcHBlbmRBcGlBY2Nlc3NUb2tlbiA9ICh1cmw6IHN0cmluZykgPT4ge1xyXG4gIGlmICghY29uZmlndXJlZEFwaVNlY3JldCkge1xyXG4gICAgcmV0dXJuIHVybDtcclxuICB9XHJcblxyXG4gIGNvbnN0IHNlcGFyYXRvciA9IHVybC5pbmNsdWRlcyhcIj9cIikgPyBcIiZcIiA6IFwiP1wiO1xyXG4gIHJldHVybiBgJHt1cmx9JHtzZXBhcmF0b3J9YWNjZXNzX3Rva2VuPSR7ZW5jb2RlVVJJQ29tcG9uZW50KGNvbmZpZ3VyZWRBcGlTZWNyZXQpfWA7XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgYXBpRmV0Y2ggPSAocGF0aDogc3RyaW5nLCBpbml0OiBSZXF1ZXN0SW5pdCA9IHt9KSA9PiB7XHJcbiAgY29uc3QgaGVhZGVycyA9IG5ldyBIZWFkZXJzKGluaXQuaGVhZGVycyk7XHJcbiAgY29uc3QgYXV0aEhlYWRlcnMgPSBnZXRBcGlBdXRoSGVhZGVycygpO1xyXG5cclxuICBPYmplY3QuZW50cmllcyhhdXRoSGVhZGVycykuZm9yRWFjaCgoW2tleSwgdmFsdWVdKSA9PiB7XHJcbiAgICBpZiAoIWhlYWRlcnMuaGFzKGtleSkpIHtcclxuICAgICAgaGVhZGVycy5zZXQoa2V5LCB2YWx1ZSk7XHJcbiAgICB9XHJcbiAgfSk7XHJcblxyXG4gIHJldHVybiBmZXRjaChnZXRBcGlVcmwocGF0aCksIHtcclxuICAgIC4uLmluaXQsXHJcbiAgICBoZWFkZXJzLFxyXG4gIH0pO1xyXG59O1xyXG5cclxuLyoqIFByb3h5IGNyb3NzLW9yaWdpbiBhdWRpbyB0aHJvdWdoIHRoZSBkZXYvcHVibGlzaCBBUEkgc28gcGxheWJhY2sgYW5kIHRhZ2dpbmcgd29yay4gKi9cclxuZXhwb3J0IGNvbnN0IGdldFByb3hpZWRBdWRpb1VybCA9IChhdWRpb1VybD86IHN0cmluZykgPT4ge1xyXG4gIGlmICghYXVkaW9VcmwpIHtcclxuICAgIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgfVxyXG5cclxuICBpZiAodHlwZW9mIHdpbmRvdyAhPT0gXCJ1bmRlZmluZWRcIikge1xyXG4gICAgdHJ5IHtcclxuICAgICAgY29uc3QgdGFyZ2V0ID0gbmV3IFVSTChhdWRpb1VybCwgd2luZG93LmxvY2F0aW9uLm9yaWdpbik7XHJcbiAgICAgIGlmICh0YXJnZXQub3JpZ2luID09PSB3aW5kb3cubG9jYXRpb24ub3JpZ2luKSB7XHJcbiAgICAgICAgcmV0dXJuIGF1ZGlvVXJsO1xyXG4gICAgICB9XHJcbiAgICB9IGNhdGNoIChlcnJvcikge1xyXG4gICAgICBpZiAodml0ZUVudj8uREVWKSB7XHJcbiAgICAgICAgY29uc29sZS53YXJuKFwiW2dldFByb3hpZWRBdWRpb1VybF0gSW52YWxpZCBVUkwsIHVzaW5nIHByb3h5OlwiLCBhdWRpb1VybCwgZXJyb3IpO1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICByZXR1cm4gYXBwZW5kQXBpQWNjZXNzVG9rZW4oXHJcbiAgICBnZXRBcGlVcmwoYC9hcGkvcHJveHktYXVkaW8/dXJsPSR7ZW5jb2RlVVJJQ29tcG9uZW50KGF1ZGlvVXJsKX1gKSxcclxuICApO1xyXG59O1xyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHNyY1xcXFxsaWJcXFxcYXVkaW8tc291cmNlc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcc3JjXFxcXGxpYlxcXFxhdWRpby1zb3VyY2VzXFxcXGNvbmZpZy50c1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvc3JjL2xpYi9hdWRpby1zb3VyY2VzL2NvbmZpZy50c1wiO2ltcG9ydCB0eXBlIHsgTGl2ZU1hc2ppZFNvdXJjZUNvbmZpZywgTWFzamlkU2l0ZVNvdXJjZUNvbmZpZyB9IGZyb20gXCIuL3R5cGVzXCI7XHJcblxyXG5leHBvcnQgY29uc3QgTUlYTFJfUkVDT1JESU5HU19VUkwgPSBcImh0dHBzOi8vaWhpbGFsLm1peGxyLmNvbS9yZWNvcmRpbmdzXCI7XHJcbmV4cG9ydCBjb25zdCBNRUdBX0RSSVZFX1NIQVJFX1VSTCA9IFwiaHR0cHM6Ly9tZWdhLm56L2ZvbGRlci9KNE5XeWJMUyNuVzUtXzdiNGprRVhYaXJlVWRXY0tRXCI7XHJcblxyXG5leHBvcnQgY29uc3QgTUVHQV9GT0xERVJfTElOS1M6IEFycmF5PHsgc2VjdGlvbjogc3RyaW5nOyBzaGFyZVVybDogc3RyaW5nIH0+ID0gW1xyXG4gIHsgc2VjdGlvbjogXCJNb3JuaW5nXCIsIHNoYXJlVXJsOiBcImh0dHBzOi8vbWVnYS5uei9mb2xkZXIvSjROV3liTFMjblc1LV83YjRqa0VYWGlyZVVkV2NLUVwiIH0sXHJcbiAgeyBzZWN0aW9uOiBcIkp1bXVhaFwiLCBzaGFyZVVybDogXCJodHRwczovL21lZ2EubnovZm9sZGVyL0lnTWloWkRMI1R3a0V6Sml6NnlkLXF4UHlIbjJqSmdcIiB9LFxyXG4gIHsgc2VjdGlvbjogXCJTaHViZ3V6YXJpXCIsIHNoYXJlVXJsOiBcImh0dHBzOi8vbWVnYS5uei9mb2xkZXIvWTRFSENENkIjTkZUeUNPdEgwc3l5WTFvSVNMN0dHQVwiIH0sXHJcbiAgeyBzZWN0aW9uOiBcIlNwZWNpYWxcIiwgc2hhcmVVcmw6IFwiaHR0cHM6Ly9tZWdhLm56L2ZvbGRlci9JME5IZ2FqSyNKSEdvaVZNVzYzZWdGU1EyaTl1d3pBXCIgfSxcclxuICB7IHNlY3Rpb246IFwiSmFsc2FcIiwgc2hhcmVVcmw6IFwiaHR0cHM6Ly9tZWdhLm56L2ZvbGRlci9kdGxuR2FwWSNHZDRFbld4b1YzWFROMzJ3YW9NcDZ3XCIgfSxcclxuXTtcclxuXHJcbmV4cG9ydCBjb25zdCBNQVNKSURfU0lURV9TQ0FOX1VSTCA9IFwiaHR0cHM6Ly9hbGhpbGFsLmNvLnphLzIwMjYuaHRtbFwiO1xyXG5cclxuZXhwb3J0IGNvbnN0IE1JWExSX1NPVVJDRV9DT05GSUcgPSB7XHJcbiAgbmFtZTogXCJNaXhsclwiLFxyXG4gIHJlY29yZGluZ3NVcmw6IE1JWExSX1JFQ09SRElOR1NfVVJMLFxyXG4gIHNjYW5JbnRlcnZhbE1pbnV0ZXM6IDEwLFxyXG59IGFzIGNvbnN0O1xyXG5cclxuZXhwb3J0IGNvbnN0IExJVkVfTUFTSklEX1NPVVJDRV9DT05GSUc6IExpdmVNYXNqaWRTb3VyY2VDb25maWcgPSB7XHJcbiAgbmFtZTogXCJMaXZlIE1hc2ppZFwiLFxyXG4gIHNsdWc6IFwiaWhpbGFsXCIsXHJcbiAgcmVjb3JkaW5nc1VybDogXCJodHRwczovL3d3dy5saXZlbWFzamlkLmNvbS9paGlsYWxcIixcclxuICBjZG5CYXNlVXJsOiBcImh0dHBzOi8vY2RuLmxpdmVtYXNqaWQuY29tL2loaWxhbFwiLFxyXG4gIHNjYW5JbnRlcnZhbE1pbnV0ZXM6IDEwLFxyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IE1BU0pJRF9TSVRFX1NPVVJDRV9DT05GSUc6IE1hc2ppZFNpdGVTb3VyY2VDb25maWcgPSB7XHJcbiAgbmFtZTogXCJNYXNqaWQgU2l0ZVwiLFxyXG4gIGJhc2VVcmw6IFwiaHR0cHM6Ly9hbGhpbGFsLmNvLnphXCIsXHJcbiAgeWVhcjogMjAyNixcclxuICBwYWdlczogW1xyXG4gICAgeyBsYWJlbDogXCJGYWpyXCIsIHNsdWc6IFwiZmFqclwiLCBwYXR0ZXJuOiBcInt5ZWFyfXtzbHVnfS5odG1sXCIgfSxcclxuICAgIHsgbGFiZWw6IFwiSnVtdWFoXCIsIHNsdWc6IFwianVtdWFoXCIsIHBhdHRlcm46IFwie3llYXJ9e3NsdWd9Lmh0bWxcIiB9LFxyXG4gICAgeyBsYWJlbDogXCJOaWthaFwiLCBzbHVnOiBcIm5pa2Foc1wiLCBwYXR0ZXJuOiBcInt5ZWFyfXtzbHVnfS5odG1sXCIgfSxcclxuICAgIHsgbGFiZWw6IFwiU3BlY2lhbFwiLCBzbHVnOiBcInNwZWNpYWxcIiwgcGF0dGVybjogXCJ7eWVhcn17c2x1Z30uaHRtbFwiIH0sXHJcbiAgXSxcclxufTtcclxuXHJcbmV4cG9ydCBjb25zdCBNSVhMUl9FTVBUWV9QQUdFX0NPTlRFTlQgPSBcImloaWxhbCBkb2VzIG5vdCBoYXZlIGFueSByZWNvcmRpbmdzLlwiO1xyXG5cclxuZXhwb3J0IGNvbnN0IERFRkFVTFRfU0NBTl9MSU1JVCA9IDU7XHJcblxyXG5leHBvcnQgY29uc3QgTElWRV9NQVNKSURfUlNTX0ZFRURfSVRFTVMgPSA4MDtcclxuXHJcbmV4cG9ydCBjb25zdCBMSVZFX01BU0pJRF9SU1NfVVJMID0gYGh0dHBzOi8vd3d3LmxpdmVtYXNqaWQuY29tL2FwaS9nZXRfbW91bnRyZWNvcmRpbmdzLnBocD9tb3VudG5hbWU9JHtMSVZFX01BU0pJRF9TT1VSQ0VfQ09ORklHLnNsdWd9JmZlZWRpdGVtcz0ke0xJVkVfTUFTSklEX1JTU19GRUVEX0lURU1TfWA7XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcc3JjXFxcXGxpYlxcXFxhdWRpby1zb3VyY2VzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFxzcmNcXFxcbGliXFxcXGF1ZGlvLXNvdXJjZXNcXFxcc2hhcmVkLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9zaW10ZS9Eb2N1bWVudHMvR2l0a3Jha2VuL0MvaGlsYWwtdXBkYXRlcy9zcmMvbGliL2F1ZGlvLXNvdXJjZXMvc2hhcmVkLnRzXCI7aW1wb3J0IHR5cGUgeyBTb3VyY2VGZXRjaGVyLCBTb3VyY2VTY2FuU3VtbWFyeSB9IGZyb20gXCIuL3R5cGVzXCI7XHJcblxyXG5leHBvcnQgY29uc3QgaXNCcm93c2VyUnVudGltZSA9IHR5cGVvZiBnbG9iYWxUaGlzLndpbmRvdyAhPT0gXCJ1bmRlZmluZWRcIjtcclxuXHJcbmV4cG9ydCBjb25zdCBkZWZhdWx0U291cmNlRmV0Y2hlcjogU291cmNlRmV0Y2hlciA9IGFzeW5jIChpbnB1dDogc3RyaW5nKSA9PiB7XHJcbiAgY29uc3QgcmVzcG9uc2UgPSBhd2FpdCBmZXRjaChpbnB1dCk7XHJcblxyXG4gIHJldHVybiB7XHJcbiAgICBvazogcmVzcG9uc2Uub2ssXHJcbiAgICBzdGF0dXM6IHJlc3BvbnNlLnN0YXR1cyxcclxuICAgIHRleHQ6ICgpID0+IHJlc3BvbnNlLnRleHQoKSxcclxuICB9O1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGdldFVuaXF1ZU1hdGNoZXMgPSAocGFnZUNvbnRlbnQ6IHN0cmluZywgcGF0dGVybjogUmVnRXhwKSA9PlxyXG4gIEFycmF5LmZyb20ocGFnZUNvbnRlbnQubWF0Y2hBbGwocGF0dGVybikpXHJcbiAgICAubWFwKG1hdGNoID0+IG1hdGNoWzBdLnRyaW0oKSlcclxuICAgIC5tYXAodmFsdWUgPT4gdmFsdWUucmVwbGFjZSgvXFxzKy9nLCBcIlwiKSlcclxuICAgIC5maWx0ZXIoKHZhbHVlLCBpbmRleCwgdmFsdWVzKSA9PiB2YWx1ZXMuaW5kZXhPZih2YWx1ZSkgPT09IGluZGV4KTtcclxuXHJcbmV4cG9ydCBjb25zdCBjcmVhdGVTb3VyY2VTY2FuU3VtbWFyeSA9ICh7XHJcbiAgc291cmNlTmFtZSxcclxuICBwcm92aWRlcixcclxuICBzY2FuVXJsLFxyXG4gIHNjYW5uZWRBdCxcclxuICB0cmFuc3BvcnQsXHJcbiAgc3RhdHVzLFxyXG4gIG1lc3NhZ2UsXHJcbiAgaXRlbXMsXHJcbn06IFNvdXJjZVNjYW5TdW1tYXJ5KTogU291cmNlU2NhblN1bW1hcnkgPT4gKHtcclxuICBzb3VyY2VOYW1lLFxyXG4gIHByb3ZpZGVyLFxyXG4gIHNjYW5VcmwsXHJcbiAgc2Nhbm5lZEF0LFxyXG4gIHRyYW5zcG9ydCxcclxuICBzdGF0dXMsXHJcbiAgbWVzc2FnZSxcclxuICBpdGVtcyxcclxufSk7XHJcblxyXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZmV0Y2hTb3VyY2VQYWdlKFxyXG4gIHVybDogc3RyaW5nLFxyXG4gIGZhbGxiYWNrUGFnZUNvbnRlbnQ6IHN0cmluZyxcclxuICBmZXRjaGVyOiBTb3VyY2VGZXRjaGVyID0gZGVmYXVsdFNvdXJjZUZldGNoZXIsXHJcbikge1xyXG4gIGlmIChpc0Jyb3dzZXJSdW50aW1lKSB7XHJcbiAgICByZXR1cm4ge1xyXG4gICAgICBwYWdlQ29udGVudDogZmFsbGJhY2tQYWdlQ29udGVudCxcclxuICAgICAgdHJhbnNwb3J0OiBcInNuYXBzaG90XCIgYXMgY29uc3QsXHJcbiAgICAgIGVycm9yTWVzc2FnZTogXCJCcm93c2VyIHJ1bnRpbWUgdXNlcyBhIGxvY2FsIHNuYXBzaG90IGJlY2F1c2UgZGlyZWN0IGNyb3NzLXNpdGUgZmV0Y2hlcyBhcmUgYmxvY2tlZC5cIixcclxuICAgIH07XHJcbiAgfVxyXG5cclxuICB0cnkge1xyXG4gICAgY29uc3QgcmVzcG9uc2UgPSBhd2FpdCBmZXRjaGVyKHVybCk7XHJcblxyXG4gICAgaWYgKCFyZXNwb25zZS5vaykge1xyXG4gICAgICB0aHJvdyBuZXcgRXJyb3IoYFJlcXVlc3QgZmFpbGVkIHdpdGggc3RhdHVzICR7cmVzcG9uc2Uuc3RhdHVzfWApO1xyXG4gICAgfVxyXG5cclxuICAgIHJldHVybiB7XHJcbiAgICAgIHBhZ2VDb250ZW50OiBhd2FpdCByZXNwb25zZS50ZXh0KCksXHJcbiAgICAgIHRyYW5zcG9ydDogXCJsaXZlXCIgYXMgY29uc3QsXHJcbiAgICAgIGVycm9yTWVzc2FnZTogdW5kZWZpbmVkLFxyXG4gICAgfTtcclxuICB9IGNhdGNoIChlcnJvcikge1xyXG4gICAgcmV0dXJuIHtcclxuICAgICAgcGFnZUNvbnRlbnQ6IGZhbGxiYWNrUGFnZUNvbnRlbnQsXHJcbiAgICAgIHRyYW5zcG9ydDogXCJzbmFwc2hvdFwiIGFzIGNvbnN0LFxyXG4gICAgICBlcnJvck1lc3NhZ2U6IGVycm9yIGluc3RhbmNlb2YgRXJyb3IgPyBlcnJvci5tZXNzYWdlIDogXCJTb3VyY2UgZmV0Y2ggZmFpbGVkXCIsXHJcbiAgICB9O1xyXG4gIH1cclxufVxyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHNyY1xcXFxsaWJcXFxcYXVkaW8tc291cmNlc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcc3JjXFxcXGxpYlxcXFxhdWRpby1zb3VyY2VzXFxcXG1hc2ppZC1zaXRlLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9zaW10ZS9Eb2N1bWVudHMvR2l0a3Jha2VuL0MvaGlsYWwtdXBkYXRlcy9zcmMvbGliL2F1ZGlvLXNvdXJjZXMvbWFzamlkLXNpdGUudHNcIjtpbXBvcnQgeyBhcGlGZXRjaCwgcmVhZEFwaUpzb24gfSBmcm9tIFwiLi4vYXBpLWNsaWVudFwiO1xyXG5pbXBvcnQgeyBERUZBVUxUX1NDQU5fTElNSVQsIE1BU0pJRF9TSVRFX1NDQU5fVVJMLCBNQVNKSURfU0lURV9TT1VSQ0VfQ09ORklHIH0gZnJvbSBcIi4vY29uZmlnXCI7XHJcbmltcG9ydCB7IGNyZWF0ZVNvdXJjZVNjYW5TdW1tYXJ5LCBkZWZhdWx0U291cmNlRmV0Y2hlciwgZ2V0VW5pcXVlTWF0Y2hlcywgaXNCcm93c2VyUnVudGltZSB9IGZyb20gXCIuL3NoYXJlZFwiO1xyXG5pbXBvcnQgdHlwZSB7XHJcbiAgTWFzamlkU2l0ZVBhZ2VDb25maWcsXHJcbiAgTWFzamlkU2l0ZVNvdXJjZUNvbmZpZyxcclxuICBTY2FuU291cmNlT3B0aW9ucyxcclxuICBTb3VyY2VGZXRjaGVyLFxyXG4gIFNvdXJjZVNjYW5JdGVtLFxyXG4gIFNvdXJjZVNjYW5TdW1tYXJ5LFxyXG59IGZyb20gXCIuL3R5cGVzXCI7XHJcblxyXG5mdW5jdGlvbiBidWlsZE1hc2ppZFNpdGVQYWdlVXJsKFxyXG4gIHBhZ2U6IE1hc2ppZFNpdGVQYWdlQ29uZmlnLFxyXG4gIHNvdXJjZTogTWFzamlkU2l0ZVNvdXJjZUNvbmZpZyA9IE1BU0pJRF9TSVRFX1NPVVJDRV9DT05GSUcsXHJcbikge1xyXG4gIGNvbnN0IGZpbGVOYW1lID0gcGFnZS5wYXR0ZXJuXHJcbiAgICAucmVwbGFjZShcInt5ZWFyfVwiLCBTdHJpbmcoc291cmNlLnllYXIpKVxyXG4gICAgLnJlcGxhY2UoXCJ7c2x1Z31cIiwgcGFnZS5zbHVnKTtcclxuXHJcbiAgcmV0dXJuIGAke3NvdXJjZS5iYXNlVXJsfS8ke2ZpbGVOYW1lfWA7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGV4dHJhY3RJZnJhbWVVcmwocGFnZUNvbnRlbnQ6IHN0cmluZykge1xyXG4gIGNvbnN0IG1hdGNoID0gcGFnZUNvbnRlbnQubWF0Y2goLzxpZnJhbWVbXj5dK3NyYz1cIihbXlwiXSspXCIvaSk7XHJcbiAgcmV0dXJuIG1hdGNoPy5bMV07XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGV4dHJhY3RNcDNVcmxzKHBhZ2VDb250ZW50OiBzdHJpbmcpIHtcclxuICByZXR1cm4gZ2V0VW5pcXVlTWF0Y2hlcyhwYWdlQ29udGVudCwgL2h0dHBzPzpcXC9cXC9bXlxcc1wiJ2BdK1xcLm1wMy9naSk7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGV4dHJhY3RNYXNqaWRTaXRlUmVjb3JkZWRBdChhdWRpb1VybDogc3RyaW5nKSB7XHJcbiAgY29uc3QgZmlsZU5hbWUgPSBhdWRpb1VybC5zcGxpdChcIi9cIikucG9wKCkgPz8gYXVkaW9Vcmw7XHJcbiAgY29uc3QgbWF0Y2ggPSBmaWxlTmFtZS5tYXRjaCgvKFxcZHsxLDJ9KVstXFxzXShbQS1aYS16XXszLDl9KVstXFxzXShcXGR7NH0pLyk7XHJcblxyXG4gIGlmICghbWF0Y2gpIHtcclxuICAgIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgfVxyXG5cclxuICBjb25zdCBbLCBkYXksIG1vbnRoVmFsdWUsIHllYXJdID0gbWF0Y2g7XHJcbiAgY29uc3QgbW9udGhJbmRleCA9IHtcclxuICAgIGphbnVhcnk6IDAsXHJcbiAgICBqYW46IDAsXHJcbiAgICBmZWJydWFyeTogMSxcclxuICAgIGZlYjogMSxcclxuICAgIG1hcmNoOiAyLFxyXG4gICAgbWFyOiAyLFxyXG4gICAgYXByaWw6IDMsXHJcbiAgICBhcHI6IDMsXHJcbiAgICBtYXk6IDQsXHJcbiAgICBqdW5lOiA1LFxyXG4gICAganVuOiA1LFxyXG4gICAganVseTogNixcclxuICAgIGp1bDogNixcclxuICAgIGF1Z3VzdDogNyxcclxuICAgIGF1ZzogNyxcclxuICAgIHNlcHRlbWJlcjogOCxcclxuICAgIHNlcDogOCxcclxuICAgIG9jdG9iZXI6IDksXHJcbiAgICBvY3Q6IDksXHJcbiAgICBub3ZlbWJlcjogMTAsXHJcbiAgICBub3Y6IDEwLFxyXG4gICAgZGVjZW1iZXI6IDExLFxyXG4gICAgZGVjOiAxMSxcclxuICB9W21vbnRoVmFsdWUudG9Mb3dlckNhc2UoKV07XHJcblxyXG4gIGlmIChtb250aEluZGV4ID09PSB1bmRlZmluZWQpIHtcclxuICAgIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgfVxyXG5cclxuICByZXR1cm4gbmV3IERhdGUoRGF0ZS5VVEMoTnVtYmVyKHllYXIpLCBtb250aEluZGV4LCBOdW1iZXIoZGF5KSkpLnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgMTApO1xyXG59XHJcblxyXG5mdW5jdGlvbiBjcmVhdGVNYXNqaWRTaXRlSXRlbShwYWdlOiBNYXNqaWRTaXRlUGFnZUNvbmZpZywgYXVkaW9Vcmw6IHN0cmluZyk6IFNvdXJjZVNjYW5JdGVtIHtcclxuICBjb25zdCBmaWxlTmFtZSA9IGF1ZGlvVXJsLnNwbGl0KFwiL1wiKS5wb3AoKSA/PyBhdWRpb1VybDtcclxuXHJcbiAgcmV0dXJuIHtcclxuICAgIGlkOiBhdWRpb1VybCxcclxuICAgIHRpdGxlOiBgJHtwYWdlLmxhYmVsfSBcdTIwMjIgJHtmaWxlTmFtZX1gLFxyXG4gICAgYXVkaW9VcmwsXHJcbiAgICBzZWN0aW9uOiBwYWdlLmxhYmVsLFxyXG4gICAgcmVjb3JkZWRBdDogZXh0cmFjdE1hc2ppZFNpdGVSZWNvcmRlZEF0KGZpbGVOYW1lKSxcclxuICB9O1xyXG59XHJcblxyXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2Nhbk1hc2ppZFNpdGVTb3VyY2Uoe1xyXG4gIGZldGNoZXIsXHJcbiAgbGltaXQgPSBERUZBVUxUX1NDQU5fTElNSVQsXHJcbn06IFNjYW5Tb3VyY2VPcHRpb25zICYgeyBsaW1pdD86IG51bWJlciB9ID0ge30pOiBQcm9taXNlPFNvdXJjZVNjYW5TdW1tYXJ5PiB7XHJcbiAgaWYgKGlzQnJvd3NlclJ1bnRpbWUpIHtcclxuICAgIHRyeSB7XHJcbiAgICAgIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgYXBpRmV0Y2goYC9hcGkvc2Nhbi1tYXNqaWQtc2l0ZT9saW1pdD0ke2xpbWl0fWApO1xyXG4gICAgICBjb25zdCBwYXlsb2FkID0gYXdhaXQgcmVhZEFwaUpzb248e1xyXG4gICAgICAgIG9rOiBib29sZWFuO1xyXG4gICAgICAgIGVycm9yPzogc3RyaW5nO1xyXG4gICAgICAgIHN1bW1hcnk/OiBTb3VyY2VTY2FuU3VtbWFyeTtcclxuICAgICAgfT4ocmVzcG9uc2UpO1xyXG5cclxuICAgICAgaWYgKHJlc3BvbnNlLm9rICYmIHBheWxvYWQub2sgJiYgcGF5bG9hZC5zdW1tYXJ5KSB7XHJcbiAgICAgICAgcmV0dXJuIHBheWxvYWQuc3VtbWFyeTtcclxuICAgICAgfVxyXG5cclxuICAgICAgY29uc3QgYXBpRXJyb3IgPSBwYXlsb2FkLmVycm9yPy50cmltKCk7XHJcbiAgICAgIGlmIChhcGlFcnJvcikge1xyXG4gICAgICAgIHRocm93IG5ldyBFcnJvcihhcGlFcnJvcik7XHJcbiAgICAgIH1cclxuICAgIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICAgIGNvbnN0IG1lc3NhZ2UgPVxyXG4gICAgICAgIGVycm9yIGluc3RhbmNlb2YgRXJyb3JcclxuICAgICAgICAgID8gZXJyb3IubWVzc2FnZVxyXG4gICAgICAgICAgOiBcIkxpdmUgTWFzamlkIFNpdGUgc2NhbiBpcyB1bmF2YWlsYWJsZSBiZWNhdXNlIHRoZSBzZXJ2ZXIgc2NhbiBwcm94eSBjb3VsZCBub3QgYmUgcmVhY2hlZC5cIjtcclxuXHJcbiAgICAgIHJldHVybiBjcmVhdGVTb3VyY2VTY2FuU3VtbWFyeSh7XHJcbiAgICAgICAgc291cmNlTmFtZTogTUFTSklEX1NJVEVfU09VUkNFX0NPTkZJRy5uYW1lLFxyXG4gICAgICAgIHByb3ZpZGVyOiBcIm1hc2ppZC1zaXRlXCIsXHJcbiAgICAgICAgc2NhblVybDogTUFTSklEX1NJVEVfU0NBTl9VUkwsXHJcbiAgICAgICAgc2Nhbm5lZEF0OiBuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCksXHJcbiAgICAgICAgdHJhbnNwb3J0OiBcImxpdmVcIixcclxuICAgICAgICBzdGF0dXM6IFwiZXJyb3JcIixcclxuICAgICAgICBtZXNzYWdlLFxyXG4gICAgICAgIGl0ZW1zOiBbXSxcclxuICAgICAgfSk7XHJcbiAgICB9XHJcblxyXG4gICAgcmV0dXJuIGNyZWF0ZVNvdXJjZVNjYW5TdW1tYXJ5KHtcclxuICAgICAgc291cmNlTmFtZTogTUFTSklEX1NJVEVfU09VUkNFX0NPTkZJRy5uYW1lLFxyXG4gICAgICBwcm92aWRlcjogXCJtYXNqaWQtc2l0ZVwiLFxyXG4gICAgICBzY2FuVXJsOiBNQVNKSURfU0lURV9TQ0FOX1VSTCxcclxuICAgICAgc2Nhbm5lZEF0OiBuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCksXHJcbiAgICAgIHRyYW5zcG9ydDogXCJsaXZlXCIsXHJcbiAgICAgIHN0YXR1czogXCJlcnJvclwiLFxyXG4gICAgICBtZXNzYWdlOiBcIk1hc2ppZCBTaXRlIHNjYW4gcmV0dXJuZWQgbm8gZGF0YS4gUnVuIG5wbSBydW4gZGV2IHNvIC9hcGkvc2Nhbi1tYXNqaWQtc2l0ZSBpcyBhdmFpbGFibGUuXCIsXHJcbiAgICAgIGl0ZW1zOiBbXSxcclxuICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgY29uc3Qgc291cmNlRmV0Y2hlcjogU291cmNlRmV0Y2hlciA9IGZldGNoZXIgPz8gZGVmYXVsdFNvdXJjZUZldGNoZXI7XHJcblxyXG4gIGNvbnN0IGl0ZW1zOiBTb3VyY2VTY2FuSXRlbVtdID0gW107XHJcbiAgY29uc3QgaXRlbXNCeVNlY3Rpb24gPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xyXG4gIGNvbnN0IHNlZW5BdWRpb1VybHMgPSBuZXcgU2V0PHN0cmluZz4oKTtcclxuXHJcbiAgZm9yIChjb25zdCBwYWdlIG9mIE1BU0pJRF9TSVRFX1NPVVJDRV9DT05GSUcucGFnZXMpIHtcclxuICAgIGNvbnN0IHBhZ2VVcmwgPSBidWlsZE1hc2ppZFNpdGVQYWdlVXJsKHBhZ2UsIE1BU0pJRF9TSVRFX1NPVVJDRV9DT05GSUcpO1xyXG4gICAgY29uc3QgcGFnZVJlc3BvbnNlID0gYXdhaXQgc291cmNlRmV0Y2hlcihwYWdlVXJsKTtcclxuXHJcbiAgICBpZiAoIXBhZ2VSZXNwb25zZS5vaykge1xyXG4gICAgICBjb250aW51ZTtcclxuICAgIH1cclxuXHJcbiAgICBjb25zdCBwYWdlQ29udGVudCA9IGF3YWl0IHBhZ2VSZXNwb25zZS50ZXh0KCk7XHJcbiAgICBjb25zdCBpZnJhbWVVcmwgPSBleHRyYWN0SWZyYW1lVXJsKHBhZ2VDb250ZW50KTtcclxuXHJcbiAgICBpZiAoIWlmcmFtZVVybCkge1xyXG4gICAgICBjb250aW51ZTtcclxuICAgIH1cclxuXHJcbiAgICBjb25zdCBpZnJhbWVSZXNwb25zZSA9IGF3YWl0IHNvdXJjZUZldGNoZXIoaWZyYW1lVXJsKTtcclxuXHJcbiAgICBpZiAoIWlmcmFtZVJlc3BvbnNlLm9rKSB7XHJcbiAgICAgIGNvbnRpbnVlO1xyXG4gICAgfVxyXG5cclxuICAgIGNvbnN0IGlmcmFtZUNvbnRlbnQgPSBhd2FpdCBpZnJhbWVSZXNwb25zZS50ZXh0KCk7XHJcbiAgICBjb25zdCBhdWRpb1VybHMgPSBleHRyYWN0TXAzVXJscyhpZnJhbWVDb250ZW50KTtcclxuXHJcbiAgICBmb3IgKGNvbnN0IGF1ZGlvVXJsIG9mIGF1ZGlvVXJscykge1xyXG4gICAgICBjb25zdCBjdXJyZW50U2VjdGlvbkNvdW50ID0gaXRlbXNCeVNlY3Rpb24uZ2V0KHBhZ2UubGFiZWwpID8/IDA7XHJcblxyXG4gICAgICBpZiAoY3VycmVudFNlY3Rpb25Db3VudCA+PSBsaW1pdCkge1xyXG4gICAgICAgIGJyZWFrO1xyXG4gICAgICB9XHJcblxyXG4gICAgICBpZiAoc2VlbkF1ZGlvVXJscy5oYXMoYXVkaW9VcmwpKSB7XHJcbiAgICAgICAgY29udGludWU7XHJcbiAgICAgIH1cclxuXHJcbiAgICAgIHNlZW5BdWRpb1VybHMuYWRkKGF1ZGlvVXJsKTtcclxuICAgICAgaXRlbXMucHVzaChjcmVhdGVNYXNqaWRTaXRlSXRlbShwYWdlLCBhdWRpb1VybCkpO1xyXG4gICAgICBpdGVtc0J5U2VjdGlvbi5zZXQocGFnZS5sYWJlbCwgY3VycmVudFNlY3Rpb25Db3VudCArIDEpO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcmV0dXJuIGNyZWF0ZVNvdXJjZVNjYW5TdW1tYXJ5KHtcclxuICAgIHNvdXJjZU5hbWU6IE1BU0pJRF9TSVRFX1NPVVJDRV9DT05GSUcubmFtZSxcclxuICAgIHByb3ZpZGVyOiBcIm1hc2ppZC1zaXRlXCIsXHJcbiAgICBzY2FuVXJsOiBNQVNKSURfU0lURV9TQ0FOX1VSTCxcclxuICAgIHNjYW5uZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpLFxyXG4gICAgdHJhbnNwb3J0OiBcImxpdmVcIixcclxuICAgIHN0YXR1czogaXRlbXMubGVuZ3RoID4gMCA/IFwic3VjY2Vzc1wiIDogXCJlbXB0eVwiLFxyXG4gICAgbWVzc2FnZTpcclxuICAgICAgaXRlbXMubGVuZ3RoID4gMFxyXG4gICAgICAgID8gYEZvdW5kICR7aXRlbXMubGVuZ3RofSBhdWRpbyBsaW5rJHtpdGVtcy5sZW5ndGggPT09IDEgPyBcIlwiIDogXCJzXCJ9IGJ5IHNjYW5uaW5nIE1hc2ppZCBTaXRlIHBhZ2VzIGFuZCB0aGVpciBpZnJhbWUgZW1iZWRzLmBcclxuICAgICAgICA6IFwiTWFzamlkIFNpdGUgcGFnZXMgcmVzcG9uZGVkLCBidXQgbm8gaWZyYW1lIGF1ZGlvIGxpbmtzIHdlcmUgZGV0ZWN0ZWQuXCIsXHJcbiAgICBpdGVtcyxcclxuICB9KTtcclxufVxyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHNyY1xcXFxsaWJcXFxcYXVkaW8tc291cmNlc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcc3JjXFxcXGxpYlxcXFxhdWRpby1zb3VyY2VzXFxcXGxpdmUtbWFzamlkLnRzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9zaW10ZS9Eb2N1bWVudHMvR2l0a3Jha2VuL0MvaGlsYWwtdXBkYXRlcy9zcmMvbGliL2F1ZGlvLXNvdXJjZXMvbGl2ZS1tYXNqaWQudHNcIjtpbXBvcnQge1xyXG4gIERFRkFVTFRfU0NBTl9MSU1JVCxcclxuICBMSVZFX01BU0pJRF9SU1NfVVJMLFxyXG4gIExJVkVfTUFTSklEX1NPVVJDRV9DT05GSUcsXHJcbn0gZnJvbSBcIi4vY29uZmlnXCI7XHJcbmltcG9ydCB7IGFwaUZldGNoLCByZWFkQXBpSnNvbiB9IGZyb20gXCIuLi9hcGktY2xpZW50XCI7XHJcbmltcG9ydCB7IGRlZmF1bHRTb3VyY2VGZXRjaGVyLCBpc0Jyb3dzZXJSdW50aW1lIH0gZnJvbSBcIi4vc2hhcmVkXCI7XHJcbmltcG9ydCB0eXBlIHtcclxuICBMaXZlTWFzamlkUmVjb3JkaW5nLFxyXG4gIExpdmVNYXNqaWRTY2FuUmVzdWx0LFxyXG4gIExpdmVNYXNqaWRTb3VyY2VDb25maWcsXHJcbiAgU2NhbkxpdmVNYXNqaWRTb3VyY2VPcHRpb25zLFxyXG59IGZyb20gXCIuL3R5cGVzXCI7XHJcblxyXG5jb25zdCBMSVZFX01BU0pJRF9ST1dfUEFUVEVSTiA9XHJcbiAgLyg/PHJlY29yZGVkQXQ+XFxkezR9LVxcZHsyfS1cXGR7Mn1cXHMrXFxkezJ9OlxcZHsyfTpcXGR7Mn0pXFxzKig/PHNpemU+XFxkKyg/OlxcLlxcZCspP1xccyooPzpLQnxNQnxHQikpXFxzKig/PGR1cmF0aW9uPlxcZHsyfTpcXGR7Mn06XFxkezJ9KS9nO1xyXG5cclxuY29uc3Qgd2Vla2RheUZvcm1hdHRlciA9IG5ldyBJbnRsLkRhdGVUaW1lRm9ybWF0KFwiZW4tVVNcIiwge1xyXG4gIHdlZWtkYXk6IFwibG9uZ1wiLFxyXG4gIHRpbWVab25lOiBcIlVUQ1wiLFxyXG59KTtcclxuXHJcbmNvbnN0IGJ1aWxkTGl2ZU1hc2ppZFJzc1VybCA9IChsaW1pdDogbnVtYmVyKSA9PlxyXG4gIGBodHRwczovL3d3dy5saXZlbWFzamlkLmNvbS9hcGkvZ2V0X21vdW50cmVjb3JkaW5ncy5waHA/bW91bnRuYW1lPSR7TElWRV9NQVNKSURfU09VUkNFX0NPTkZJRy5zbHVnfSZmZWVkaXRlbXM9JHtsaW1pdH1gO1xyXG5cclxuZXhwb3J0IGZ1bmN0aW9uIGJ1aWxkTGl2ZU1hc2ppZEF1ZGlvVXJsKFxyXG4gIHJlY29yZGVkQXQ6IHN0cmluZyxcclxuICBzb3VyY2U6IExpdmVNYXNqaWRTb3VyY2VDb25maWcgPSBMSVZFX01BU0pJRF9TT1VSQ0VfQ09ORklHLFxyXG4pIHtcclxuICBjb25zdCBbZGF0ZVBhcnQsIHRpbWVQYXJ0XSA9IHJlY29yZGVkQXQudHJpbSgpLnNwbGl0KC9cXHMrLyk7XHJcblxyXG4gIGlmICghZGF0ZVBhcnQgfHwgIXRpbWVQYXJ0KSB7XHJcbiAgICB0aHJvdyBuZXcgRXJyb3IoYEludmFsaWQgTGl2ZSBNYXNqaWQgdGltZXN0YW1wOiAke3JlY29yZGVkQXR9YCk7XHJcbiAgfVxyXG5cclxuICBjb25zdCBbeWVhciwgbW9udGgsIGRheV0gPSBkYXRlUGFydC5zcGxpdChcIi1cIikubWFwKE51bWJlcik7XHJcbiAgY29uc3Qgd2Vla2RheSA9IHdlZWtkYXlGb3JtYXR0ZXIuZm9ybWF0KG5ldyBEYXRlKERhdGUuVVRDKHllYXIsIG1vbnRoIC0gMSwgZGF5KSkpO1xyXG4gIGNvbnN0IGNvbXBhY3REYXRlID0gZGF0ZVBhcnQuc3BsaXQoXCItXCIpLmpvaW4oXCJcIik7XHJcbiAgY29uc3QgY29tcGFjdFRpbWUgPSB0aW1lUGFydC5zcGxpdChcIjpcIikuam9pbihcIlwiKTtcclxuICBjb25zdCBjZG5CYXNlVXJsID0gc291cmNlLmNkbkJhc2VVcmwucmVwbGFjZSgvXFwvJC8sIFwiXCIpO1xyXG5cclxuICByZXR1cm4gYCR7Y2RuQmFzZVVybH0vJHtzb3VyY2Uuc2x1Z30tJHtjb21wYWN0RGF0ZX0tJHt3ZWVrZGF5fS0ke2NvbXBhY3RUaW1lfS5tcDNgO1xyXG59XHJcblxyXG5mdW5jdGlvbiBwYXJzZUxpdmVNYXNqaWRSZWNvcmRlZEF0KHJlY29yZGVkQXQ6IHN0cmluZykge1xyXG4gIGNvbnN0IG5vcm1hbGl6ZWRSZWNvcmRlZEF0ID0gcmVjb3JkZWRBdC50cmltKCkucmVwbGFjZSgvXFxzKy8sIFwiIFwiKTtcclxuICBjb25zdCB0aW1lc3RhbXAgPSBEYXRlLnBhcnNlKGAke25vcm1hbGl6ZWRSZWNvcmRlZEF0LnJlcGxhY2UoXCIgXCIsIFwiVFwiKX0rMDI6MDBgKTtcclxuXHJcbiAgcmV0dXJuIHtcclxuICAgIG5vcm1hbGl6ZWRSZWNvcmRlZEF0LFxyXG4gICAgdGltZXN0YW1wOiBOdW1iZXIuaXNOYU4odGltZXN0YW1wKSA/IDAgOiB0aW1lc3RhbXAsXHJcbiAgfTtcclxufVxyXG5cclxuZnVuY3Rpb24gZm9ybWF0Qnl0ZXNUb0h1bWFuUmVhZGFibGUoYnl0ZXM6IG51bWJlcikge1xyXG4gIGlmICghTnVtYmVyLmlzRmluaXRlKGJ5dGVzKSB8fCBieXRlcyA8PSAwKSB7XHJcbiAgICByZXR1cm4gXCJVbmtub3duXCI7XHJcbiAgfVxyXG5cclxuICBpZiAoYnl0ZXMgPCAxMDI0ICogMTAyNCkge1xyXG4gICAgcmV0dXJuIGAkeyhieXRlcyAvIDEwMjQpLnRvRml4ZWQoMil9IEtCYDtcclxuICB9XHJcblxyXG4gIHJldHVybiBgJHsoYnl0ZXMgLyAoMTAyNCAqIDEwMjQpKS50b0ZpeGVkKDIpfSBNQmA7XHJcbn1cclxuXHJcbmZ1bmN0aW9uIGNvbnZlcnRSc3NQdWJEYXRlVG9SZWNvcmRlZEF0KHB1YkRhdGU6IHN0cmluZykge1xyXG4gIGNvbnN0IG1hdGNoID0gcHViRGF0ZS5tYXRjaChcclxuICAgIC8oPzpNb258VHVlfFdlZHxUaHV8RnJpfFNhdHxTdW4pLFxccysoXFxkezEsMn0pXFxzKyhbQS1aYS16XXszfSlcXHMrKFxcZHs0fSlcXHMrKFxcZHsyfTpcXGR7Mn06XFxkezJ9KSg/OlxccytbQS1aXXsyLDV9KT8vLFxyXG4gICk7XHJcblxyXG4gIGlmICghbWF0Y2gpIHtcclxuICAgIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgfVxyXG5cclxuICBjb25zdCBbLCBkYXksIG1vbnRoVmFsdWUsIHllYXIsIHRpbWVdID0gbWF0Y2g7XHJcbiAgY29uc3QgbW9udGhJbmRleCA9IHtcclxuICAgIGphbjogMCxcclxuICAgIGZlYjogMSxcclxuICAgIG1hcjogMixcclxuICAgIGFwcjogMyxcclxuICAgIG1heTogNCxcclxuICAgIGp1bjogNSxcclxuICAgIGp1bDogNixcclxuICAgIGF1ZzogNyxcclxuICAgIHNlcDogOCxcclxuICAgIG9jdDogOSxcclxuICAgIG5vdjogMTAsXHJcbiAgICBkZWM6IDExLFxyXG4gIH1bbW9udGhWYWx1ZS50b0xvd2VyQ2FzZSgpXTtcclxuXHJcbiAgaWYgKG1vbnRoSW5kZXggPT09IHVuZGVmaW5lZCkge1xyXG4gICAgcmV0dXJuIHVuZGVmaW5lZDtcclxuICB9XHJcblxyXG4gIHJldHVybiBgJHt5ZWFyfS0ke1N0cmluZyhtb250aEluZGV4ICsgMSkucGFkU3RhcnQoMiwgXCIwXCIpfS0ke1N0cmluZyhOdW1iZXIoZGF5KSkucGFkU3RhcnQoMiwgXCIwXCIpfSAke3RpbWV9YDtcclxufVxyXG5cclxuZnVuY3Rpb24gcGFyc2VMaXZlTWFzamlkUmVjb3JkaW5nc0Zyb21Sc3MoXHJcbiAgZmVlZENvbnRlbnQ6IHN0cmluZyxcclxuICBzb3VyY2U6IExpdmVNYXNqaWRTb3VyY2VDb25maWcgPSBMSVZFX01BU0pJRF9TT1VSQ0VfQ09ORklHLFxyXG4pIHtcclxuICBjb25zdCBpdGVtUGF0dGVybiA9IC88aXRlbVxcYltcXHNcXFNdKj88XFwvaXRlbT4vZztcclxuICBjb25zdCBpdGVtczogTGl2ZU1hc2ppZFJlY29yZGluZ1tdID0gW107XHJcbiAgY29uc3Qgc2VlbkF1ZGlvVXJscyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xyXG5cclxuICBmb3IgKGNvbnN0IGl0ZW1NYXRjaCBvZiBmZWVkQ29udGVudC5tYXRjaEFsbChpdGVtUGF0dGVybikpIHtcclxuICAgIGNvbnN0IGl0ZW1Db250ZW50ID0gaXRlbU1hdGNoWzBdO1xyXG4gICAgY29uc3QgZW5jbG9zdXJlVXJsID0gaXRlbUNvbnRlbnQubWF0Y2goLzxlbmNsb3N1cmVbXj5dK3VybD1bJ1wiXShbXidcIl0rXFwubXAzKVsnXCJdL2kpPy5bMV07XHJcbiAgICBjb25zdCBlbmNsb3N1cmVMZW5ndGggPSBOdW1iZXIoaXRlbUNvbnRlbnQubWF0Y2goLzxlbmNsb3N1cmVbXj5dK2xlbmd0aD1bJ1wiXShcXGQrKVsnXCJdL2kpPy5bMV0gPz8gXCIwXCIpO1xyXG4gICAgY29uc3QgcHViRGF0ZSA9IGl0ZW1Db250ZW50Lm1hdGNoKC88cHViRGF0ZT4oW148XSspPFxcL3B1YkRhdGU+L2kpPy5bMV0/LnRyaW0oKTtcclxuXHJcbiAgICBpZiAoIWVuY2xvc3VyZVVybCB8fCAhcHViRGF0ZSkge1xyXG4gICAgICBjb250aW51ZTtcclxuICAgIH1cclxuXHJcbiAgICBjb25zdCByZWNvcmRlZEF0ID0gY29udmVydFJzc1B1YkRhdGVUb1JlY29yZGVkQXQocHViRGF0ZSk7XHJcblxyXG4gICAgaWYgKCFyZWNvcmRlZEF0IHx8IHNlZW5BdWRpb1VybHMuaGFzKGVuY2xvc3VyZVVybCkpIHtcclxuICAgICAgY29udGludWU7XHJcbiAgICB9XHJcblxyXG4gICAgc2VlbkF1ZGlvVXJscy5hZGQoZW5jbG9zdXJlVXJsKTtcclxuICAgIGl0ZW1zLnB1c2goe1xyXG4gICAgICByZWNvcmRlZEF0LFxyXG4gICAgICBzaXplOiBmb3JtYXRCeXRlc1RvSHVtYW5SZWFkYWJsZShlbmNsb3N1cmVMZW5ndGgpLFxyXG4gICAgICBkdXJhdGlvbjogXCJVbmtub3duXCIsXHJcbiAgICAgIGF1ZGlvVXJsOiBlbmNsb3N1cmVVcmwsXHJcbiAgICAgIGRlZHVwZUtleTogZW5jbG9zdXJlVXJsLFxyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICByZXR1cm4gaXRlbXMuc29ydChcclxuICAgIChsZWZ0LCByaWdodCkgPT4gcGFyc2VMaXZlTWFzamlkUmVjb3JkZWRBdChyaWdodC5yZWNvcmRlZEF0KS50aW1lc3RhbXAgLSBwYXJzZUxpdmVNYXNqaWRSZWNvcmRlZEF0KGxlZnQucmVjb3JkZWRBdCkudGltZXN0YW1wLFxyXG4gICk7XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBwYXJzZUxpdmVNYXNqaWRSZWNvcmRpbmdzKFxyXG4gIHBhZ2VDb250ZW50OiBzdHJpbmcsXHJcbiAgc291cmNlOiBMaXZlTWFzamlkU291cmNlQ29uZmlnID0gTElWRV9NQVNKSURfU09VUkNFX0NPTkZJRyxcclxuKSB7XHJcbiAgY29uc3QgcGFyc2VkUm93czogQXJyYXk8e1xyXG4gICAgcmVjb3JkZWRBdDogc3RyaW5nO1xyXG4gICAgdGltZXN0YW1wOiBudW1iZXI7XHJcbiAgICBzaXplOiBzdHJpbmc7XHJcbiAgICBkdXJhdGlvbjogc3RyaW5nO1xyXG4gIH0+ID0gW107XHJcbiAgY29uc3Qgc2VlbkF1ZGlvVXJscyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xyXG5cclxuICBmb3IgKGNvbnN0IG1hdGNoIG9mIHBhZ2VDb250ZW50Lm1hdGNoQWxsKExJVkVfTUFTSklEX1JPV19QQVRURVJOKSkge1xyXG4gICAgY29uc3QgcmVjb3JkZWRBdCA9IG1hdGNoLmdyb3Vwcz8ucmVjb3JkZWRBdD8udHJpbSgpO1xyXG4gICAgY29uc3Qgc2l6ZSA9IG1hdGNoLmdyb3Vwcz8uc2l6ZT8ucmVwbGFjZSgvXFxzKy9nLCBcIiBcIikudHJpbSgpO1xyXG4gICAgY29uc3QgZHVyYXRpb24gPSBtYXRjaC5ncm91cHM/LmR1cmF0aW9uPy50cmltKCk7XHJcblxyXG4gICAgaWYgKCFyZWNvcmRlZEF0IHx8ICFzaXplIHx8ICFkdXJhdGlvbikge1xyXG4gICAgICBjb250aW51ZTtcclxuICAgIH1cclxuXHJcbiAgICBjb25zdCB7IG5vcm1hbGl6ZWRSZWNvcmRlZEF0LCB0aW1lc3RhbXAgfSA9IHBhcnNlTGl2ZU1hc2ppZFJlY29yZGVkQXQocmVjb3JkZWRBdCk7XHJcblxyXG4gICAgcGFyc2VkUm93cy5wdXNoKHtcclxuICAgICAgcmVjb3JkZWRBdDogbm9ybWFsaXplZFJlY29yZGVkQXQsXHJcbiAgICAgIHRpbWVzdGFtcCxcclxuICAgICAgc2l6ZSxcclxuICAgICAgZHVyYXRpb24sXHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIGNvbnN0IGl0ZW1zOiBMaXZlTWFzamlkUmVjb3JkaW5nW10gPSBbXTtcclxuXHJcbiAgZm9yIChjb25zdCB7IHJlY29yZGVkQXQsIHNpemUsIGR1cmF0aW9uIH0gb2YgcGFyc2VkUm93cy5zb3J0KChsZWZ0LCByaWdodCkgPT4gcmlnaHQudGltZXN0YW1wIC0gbGVmdC50aW1lc3RhbXApKSB7XHJcbiAgICBjb25zdCBhdWRpb1VybCA9IGJ1aWxkTGl2ZU1hc2ppZEF1ZGlvVXJsKHJlY29yZGVkQXQsIHNvdXJjZSk7XHJcblxyXG4gICAgaWYgKHNlZW5BdWRpb1VybHMuaGFzKGF1ZGlvVXJsKSkge1xyXG4gICAgICBjb250aW51ZTtcclxuICAgIH1cclxuXHJcbiAgICBzZWVuQXVkaW9VcmxzLmFkZChhdWRpb1VybCk7XHJcbiAgICBpdGVtcy5wdXNoKHtcclxuICAgICAgcmVjb3JkZWRBdCxcclxuICAgICAgc2l6ZSxcclxuICAgICAgZHVyYXRpb24sXHJcbiAgICAgIGF1ZGlvVXJsLFxyXG4gICAgICBkZWR1cGVLZXk6IGF1ZGlvVXJsLFxyXG4gICAgfSk7XHJcbiAgfVxyXG5cclxuICByZXR1cm4gaXRlbXM7XHJcbn1cclxuXHJcbmV4cG9ydCBmdW5jdGlvbiBmaW5kTmV3TGl2ZU1hc2ppZFJlY29yZGluZ3MoXHJcbiAgcGFnZUNvbnRlbnQ6IHN0cmluZyxcclxuICB7IGtub3duQXVkaW9VcmxzLCBsaW1pdCwgc291cmNlID0gTElWRV9NQVNKSURfU09VUkNFX0NPTkZJRyB9OiBPbWl0PFNjYW5MaXZlTWFzamlkU291cmNlT3B0aW9ucywgXCJmZXRjaGVyXCI+ID0ge30sXHJcbik6IExpdmVNYXNqaWRTY2FuUmVzdWx0IHtcclxuICBjb25zdCBrbm93bkF1ZGlvVXJsU2V0ID0gbmV3IFNldChrbm93bkF1ZGlvVXJscyA/PyBbXSk7XHJcbiAgY29uc3QgaXRlbXMgPSBwYXJzZUxpdmVNYXNqaWRSZWNvcmRpbmdzKHBhZ2VDb250ZW50LCBzb3VyY2UpO1xyXG4gIGNvbnN0IG5ld0l0ZW1zOiBMaXZlTWFzamlkUmVjb3JkaW5nW10gPSBbXTtcclxuXHJcbiAgZm9yIChjb25zdCBpdGVtIG9mIGl0ZW1zKSB7XHJcbiAgICBpZiAoa25vd25BdWRpb1VybFNldC5oYXMoaXRlbS5hdWRpb1VybCkpIHtcclxuICAgICAgcmV0dXJuIHtcclxuICAgICAgICBpdGVtczogbmV3SXRlbXMsXHJcbiAgICAgICAgc3RvcHBlZE9uS25vd25JdGVtOiB0cnVlLFxyXG4gICAgICB9O1xyXG4gICAgfVxyXG5cclxuICAgIG5ld0l0ZW1zLnB1c2goaXRlbSk7XHJcblxyXG4gICAgaWYgKGxpbWl0ICYmIG5ld0l0ZW1zLmxlbmd0aCA+PSBsaW1pdCkge1xyXG4gICAgICBicmVhaztcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHJldHVybiB7XHJcbiAgICBpdGVtczogbmV3SXRlbXMsXHJcbiAgICBzdG9wcGVkT25Lbm93bkl0ZW06IGZhbHNlLFxyXG4gIH07XHJcbn1cclxuXHJcbmNvbnN0IGNyZWF0ZVNjYW5GYWlsdXJlID0gKGVycm9yOiB1bmtub3duKSA9PiB7XHJcbiAgY29uc3QgZXJyb3JNZXNzYWdlID0gZXJyb3IgaW5zdGFuY2VvZiBFcnJvciA/IGVycm9yLm1lc3NhZ2UgOiBcIkxpdmUgTWFzamlkIHNjYW4gZmFpbGVkXCI7XHJcblxyXG4gIHJldHVybiB7XHJcbiAgICBwYWdlQ29udGVudDogXCJcIixcclxuICAgIHNjYW5uZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpLFxyXG4gICAgdHJhbnNwb3J0OiBcInNuYXBzaG90XCIgYXMgY29uc3QsXHJcbiAgICBlcnJvck1lc3NhZ2UsXHJcbiAgICBpdGVtczogW10gYXMgTGl2ZU1hc2ppZFJlY29yZGluZ1tdLFxyXG4gICAgc3RvcHBlZE9uS25vd25JdGVtOiBmYWxzZSxcclxuICB9O1xyXG59O1xyXG5cclxuYXN5bmMgZnVuY3Rpb24gZmV0Y2hMaXZlTWFzamlkRnJvbVJzcyhcclxuICBsaW1pdDogbnVtYmVyLFxyXG4gIHNvdXJjZTogTGl2ZU1hc2ppZFNvdXJjZUNvbmZpZyxcclxuICBrbm93bkF1ZGlvVXJscz86IEl0ZXJhYmxlPHN0cmluZz4sXHJcbiAgZmV0Y2hlciA9IGRlZmF1bHRTb3VyY2VGZXRjaGVyLFxyXG4pIHtcclxuICBjb25zdCBmZWVkTGltaXQgPSBNYXRoLm1heChsaW1pdCwgMjUpO1xyXG4gIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2hlcihidWlsZExpdmVNYXNqaWRSc3NVcmwoZmVlZExpbWl0KSk7XHJcblxyXG4gIGlmICghcmVzcG9uc2Uub2spIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihgTGl2ZSBNYXNqaWQgUlNTIHJlcXVlc3QgZmFpbGVkIHdpdGggc3RhdHVzICR7cmVzcG9uc2Uuc3RhdHVzfWApO1xyXG4gIH1cclxuXHJcbiAgY29uc3QgcGFnZUNvbnRlbnQgPSBhd2FpdCByZXNwb25zZS50ZXh0KCk7XHJcbiAgY29uc3Qga25vd25BdWRpb1VybFNldCA9IG5ldyBTZXQoa25vd25BdWRpb1VybHMgPz8gW10pO1xyXG4gIGNvbnN0IGxhdGVzdEl0ZW1zID0gcGFyc2VMaXZlTWFzamlkUmVjb3JkaW5nc0Zyb21Sc3MocGFnZUNvbnRlbnQsIHNvdXJjZSk7XHJcbiAgY29uc3QgbmV3SXRlbXMgPSBsYXRlc3RJdGVtc1xyXG4gICAgLmZpbHRlcigoaXRlbSkgPT4gIWtub3duQXVkaW9VcmxTZXQuaGFzKGl0ZW0uYXVkaW9VcmwpKVxyXG4gICAgLnNsaWNlKDAsIGxpbWl0KTtcclxuXHJcbiAgcmV0dXJuIHtcclxuICAgIHBhZ2VDb250ZW50LFxyXG4gICAgc2Nhbm5lZEF0OiBuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCksXHJcbiAgICB0cmFuc3BvcnQ6IFwibGl2ZVwiIGFzIGNvbnN0LFxyXG4gICAgZXJyb3JNZXNzYWdlOiB1bmRlZmluZWQsXHJcbiAgICBpdGVtczogbmV3SXRlbXMsXHJcbiAgICBzdG9wcGVkT25Lbm93bkl0ZW06IG5ld0l0ZW1zLmxlbmd0aCA8IGxhdGVzdEl0ZW1zLmxlbmd0aCxcclxuICB9O1xyXG59XHJcblxyXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2NhbkxpdmVNYXNqaWRTb3VyY2Uoe1xyXG4gIHNvdXJjZSA9IExJVkVfTUFTSklEX1NPVVJDRV9DT05GSUcsXHJcbiAga25vd25BdWRpb1VybHMsXHJcbiAgbGltaXQsXHJcbiAgZmV0Y2hlcixcclxufTogU2NhbkxpdmVNYXNqaWRTb3VyY2VPcHRpb25zID0ge30pIHtcclxuICBjb25zdCByZXNvbHZlZExpbWl0ID0gbGltaXQgPz8gREVGQVVMVF9TQ0FOX0xJTUlUO1xyXG5cclxuICBpZiAoaXNCcm93c2VyUnVudGltZSkge1xyXG4gICAgdHJ5IHtcclxuICAgICAgY29uc3QgcmVzcG9uc2UgPSBhd2FpdCBhcGlGZXRjaChgL2FwaS9zY2FuLWxpdmUtbWFzamlkP2xpbWl0PSR7cmVzb2x2ZWRMaW1pdH1gKTtcclxuICAgICAgY29uc3QgcGF5bG9hZCA9IGF3YWl0IHJlYWRBcGlKc29uPHtcclxuICAgICAgICBvazogYm9vbGVhbjtcclxuICAgICAgICBlcnJvcj86IHN0cmluZztcclxuICAgICAgICByZXN1bHQ/OiBBd2FpdGVkPFJldHVyblR5cGU8dHlwZW9mIGZldGNoTGl2ZU1hc2ppZEZyb21Sc3M+PjtcclxuICAgICAgfT4ocmVzcG9uc2UpO1xyXG5cclxuICAgICAgaWYgKCFyZXNwb25zZS5vayB8fCAhcGF5bG9hZC5vayB8fCAhcGF5bG9hZC5yZXN1bHQpIHtcclxuICAgICAgICB0aHJvdyBuZXcgRXJyb3IocGF5bG9hZC5lcnJvciB8fCBcIlVuYWJsZSB0byBzY2FuIExpdmUgTWFzamlkLiBSdW4gbnBtIHJ1biBkZXYgc28gL2FwaS9zY2FuLWxpdmUtbWFzamlkIGlzIGF2YWlsYWJsZS5cIik7XHJcbiAgICAgIH1cclxuXHJcbiAgICAgIHJldHVybiBwYXlsb2FkLnJlc3VsdDtcclxuICAgIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICAgIHJldHVybiBjcmVhdGVTY2FuRmFpbHVyZShlcnJvcik7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICB0cnkge1xyXG4gICAgcmV0dXJuIGF3YWl0IGZldGNoTGl2ZU1hc2ppZEZyb21Sc3MocmVzb2x2ZWRMaW1pdCwgc291cmNlLCBrbm93bkF1ZGlvVXJscywgZmV0Y2hlcik7XHJcbiAgfSBjYXRjaCAoZXJyb3IpIHtcclxuICAgIHJldHVybiBjcmVhdGVTY2FuRmFpbHVyZShlcnJvcik7XHJcbiAgfVxyXG59XHJcblxyXG4vLyBLZXB0IGZvciBiYWNrd2FyZHMgY29tcGF0aWJpbGl0eSBcdTIwMTQgcHJlZmVyIGJ1aWxkTGl2ZU1hc2ppZFJzc1VybChsaW1pdCkuXHJcbmV4cG9ydCB7IExJVkVfTUFTSklEX1JTU19VUkwgfTtcclxuIiwgImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcdml0ZS5jb25maWcudHNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3ZpdGUuY29uZmlnLnRzXCI7aW1wb3J0IHsgZGVmaW5lQ29uZmlnLCBsb2FkRW52IH0gZnJvbSBcInZpdGVcIjtcclxuaW1wb3J0IHJlYWN0IGZyb20gXCJAdml0ZWpzL3BsdWdpbi1yZWFjdC1zd2NcIjtcclxuaW1wb3J0IHBhdGggZnJvbSBcInBhdGhcIjtcclxuaW1wb3J0IHsgY29tcG9uZW50VGFnZ2VyIH0gZnJvbSBcImxvdmFibGUtdGFnZ2VyXCI7XHJcbmltcG9ydCB7IGNyZWF0ZUFwaVNlcnZlclBsdWdpbiB9IGZyb20gXCIuL3dvcmtlci9hcGktcGx1Z2luLm1qc1wiO1xyXG5pbXBvcnQgeyBERUZBVUxUX1BST0RVQ1RJT05fQVBJX0JBU0VfVVJMIH0gZnJvbSBcIi4vc3JjL2xpYi9hcGktY2xpZW50XCI7XHJcblxyXG5leHBvcnQgZGVmYXVsdCBkZWZpbmVDb25maWcoKHsgbW9kZSB9KSA9PiB7XHJcbiAgY29uc3QgZW52ID0gbG9hZEVudihtb2RlLCBwcm9jZXNzLmN3ZCgpLCBcIlwiKTtcclxuXHJcbiAgLy8gTG92YWJsZSBzZWNyZXRzIG9mdGVuIHVzZSBBUElfQkFTRV9VUkwgLyBBUElfU0VDUkVUIChubyBWSVRFXyBwcmVmaXggYWxsb3dlZCkuXHJcbiAgLy8gQnJpZGdlIHRoZW0gaW50byB0aGUgY2xpZW50IGJ1bmRsZSBhdCBidWlsZCB0aW1lIHZpYSBgZGVmaW5lYC5cclxuICBjb25zdCBwdWJsaXNoQXBpQmFzZVVybCA9XHJcbiAgICBlbnYuVklURV9QVUJMSVNIX0FQSV9CQVNFX1VSTD8udHJpbSgpIHx8XHJcbiAgICBwcm9jZXNzLmVudi5BUElfQkFTRV9VUkw/LnRyaW0oKSB8fFxyXG4gICAgKG1vZGUgPT09IFwicHJvZHVjdGlvblwiID8gREVGQVVMVF9QUk9EVUNUSU9OX0FQSV9CQVNFX1VSTCA6IFwiXCIpO1xyXG5cclxuICBjb25zdCBhcGlTZWNyZXQgPVxyXG4gICAgZW52LlZJVEVfQVBJX1NFQ1JFVD8udHJpbSgpIHx8IHByb2Nlc3MuZW52LkFQSV9TRUNSRVQ/LnRyaW0oKSB8fCBcIlwiO1xyXG5cclxuICBjb25zdCBlbnZEZWZpbmVzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmc+ID0ge307XHJcbiAgaWYgKHB1Ymxpc2hBcGlCYXNlVXJsKSB7XHJcbiAgICBlbnZEZWZpbmVzW1wiaW1wb3J0Lm1ldGEuZW52LlZJVEVfUFVCTElTSF9BUElfQkFTRV9VUkxcIl0gPSBKU09OLnN0cmluZ2lmeShwdWJsaXNoQXBpQmFzZVVybCk7XHJcbiAgfVxyXG4gIGlmIChhcGlTZWNyZXQpIHtcclxuICAgIGVudkRlZmluZXNbXCJpbXBvcnQubWV0YS5lbnYuVklURV9BUElfU0VDUkVUXCJdID0gSlNPTi5zdHJpbmdpZnkoYXBpU2VjcmV0KTtcclxuICB9XHJcblxyXG4gIHJldHVybiB7XHJcbiAgICBzZXJ2ZXI6IHtcclxuICAgICAgaG9zdDogXCI6OlwiLFxyXG4gICAgICBwb3J0OiA4MDgwLFxyXG4gICAgfSxcclxuICAgIHBsdWdpbnM6IFtcclxuICAgICAgcmVhY3QoKSxcclxuICAgICAgbW9kZSA9PT0gXCJkZXZlbG9wbWVudFwiICYmIGNvbXBvbmVudFRhZ2dlcigpLFxyXG4gICAgICBtb2RlID09PSBcImRldmVsb3BtZW50XCIgJiYgY3JlYXRlQXBpU2VydmVyUGx1Z2luKCksXHJcbiAgICBdLmZpbHRlcihCb29sZWFuKSxcclxuICAgIHJlc29sdmU6IHtcclxuICAgICAgYWxpYXM6IHtcclxuICAgICAgICBcIkBcIjogcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgXCIuL3NyY1wiKSxcclxuICAgICAgfSxcclxuICAgIH0sXHJcbiAgICBkZWZpbmU6IE9iamVjdC5rZXlzKGVudkRlZmluZXMpLmxlbmd0aCA+IDAgPyBlbnZEZWZpbmVzIDogdW5kZWZpbmVkLFxyXG4gIH07XHJcbn0pO1xyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXGFwaS1yb3V0ZXMubWpzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9zaW10ZS9Eb2N1bWVudHMvR2l0a3Jha2VuL0MvaGlsYWwtdXBkYXRlcy93b3JrZXIvYXBpLXJvdXRlcy5tanNcIjtpbXBvcnQgZnMgZnJvbSBcIm5vZGU6ZnMvcHJvbWlzZXNcIjtcclxuaW1wb3J0IHBhdGggZnJvbSBcIm5vZGU6cGF0aFwiO1xyXG5pbXBvcnQgbXVsdGlwYXJ0eSBmcm9tIFwibXVsdGlwYXJ0eVwiO1xyXG5pbXBvcnQgeyByZWFkUHVibGlzaEJyaWRnZVJ1bnRpbWUsIHJ1blB1Ymxpc2hCcmlkZ2UgfSBmcm9tIFwiLi9wdWJsaXNoLWJyaWRnZS5qc1wiO1xyXG5pbXBvcnQgeyB2YWxpZGF0ZUNhcHRpdmF0ZVJ1bnRpbWUgfSBmcm9tIFwiLi9jYXB0aXZhdGUvcnVudGltZS5qc1wiO1xyXG5pbXBvcnQgeyBwcmVwYXJlQXVkaW9Gb3JPdXRwdXQgfSBmcm9tIFwiLi9wcmVwYXJlLWF1ZGlvLWZvci1vdXRwdXQuanNcIjtcclxuaW1wb3J0IHsgbG9hZEFydHdvcmtCdWZmZXIgfSBmcm9tIFwiLi9sb2FkLWFydHdvcmstYnVmZmVyLmpzXCI7XHJcbmltcG9ydCB7IGZldGNoUmVtb3RlQXVkaW9CdWZmZXIgfSBmcm9tIFwiLi9mZXRjaC1yZW1vdGUtYXVkaW8uanNcIjtcclxuaW1wb3J0IHsgcGFyc2VNZWdhRmlsZVVybCB9IGZyb20gXCIuL21lZ2Etc2hhcmVkLXV0aWxzLmpzXCI7XHJcbmltcG9ydCB7XHJcbiAgYmVnaW5Qcm9ncmVzc1N0cmVhbSxcclxuICBlbmRQcm9ncmVzc1N0cmVhbVdpdGhBdWRpbyxcclxuICBlbmRQcm9ncmVzc1N0cmVhbVdpdGhFcnJvcixcclxuICB3cml0ZVBpcGVsaW5lUHJvZ3Jlc3MsXHJcbn0gZnJvbSBcIi4vYXVkaW8tcGlwZWxpbmUtcHJvZ3Jlc3MuanNcIjtcclxuaW1wb3J0IHsgdGVzdERyb3Bib3hDcmVkZW50aWFscyB9IGZyb20gXCIuL2Ryb3Bib3gtdXBsb2FkLXNlcnZpY2UuanNcIjtcclxuaW1wb3J0IHsgdmFsaWRhdGVEcm9wYm94UnVudGltZSB9IGZyb20gXCIuL2Ryb3Bib3gtcnVudGltZS5qc1wiO1xyXG5pbXBvcnQgeyBzY2FuTWVnYVNoYXJlZEZvbGRlciwgc2Nhbk1lZ2FBY2NvdW50Rm9sZGVycyB9IGZyb20gXCIuL21lZ2Etc2Nhbi1zZXJ2aWNlLmpzXCI7XHJcbmltcG9ydCB7IGVucmljaE1lZ2FTY2FuSXRlbXMgfSBmcm9tIFwiLi9tZWdhLWVucmljaC1zZXJ2aWNlLmpzXCI7XHJcbmltcG9ydCB7IHJlcGFpck1lZ2FGaWxlLCB2ZXJpZnlNZWdhU2hhcmVkRm9sZGVycyB9IGZyb20gXCIuL21lZ2EtcmVwYWlyLXNlcnZpY2UuanNcIjtcclxuaW1wb3J0IHsgcmVzZXRXb3Jrc3BhY2VEYXRhRmlsZXMgfSBmcm9tIFwiLi9yZXNldC13b3Jrc3BhY2UtZGF0YS5qc1wiO1xyXG5pbXBvcnQgeyBzYXZlUHJlcGFyZWRBdWRpbyB9IGZyb20gXCIuL3ByZXBhcmVkLWF1ZGlvLXN0b3JlLmpzXCI7XHJcbmltcG9ydCB7IHByb2plY3RSb290IH0gZnJvbSBcIi4vbG9hZC1lbnYuanNcIjtcclxuaW1wb3J0IHsgdmVyaWZ5QXBpQXV0aCB9IGZyb20gXCIuL2FwaS1hdXRoLm1qc1wiO1xyXG5pbXBvcnQgeyBhc3NlcnRQcm94eUF1ZGlvVXJsQWxsb3dlZCB9IGZyb20gXCIuL3Byb3h5LWF1ZGlvLXBvbGljeS5tanNcIjtcclxuaW1wb3J0IHsgbG9nQXBpRXJyb3IsIHJlYWRSZXF1ZXN0Qm9keSwgc2VuZEVycm9yLCBzZW5kSnNvbiB9IGZyb20gXCIuL2FwaS11dGlscy5tanNcIjtcclxuXHJcbmNvbnN0IGdldFJlcXVlc3RVcmwgPSAocmVxKSA9PiBuZXcgVVJMKHJlcS51cmwgPz8gXCIvXCIsIFwiaHR0cDovLzEyNy4wLjAuMVwiKTtcclxuXHJcbmV4cG9ydCBjb25zdCBoYW5kbGVEZWxldGVQdWJsaXNoZWRSZWNvcmQgPSBhc3luYyAocmVxLCByZXMpID0+IHtcclxuICBpZiAocmVxLm1ldGhvZCAhPT0gXCJQT1NUXCIpIHtcclxuICAgIHJldHVybiBmYWxzZTtcclxuICB9XHJcblxyXG4gIHRyeSB7XHJcbiAgICBjb25zdCBwYXlsb2FkID0gYXdhaXQgcmVhZFJlcXVlc3RCb2R5KHJlcSk7XHJcbiAgICBjb25zdCBhbGxvd2VkUm9vdHMgPSBbXHJcbiAgICAgIHBhdGguam9pbihwcm9qZWN0Um9vdCwgXCJkYXRhXCIsIFwicHVibGlzaC1qb2JzXCIpLFxyXG4gICAgICBwYXRoLmpvaW4ocHJvamVjdFJvb3QsIFwiZGF0YVwiLCBcInB1Ymxpc2gtcmVzdWx0c1wiKSxcclxuICAgIF07XHJcbiAgICBjb25zdCByYXdWYWx1ZXMgPSBbcGF5bG9hZD8uam9iRmlsZVBhdGgsIHBheWxvYWQ/LnJlc3VsdEZpbGVQYXRoXS5maWx0ZXIoXHJcbiAgICAgICh2YWx1ZSkgPT4gdHlwZW9mIHZhbHVlID09PSBcInN0cmluZ1wiICYmIHZhbHVlLnRyaW0oKS5sZW5ndGggPiAwLFxyXG4gICAgKTtcclxuXHJcbiAgICBmb3IgKGNvbnN0IHZhbHVlIG9mIHJhd1ZhbHVlcykge1xyXG4gICAgICBpZiAocGF0aC5pc0Fic29sdXRlKHZhbHVlKSkge1xyXG4gICAgICAgIHRocm93IG5ldyBFcnJvcihcIlJlZnVzaW5nIHRvIGRlbGV0ZSBhbiBhYnNvbHV0ZSBwYXRoLlwiKTtcclxuICAgICAgfVxyXG5cclxuICAgICAgY29uc3QgY2FuZGlkYXRlUGF0aCA9IHBhdGgucmVzb2x2ZShwcm9qZWN0Um9vdCwgdmFsdWUpO1xyXG4gICAgICBjb25zdCBpc0NvbnRhaW5lZCA9IGFsbG93ZWRSb290cy5zb21lKChyb290KSA9PiB7XHJcbiAgICAgICAgY29uc3QgcmVsYXRpdmUgPSBwYXRoLnJlbGF0aXZlKHJvb3QsIGNhbmRpZGF0ZVBhdGgpO1xyXG4gICAgICAgIHJldHVybiByZWxhdGl2ZSAhPT0gXCJcIiAmJiAhcmVsYXRpdmUuc3RhcnRzV2l0aChcIi4uXCIpICYmICFwYXRoLmlzQWJzb2x1dGUocmVsYXRpdmUpO1xyXG4gICAgICB9KTtcclxuXHJcbiAgICAgIGlmICghaXNDb250YWluZWQpIHtcclxuICAgICAgICB0aHJvdyBuZXcgRXJyb3IoXCJSZWZ1c2luZyB0byBkZWxldGUgYSBmaWxlIG91dHNpZGUgdGhlIHB1Ymxpc2ggZGF0YSBkaXJlY3Rvcmllcy5cIik7XHJcbiAgICAgIH1cclxuXHJcbiAgICAgIGF3YWl0IGZzLnJtKGNhbmRpZGF0ZVBhdGgsIHsgZm9yY2U6IHRydWUgfSk7XHJcbiAgICB9XHJcblxyXG4gICAgc2VuZEpzb24ocmVzLCAyMDAsIHsgb2s6IHRydWUgfSk7XHJcbiAgfSBjYXRjaCAoZXJyb3IpIHtcclxuICAgIHNlbmRFcnJvcihyZXMsIGVycm9yKTtcclxuICB9XHJcblxyXG4gIHJldHVybiB0cnVlO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGhhbmRsZUxvY2FsUHVibGlzaCA9IGFzeW5jIChyZXEsIHJlcykgPT4ge1xyXG4gIGlmIChyZXEubWV0aG9kICE9PSBcIlBPU1RcIikge1xyXG4gICAgcmV0dXJuIGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgdHJ5IHtcclxuICAgIGNvbnN0IHBheWxvYWQgPSBhd2FpdCByZWFkUmVxdWVzdEJvZHkocmVxKTtcclxuICAgIGNvbnN0IHJlY29yZHMgPSBhd2FpdCBydW5QdWJsaXNoQnJpZGdlKHBheWxvYWQpO1xyXG4gICAgc2VuZEpzb24ocmVzLCAyMDAsIHsgb2s6IHRydWUsIHJlY29yZHMgfSk7XHJcbiAgfSBjYXRjaCAoZXJyb3IpIHtcclxuICAgIHNlbmRFcnJvcihyZXMsIGVycm9yKTtcclxuICB9XHJcblxyXG4gIHJldHVybiB0cnVlO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGhhbmRsZVB1Ymxpc2hSdW50aW1lID0gYXN5bmMgKHJlcSwgcmVzKSA9PiB7XHJcbiAgaWYgKHJlcS5tZXRob2QgIT09IFwiR0VUXCIpIHtcclxuICAgIHJldHVybiBmYWxzZTtcclxuICB9XHJcblxyXG4gIHRyeSB7XHJcbiAgICBjb25zdCByZXF1ZXN0VXJsID0gZ2V0UmVxdWVzdFVybChyZXEpO1xyXG4gICAgY29uc3Qgc2hvdWxkVmFsaWRhdGUgPSByZXF1ZXN0VXJsLnNlYXJjaFBhcmFtcy5nZXQoXCJ2YWxpZGF0ZVwiKSA9PT0gXCIxXCI7XHJcbiAgICBjb25zdCBydW50aW1lID0gc2hvdWxkVmFsaWRhdGVcclxuICAgICAgPyB7XHJcbiAgICAgICAgICBjYXB0aXZhdGU6IGF3YWl0IHZhbGlkYXRlQ2FwdGl2YXRlUnVudGltZSgpLFxyXG4gICAgICAgICAgZHJvcGJveDogdmFsaWRhdGVEcm9wYm94UnVudGltZSgpLFxyXG4gICAgICAgIH1cclxuICAgICAgOiB7XHJcbiAgICAgICAgICAuLi4oYXdhaXQgcmVhZFB1Ymxpc2hCcmlkZ2VSdW50aW1lKCkpLFxyXG4gICAgICAgICAgZHJvcGJveDogdmFsaWRhdGVEcm9wYm94UnVudGltZSgpLFxyXG4gICAgICAgIH07XHJcbiAgICBzZW5kSnNvbihyZXMsIDIwMCwgeyBvazogdHJ1ZSwgLi4ucnVudGltZSB9KTtcclxuICB9IGNhdGNoIChlcnJvcikge1xyXG4gICAgc2VuZEVycm9yKHJlcywgZXJyb3IpO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIHRydWU7XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgaGFuZGxlSGVhbHRoID0gYXN5bmMgKHJlcSwgcmVzKSA9PiB7XHJcbiAgaWYgKHJlcS5tZXRob2QgIT09IFwiR0VUXCIpIHtcclxuICAgIHJldHVybiBmYWxzZTtcclxuICB9XHJcblxyXG4gIHNlbmRKc29uKHJlcywgMjAwLCB7IG9rOiB0cnVlLCBzZXJ2aWNlOiBcImhpbGFsLXVwZGF0ZXMtYXBpXCIgfSk7XHJcbiAgcmV0dXJuIHRydWU7XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgaGFuZGxlU2Nhbk1hc2ppZFNpdGUgPSBhc3luYyAocmVxLCByZXMpID0+IHtcclxuICBpZiAocmVxLm1ldGhvZCAhPT0gXCJHRVRcIikge1xyXG4gICAgcmV0dXJuIGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgdHJ5IHtcclxuICAgIGNvbnN0IHsgc2Nhbk1hc2ppZFNpdGVTb3VyY2UgfSA9IGF3YWl0IGltcG9ydChcIi4uL3NyYy9saWIvYXVkaW8tc291cmNlcy9tYXNqaWQtc2l0ZS50c1wiKTtcclxuICAgIGNvbnN0IHN1bW1hcnkgPSBhd2FpdCBzY2FuTWFzamlkU2l0ZVNvdXJjZSh7IGxpbWl0OiAzMCB9KTtcclxuICAgIHNlbmRKc29uKHJlcywgMjAwLCB7IG9rOiB0cnVlLCBzdW1tYXJ5IH0pO1xyXG4gIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICBzZW5kRXJyb3IocmVzLCBlcnJvcik7XHJcbiAgfVxyXG5cclxuICByZXR1cm4gdHJ1ZTtcclxufTtcclxuXHJcbmV4cG9ydCBjb25zdCBoYW5kbGVTY2FuTWVnYUFsbCA9IGFzeW5jIChyZXEsIHJlcykgPT4ge1xyXG4gIGlmIChyZXEubWV0aG9kICE9PSBcIkdFVFwiKSB7XHJcbiAgICByZXR1cm4gZmFsc2U7XHJcbiAgfVxyXG5cclxuICB0cnkge1xyXG4gICAgY29uc3QgcmVxdWVzdFVybCA9IGdldFJlcXVlc3RVcmwocmVxKTtcclxuICAgIGNvbnN0IGxpbWl0ID0gTnVtYmVyKHJlcXVlc3RVcmwuc2VhcmNoUGFyYW1zLmdldChcImxpbWl0XCIpID8/IFwiMTAwXCIpO1xyXG4gICAgY29uc3Qgc3VtbWFyeSA9IGF3YWl0IHNjYW5NZWdhQWNjb3VudEZvbGRlcnMoeyBsaW1pdCB9KTtcclxuXHJcbiAgICBpZiAoIXN1bW1hcnkpIHtcclxuICAgICAgc2VuZEpzb24ocmVzLCA1MDMsIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJBdXRoZW50aWNhdGVkIE1FR0Egc2Vzc2lvbiBub3QgYXZhaWxhYmxlLlwiIH0pO1xyXG4gICAgICByZXR1cm4gdHJ1ZTtcclxuICAgIH1cclxuXHJcbiAgICBzZW5kSnNvbihyZXMsIDIwMCwgeyBvazogdHJ1ZSwgc3VtbWFyeSB9KTtcclxuICB9IGNhdGNoIChlcnJvcikge1xyXG4gICAgc2VuZEVycm9yKHJlcywgZXJyb3IpO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIHRydWU7XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgaGFuZGxlU2Nhbk1lZ2EgPSBhc3luYyAocmVxLCByZXMpID0+IHtcclxuICBpZiAocmVxLm1ldGhvZCAhPT0gXCJHRVRcIikge1xyXG4gICAgcmV0dXJuIGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgdHJ5IHtcclxuICAgIGNvbnN0IHJlcXVlc3RVcmwgPSBnZXRSZXF1ZXN0VXJsKHJlcSk7XHJcbiAgICBjb25zdCBzaGFyZVVybCA9IHJlcXVlc3RVcmwuc2VhcmNoUGFyYW1zLmdldChcInNoYXJlVXJsXCIpO1xyXG4gICAgY29uc3QgbGltaXQgPSBOdW1iZXIocmVxdWVzdFVybC5zZWFyY2hQYXJhbXMuZ2V0KFwibGltaXRcIikgPz8gXCIyMFwiKTtcclxuXHJcbiAgICBpZiAoIXNoYXJlVXJsKSB7XHJcbiAgICAgIHRocm93IG5ldyBFcnJvcihcInNoYXJlVXJsIHF1ZXJ5IHBhcmFtZXRlciBpcyByZXF1aXJlZC5cIik7XHJcbiAgICB9XHJcblxyXG4gICAgY29uc3Qgc3VtbWFyeSA9IGF3YWl0IHNjYW5NZWdhU2hhcmVkRm9sZGVyKHsgc2hhcmVVcmwsIGxpbWl0IH0pO1xyXG4gICAgc2VuZEpzb24ocmVzLCAyMDAsIHsgb2s6IHRydWUsIHN1bW1hcnkgfSk7XHJcbiAgfSBjYXRjaCAoZXJyb3IpIHtcclxuICAgIHNlbmRFcnJvcihyZXMsIGVycm9yKTtcclxuICB9XHJcblxyXG4gIHJldHVybiB0cnVlO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGhhbmRsZU1lZ2FFbnJpY2ggPSBhc3luYyAocmVxLCByZXMpID0+IHtcclxuICBpZiAocmVxLm1ldGhvZCAhPT0gXCJQT1NUXCIpIHtcclxuICAgIHJldHVybiBmYWxzZTtcclxuICB9XHJcblxyXG4gIHRyeSB7XHJcbiAgICBjb25zdCBib2R5ID0gYXdhaXQgcmVhZFJlcXVlc3RCb2R5KHJlcSk7XHJcbiAgICBjb25zdCBpbnB1dEl0ZW1zID0gQXJyYXkuaXNBcnJheShib2R5Lml0ZW1zKSA/IGJvZHkuaXRlbXMgOiBbXTtcclxuICAgIGNvbnN0IHsgaXRlbXMsIGVucmljaGVkQ291bnQgfSA9IGF3YWl0IGVucmljaE1lZ2FTY2FuSXRlbXMoaW5wdXRJdGVtcyk7XHJcbiAgICBzZW5kSnNvbihyZXMsIDIwMCwgeyBvazogdHJ1ZSwgaXRlbXMsIGVucmljaGVkQ291bnQgfSk7XHJcbiAgfSBjYXRjaCAoZXJyb3IpIHtcclxuICAgIHNlbmRFcnJvcihyZXMsIGVycm9yKTtcclxuICB9XHJcblxyXG4gIHJldHVybiB0cnVlO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGhhbmRsZU1lZ2FSZXBhaXIgPSBhc3luYyAocmVxLCByZXMpID0+IHtcclxuICBpZiAocmVxLm1ldGhvZCAhPT0gXCJQT1NUXCIpIHtcclxuICAgIHJldHVybiBmYWxzZTtcclxuICB9XHJcblxyXG4gIHRyeSB7XHJcbiAgICBjb25zdCBib2R5ID0gYXdhaXQgcmVhZFJlcXVlc3RCb2R5KHJlcSk7XHJcbiAgICBjb25zdCByZXN1bHQgPSBhd2FpdCByZXBhaXJNZWdhRmlsZSh7XHJcbiAgICAgIHNoYXJlVXJsOiB0eXBlb2YgYm9keS5zaGFyZVVybCA9PT0gXCJzdHJpbmdcIiA/IGJvZHkuc2hhcmVVcmwgOiBcIlwiLFxyXG4gICAgICBzZWN0aW9uOiB0eXBlb2YgYm9keS5zZWN0aW9uID09PSBcInN0cmluZ1wiID8gYm9keS5zZWN0aW9uIDogdW5kZWZpbmVkLFxyXG4gICAgICBhdWRpb1VybDogdHlwZW9mIGJvZHkuYXVkaW9VcmwgPT09IFwic3RyaW5nXCIgPyBib2R5LmF1ZGlvVXJsIDogdW5kZWZpbmVkLFxyXG4gICAgICBtZWdhRmlsZUlkOiB0eXBlb2YgYm9keS5tZWdhRmlsZUlkID09PSBcInN0cmluZ1wiID8gYm9keS5tZWdhRmlsZUlkIDogdW5kZWZpbmVkLFxyXG4gICAgICB0aW1lc3RhbXA6XHJcbiAgICAgICAgdHlwZW9mIGJvZHkubWVnYVRpbWVzdGFtcCA9PT0gXCJudW1iZXJcIlxyXG4gICAgICAgICAgPyBib2R5Lm1lZ2FUaW1lc3RhbXBcclxuICAgICAgICAgIDogTnVtYmVyKGJvZHkubWVnYVRpbWVzdGFtcCkgfHwgdW5kZWZpbmVkLFxyXG4gICAgICBkcnlSdW46IGJvZHkuZHJ5UnVuID09PSB0cnVlLFxyXG4gICAgfSk7XHJcblxyXG4gICAgc2VuZEpzb24ocmVzLCAyMDAsIHsgb2s6IHRydWUsIHJlc3VsdCB9KTtcclxuICB9IGNhdGNoIChlcnJvcikge1xyXG4gICAgc2VuZEVycm9yKHJlcywgZXJyb3IpO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIHRydWU7XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgaGFuZGxlTWVnYVZlcmlmeSA9IGFzeW5jIChyZXEsIHJlcykgPT4ge1xyXG4gIGlmIChyZXEubWV0aG9kICE9PSBcIkdFVFwiKSB7XHJcbiAgICByZXR1cm4gZmFsc2U7XHJcbiAgfVxyXG5cclxuICB0cnkge1xyXG4gICAgY29uc3QgcmVxdWVzdFVybCA9IGdldFJlcXVlc3RVcmwocmVxKTtcclxuICAgIGNvbnN0IGxpbWl0ID0gTnVtYmVyKHJlcXVlc3RVcmwuc2VhcmNoUGFyYW1zLmdldChcImxpbWl0XCIpID8/IFwiMTAwXCIpO1xyXG4gICAgY29uc3QgZm9sZGVyTGlua3NQYXJhbSA9IHJlcXVlc3RVcmwuc2VhcmNoUGFyYW1zLmdldChcImZvbGRlckxpbmtzXCIpO1xyXG4gICAgY29uc3QgZm9sZGVyTGlua3MgPSBmb2xkZXJMaW5rc1BhcmFtID8gSlNPTi5wYXJzZShmb2xkZXJMaW5rc1BhcmFtKSA6IHVuZGVmaW5lZDtcclxuICAgIGNvbnN0IHJlcG9ydCA9IGF3YWl0IHZlcmlmeU1lZ2FTaGFyZWRGb2xkZXJzKHsgZm9sZGVyTGlua3MsIGxpbWl0IH0pO1xyXG4gICAgc2VuZEpzb24ocmVzLCAyMDAsIHsgb2s6IHRydWUsIHJlcG9ydCB9KTtcclxuICB9IGNhdGNoIChlcnJvcikge1xyXG4gICAgc2VuZEVycm9yKHJlcywgZXJyb3IpO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIHRydWU7XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgaGFuZGxlU2NhbkxpdmVNYXNqaWQgPSBhc3luYyAocmVxLCByZXMpID0+IHtcclxuICBpZiAocmVxLm1ldGhvZCAhPT0gXCJHRVRcIikge1xyXG4gICAgcmV0dXJuIGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgdHJ5IHtcclxuICAgIGNvbnN0IHJlcXVlc3RVcmwgPSBnZXRSZXF1ZXN0VXJsKHJlcSk7XHJcbiAgICBjb25zdCBsaW1pdCA9IE51bWJlcihyZXF1ZXN0VXJsLnNlYXJjaFBhcmFtcy5nZXQoXCJsaW1pdFwiKSA/PyBcIjVcIik7XHJcbiAgICBjb25zdCB7IHNjYW5MaXZlTWFzamlkU291cmNlIH0gPSBhd2FpdCBpbXBvcnQoXCIuLi9zcmMvbGliL2F1ZGlvLXNvdXJjZXMvbGl2ZS1tYXNqaWQudHNcIik7XHJcbiAgICBjb25zdCByZXN1bHQgPSBhd2FpdCBzY2FuTGl2ZU1hc2ppZFNvdXJjZSh7IGxpbWl0IH0pO1xyXG4gICAgc2VuZEpzb24ocmVzLCAyMDAsIHsgb2s6IHRydWUsIHJlc3VsdCB9KTtcclxuICB9IGNhdGNoIChlcnJvcikge1xyXG4gICAgc2VuZEVycm9yKHJlcywgZXJyb3IpO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIHRydWU7XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgaGFuZGxlRW1iZWRNZXRhZGF0YSA9IGFzeW5jIChyZXEsIHJlcykgPT4ge1xyXG4gIGlmIChyZXEubWV0aG9kICE9PSBcIlBPU1RcIikge1xyXG4gICAgcmV0dXJuIGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgdHJ5IHtcclxuICAgIGNvbnN0IGZvcm0gPSBuZXcgbXVsdGlwYXJ0eS5Gb3JtKCk7XHJcbiAgICBjb25zdCB7IGZpZWxkcywgZmlsZXMgfSA9IGF3YWl0IG5ldyBQcm9taXNlKChyZXNvbHZlLCByZWplY3QpID0+IHtcclxuICAgICAgZm9ybS5wYXJzZShyZXEsIChlcnIsIHBhcnNlZEZpZWxkcywgcGFyc2VkRmlsZXMpID0+IHtcclxuICAgICAgICBpZiAoZXJyKSB7XHJcbiAgICAgICAgICByZWplY3QoZXJyKTtcclxuICAgICAgICB9IGVsc2Uge1xyXG4gICAgICAgICAgcmVzb2x2ZSh7IGZpZWxkczogcGFyc2VkRmllbGRzLCBmaWxlczogcGFyc2VkRmlsZXMgfSk7XHJcbiAgICAgICAgfVxyXG4gICAgICB9KTtcclxuICAgIH0pO1xyXG5cclxuICAgIGNvbnN0IHdhbnRzUHJvZ3Jlc3NTdHJlYW0gPSBmaWVsZHMuc3RyZWFtPy5bMF0gPT09IFwiMVwiO1xyXG4gICAgY29uc3QgbWV0YWRhdGEgPSB7XHJcbiAgICAgIHRpdGxlOiBmaWVsZHMudGl0bGU/LlswXSxcclxuICAgICAgYXJ0aXN0OiBmaWVsZHMuYXJ0aXN0Py5bMF0sXHJcbiAgICAgIGFsYnVtOiBmaWVsZHMuYWxidW0/LlswXSxcclxuICAgICAgeWVhcjogZmllbGRzLnllYXI/LlswXSxcclxuICAgICAgZ2VucmU6IGZpZWxkcy5nZW5yZT8uWzBdLFxyXG4gICAgICBjYXRlZ29yeTogZmllbGRzLmNhdGVnb3J5Py5bMF0sXHJcbiAgICB9O1xyXG5cclxuICAgIGNvbnN0IHJlcG9ydCA9IChldmVudCkgPT4ge1xyXG4gICAgICBpZiAod2FudHNQcm9ncmVzc1N0cmVhbSkge1xyXG4gICAgICAgIHdyaXRlUGlwZWxpbmVQcm9ncmVzcyhyZXMsIGV2ZW50KTtcclxuICAgICAgfVxyXG4gICAgfTtcclxuXHJcbiAgICBpZiAod2FudHNQcm9ncmVzc1N0cmVhbSkge1xyXG4gICAgICBiZWdpblByb2dyZXNzU3RyZWFtKHJlcyk7XHJcbiAgICB9XHJcblxyXG4gICAgcmVwb3J0KHtcclxuICAgICAgc3RlcDogXCJhcnR3b3JrXCIsXHJcbiAgICAgIHN0YXR1czogXCJhY3RpdmVcIixcclxuICAgICAgbWVzc2FnZTogXCJMb2FkaW5nIGNhdGVnb3J5IGFydHdvcmsgZm9yIElEMyBlbWJlZFx1MjAyNlwiLFxyXG4gICAgICBwZXJjZW50OiA1LFxyXG4gICAgfSk7XHJcblxyXG4gICAgY29uc3QgYXVkaW9GaWxlID0gZmlsZXMuYXVkaW8/LlswXTtcclxuICAgIGNvbnN0IHJlbW90ZUF1ZGlvVXJsID0gZmllbGRzLmF1ZGlvVXJsPy5bMF07XHJcblxyXG4gICAgbGV0IGFydHdvcmtCdWZmZXIgPSBudWxsO1xyXG4gICAgY29uc3QgYXJ0d29ya0ZpbGUgPSBmaWxlcy5hcnR3b3JrPy5bMF07XHJcbiAgICBpZiAoYXJ0d29ya0ZpbGUpIHtcclxuICAgICAgYXJ0d29ya0J1ZmZlciA9IGF3YWl0IGZzLnJlYWRGaWxlKGFydHdvcmtGaWxlLnBhdGgpO1xyXG4gICAgICBhd2FpdCBmcy51bmxpbmsoYXJ0d29ya0ZpbGUucGF0aCk7XHJcbiAgICB9IGVsc2Uge1xyXG4gICAgICBhcnR3b3JrQnVmZmVyID0gYXdhaXQgbG9hZEFydHdvcmtCdWZmZXIoZmllbGRzLnRodW1ibmFpbD8uWzBdLCB7XHJcbiAgICAgICAgY2F0ZWdvcnk6IG1ldGFkYXRhLmNhdGVnb3J5LFxyXG4gICAgICAgIGFsYnVtOiBtZXRhZGF0YS5hbGJ1bSxcclxuICAgICAgfSk7XHJcbiAgICB9XHJcblxyXG4gICAgcmVwb3J0KHtcclxuICAgICAgc3RlcDogXCJhcnR3b3JrXCIsXHJcbiAgICAgIHN0YXR1czogXCJkb25lXCIsXHJcbiAgICAgIG1lc3NhZ2U6IGFydHdvcmtCdWZmZXIgPyBcIkFydHdvcmsgbG9hZGVkLlwiIDogXCJDb250aW51aW5nIHdpdGhvdXQgYXJ0d29yay5cIixcclxuICAgICAgcGVyY2VudDogMTAsXHJcbiAgICB9KTtcclxuXHJcbiAgICBsZXQgYXVkaW9CdWZmZXI7XHJcbiAgICBpZiAoYXVkaW9GaWxlKSB7XHJcbiAgICAgIHJlcG9ydCh7XHJcbiAgICAgICAgc3RlcDogXCJleHRyYWN0XCIsXHJcbiAgICAgICAgc3RhdHVzOiBcImFjdGl2ZVwiLFxyXG4gICAgICAgIG1lc3NhZ2U6IFwiUmVhZGluZyB1cGxvYWRlZCBhdWRpbyBmaWxlXHUyMDI2XCIsXHJcbiAgICAgICAgcGVyY2VudDogMTUsXHJcbiAgICAgIH0pO1xyXG4gICAgICBhdWRpb0J1ZmZlciA9IGF3YWl0IGZzLnJlYWRGaWxlKGF1ZGlvRmlsZS5wYXRoKTtcclxuICAgICAgYXdhaXQgZnMudW5saW5rKGF1ZGlvRmlsZS5wYXRoKTtcclxuICAgICAgcmVwb3J0KHtcclxuICAgICAgICBzdGVwOiBcImV4dHJhY3RcIixcclxuICAgICAgICBzdGF0dXM6IFwiZG9uZVwiLFxyXG4gICAgICAgIG1lc3NhZ2U6IGBMb2FkZWQgJHtNYXRoLnJvdW5kKGF1ZGlvQnVmZmVyLmxlbmd0aCAvIDEwMjQgLyAxMDI0KX0gTUIgdXBsb2FkZWQgYXVkaW8uYCxcclxuICAgICAgICBwZXJjZW50OiA0MCxcclxuICAgICAgfSk7XHJcbiAgICB9IGVsc2UgaWYgKHJlbW90ZUF1ZGlvVXJsKSB7XHJcbiAgICAgIGNvbnN0IGV4dHJhY3RNZXNzYWdlID0gcGFyc2VNZWdhRmlsZVVybChyZW1vdGVBdWRpb1VybClcclxuICAgICAgICA/IFwiRXh0cmFjdGluZyBlbmNyeXB0ZWQgYXVkaW8gZnJvbSBNRUdBIHNoYXJlZCBmb2xkZXJcdTIwMjZcIlxyXG4gICAgICAgIDogXCJEb3dubG9hZGluZyBzb3VyY2UgYXVkaW8gZnJvbSByZW1vdGUgVVJMXHUyMDI2XCI7XHJcbiAgICAgIHJlcG9ydCh7XHJcbiAgICAgICAgc3RlcDogXCJleHRyYWN0XCIsXHJcbiAgICAgICAgc3RhdHVzOiBcImFjdGl2ZVwiLFxyXG4gICAgICAgIG1lc3NhZ2U6IGV4dHJhY3RNZXNzYWdlLFxyXG4gICAgICAgIHBlcmNlbnQ6IDEyLFxyXG4gICAgICB9KTtcclxuICAgICAgYXVkaW9CdWZmZXIgPSBhd2FpdCBmZXRjaFJlbW90ZUF1ZGlvQnVmZmVyKHJlbW90ZUF1ZGlvVXJsLCB7IG9uUHJvZ3Jlc3M6IHJlcG9ydCB9KTtcclxuICAgIH0gZWxzZSB7XHJcbiAgICAgIHRocm93IG5ldyBFcnJvcihcIk5vIGF1ZGlvIGZpbGUgb3IgYXVkaW9VcmwgcHJvdmlkZWQuXCIpO1xyXG4gICAgfVxyXG5cclxuICAgIGNvbnN0IHJlc3VsdCA9IGF3YWl0IHByZXBhcmVBdWRpb0Zvck91dHB1dChhdWRpb0J1ZmZlciwgbWV0YWRhdGEsIGFydHdvcmtCdWZmZXIsIHtcclxuICAgICAgb25Qcm9ncmVzczogcmVwb3J0LFxyXG4gICAgfSk7XHJcblxyXG4gICAgcmVwb3J0KHtcclxuICAgICAgc3RlcDogXCJkb3dubG9hZFwiLFxyXG4gICAgICBzdGF0dXM6IFwiYWN0aXZlXCIsXHJcbiAgICAgIG1lc3NhZ2U6IFwiUGFja2FnaW5nIHRhZ2dlZCBNUDMgZm9yIGRvd25sb2FkXHUyMDI2XCIsXHJcbiAgICAgIHBlcmNlbnQ6IDk2LFxyXG4gICAgfSk7XHJcblxyXG4gICAgY29uc3Qgc2F2ZVByZXBhcmVkS2V5ID0gZmllbGRzLnNhdmVQcmVwYXJlZEtleT8uWzBdO1xyXG4gICAgaWYgKHNhdmVQcmVwYXJlZEtleSkge1xyXG4gICAgICBhd2FpdCBzYXZlUHJlcGFyZWRBdWRpbyhzYXZlUHJlcGFyZWRLZXksIHJlc3VsdC5hdWRpb0J1ZmZlcik7XHJcbiAgICB9XHJcblxyXG4gICAgaWYgKHdhbnRzUHJvZ3Jlc3NTdHJlYW0pIHtcclxuICAgICAgcmVwb3J0KHtcclxuICAgICAgICBzdGVwOiBcImRvd25sb2FkXCIsXHJcbiAgICAgICAgc3RhdHVzOiBcImRvbmVcIixcclxuICAgICAgICBtZXNzYWdlOiBcIlJlYWR5IHRvIHNhdmUgZmlsZS5cIixcclxuICAgICAgICBwZXJjZW50OiAxMDAsXHJcbiAgICAgIH0pO1xyXG4gICAgICBlbmRQcm9ncmVzc1N0cmVhbVdpdGhBdWRpbyhyZXMsIHJlc3VsdC5hdWRpb0J1ZmZlcik7XHJcbiAgICAgIHJldHVybiB0cnVlO1xyXG4gICAgfVxyXG5cclxuICAgIHJlcy5zdGF0dXNDb2RlID0gMjAwO1xyXG4gICAgcmVzLnNldEhlYWRlcihcIkNvbnRlbnQtVHlwZVwiLCBcImF1ZGlvL21wZWdcIik7XHJcbiAgICByZXMuc2V0SGVhZGVyKFxyXG4gICAgICBcIkNvbnRlbnQtRGlzcG9zaXRpb25cIixcclxuICAgICAgYGF0dGFjaG1lbnQ7IGZpbGVuYW1lPVwiJHttZXRhZGF0YS50aXRsZSB8fCBcImF1ZGlvXCJ9Lm1wM1wiYCxcclxuICAgICk7XHJcbiAgICBpZiAocmVzdWx0LmJpdHJhdGUpIHtcclxuICAgICAgcmVzLnNldEhlYWRlcihcIlgtQXVkaW8tQml0cmF0ZVwiLCByZXN1bHQuYml0cmF0ZS50b1N0cmluZygpKTtcclxuICAgIH1cclxuICAgIHJlcy5lbmQocmVzdWx0LmF1ZGlvQnVmZmVyKTtcclxuICB9IGNhdGNoIChlcnJvcikge1xyXG4gICAgaWYgKHJlcy5oZWFkZXJzU2VudCkge1xyXG4gICAgICBlbmRQcm9ncmVzc1N0cmVhbVdpdGhFcnJvcihyZXMsIGVycm9yKTtcclxuICAgICAgcmV0dXJuIHRydWU7XHJcbiAgICB9XHJcblxyXG4gICAgc2VuZEVycm9yKHJlcywgZXJyb3IpO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIHRydWU7XHJcbn07XHJcblxyXG5jb25zdCBtZWdhQXVkaW9DYWNoZSA9IG5ldyBNYXAoKTtcclxuXHJcbmV4cG9ydCBjb25zdCBoYW5kbGVQcm94eUF1ZGlvID0gYXN5bmMgKHJlcSwgcmVzKSA9PiB7XHJcbiAgaWYgKHJlcS5tZXRob2QgIT09IFwiR0VUXCIgJiYgcmVxLm1ldGhvZCAhPT0gXCJIRUFEXCIpIHtcclxuICAgIHJldHVybiBmYWxzZTtcclxuICB9XHJcblxyXG4gIHRyeSB7XHJcbiAgICBjb25zdCByZXF1ZXN0VXJsID0gZ2V0UmVxdWVzdFVybChyZXEpO1xyXG4gICAgY29uc3QgdGFyZ2V0VXJsID0gcmVxdWVzdFVybC5zZWFyY2hQYXJhbXMuZ2V0KFwidXJsXCIpO1xyXG4gICAgY29uc3QgdmFsaWRhdGVkVXJsID0gYXNzZXJ0UHJveHlBdWRpb1VybEFsbG93ZWQodGFyZ2V0VXJsKTtcclxuXHJcbiAgICBpZiAocGFyc2VNZWdhRmlsZVVybCh2YWxpZGF0ZWRVcmwpKSB7XHJcbiAgICAgIGxldCBidWZmZXIgPSBtZWdhQXVkaW9DYWNoZS5nZXQodmFsaWRhdGVkVXJsKTtcclxuICAgICAgaWYgKCFidWZmZXIpIHtcclxuICAgICAgICBidWZmZXIgPSBhd2FpdCBmZXRjaFJlbW90ZUF1ZGlvQnVmZmVyKHZhbGlkYXRlZFVybCk7XHJcbiAgICAgICAgbWVnYUF1ZGlvQ2FjaGUuc2V0KHZhbGlkYXRlZFVybCwgYnVmZmVyKTtcclxuICAgICAgICBzZXRUaW1lb3V0KCgpID0+IG1lZ2FBdWRpb0NhY2hlLmRlbGV0ZSh2YWxpZGF0ZWRVcmwpLCA1ICogNjAgKiAxMDAwKTsgLy8gNSBtaW4gVFRMXHJcbiAgICAgIH1cclxuXHJcbiAgICAgIGlmIChyZXEubWV0aG9kID09PSBcIkhFQURcIikge1xyXG4gICAgICAgIHJlcy5zdGF0dXNDb2RlID0gMjAwO1xyXG4gICAgICAgIHJlcy5zZXRIZWFkZXIoXCJDb250ZW50LVR5cGVcIiwgXCJhdWRpby9tcGVnXCIpO1xyXG4gICAgICAgIHJlcy5zZXRIZWFkZXIoXCJDb250ZW50LUxlbmd0aFwiLCBTdHJpbmcoYnVmZmVyLmxlbmd0aCkpO1xyXG4gICAgICAgIHJlcy5zZXRIZWFkZXIoXCJBY2NlcHQtUmFuZ2VzXCIsIFwiYnl0ZXNcIik7XHJcbiAgICAgICAgcmVzLmVuZCgpO1xyXG4gICAgICAgIHJldHVybiB0cnVlO1xyXG4gICAgICB9XHJcblxyXG4gICAgICBjb25zdCByYW5nZUhlYWRlciA9IHJlcS5oZWFkZXJzLnJhbmdlID8gU3RyaW5nKHJlcS5oZWFkZXJzLnJhbmdlKSA6IFwiXCI7XHJcbiAgICAgIGNvbnN0IHJhbmdlTWF0Y2ggPSAvXmJ5dGVzPShcXGQrKS0oXFxkKikkL2kuZXhlYyhyYW5nZUhlYWRlcik7XHJcblxyXG4gICAgICByZXMuc3RhdHVzQ29kZSA9IDIwMDtcclxuICAgICAgcmVzLnNldEhlYWRlcihcIkNvbnRlbnQtVHlwZVwiLCBcImF1ZGlvL21wZWdcIik7XHJcbiAgICAgIHJlcy5zZXRIZWFkZXIoXCJBY2NlcHQtUmFuZ2VzXCIsIFwiYnl0ZXNcIik7XHJcbiAgICAgIHJlcy5zZXRIZWFkZXIoXCJDb250ZW50LUxlbmd0aFwiLCBTdHJpbmcoYnVmZmVyLmxlbmd0aCkpO1xyXG5cclxuICAgICAgaWYgKHJhbmdlTWF0Y2gpIHtcclxuICAgICAgICBjb25zdCBzdGFydCA9IE51bWJlcihyYW5nZU1hdGNoWzFdKTtcclxuICAgICAgICBjb25zdCBlbmQgPSByYW5nZU1hdGNoWzJdID8gTnVtYmVyKHJhbmdlTWF0Y2hbMl0pIDogYnVmZmVyLmxlbmd0aCAtIDE7XHJcbiAgICAgICAgY29uc3QgY2h1bmsgPSBidWZmZXIuc3ViYXJyYXkoc3RhcnQsIGVuZCArIDEpO1xyXG4gICAgICAgIHJlcy5zdGF0dXNDb2RlID0gMjA2O1xyXG4gICAgICAgIHJlcy5zZXRIZWFkZXIoXCJDb250ZW50LVJhbmdlXCIsIGBieXRlcyAke3N0YXJ0fS0ke2VuZH0vJHtidWZmZXIubGVuZ3RofWApO1xyXG4gICAgICAgIHJlcy5zZXRIZWFkZXIoXCJDb250ZW50LUxlbmd0aFwiLCBTdHJpbmcoY2h1bmsubGVuZ3RoKSk7XHJcbiAgICAgICAgcmVzLmVuZChjaHVuayk7XHJcbiAgICAgICAgcmV0dXJuIHRydWU7XHJcbiAgICAgIH1cclxuXHJcbiAgICAgIHJlcy5lbmQoYnVmZmVyKTtcclxuICAgICAgcmV0dXJuIHRydWU7XHJcbiAgICB9XHJcblxyXG4gICAgY29uc3QgdXBzdHJlYW1IZWFkZXJzID0ge1xyXG4gICAgICBcIlVzZXItQWdlbnRcIjogXCJoaWxhbC11cGRhdGVzLWF1ZGlvLWZldGNoLzEuMFwiLFxyXG4gICAgICBBY2NlcHQ6IFwiYXVkaW8vbXBlZyxhdWRpby8qLCovKlwiLFxyXG4gICAgfTtcclxuXHJcbiAgICBpZiAocmVxLmhlYWRlcnMucmFuZ2UpIHtcclxuICAgICAgdXBzdHJlYW1IZWFkZXJzLlJhbmdlID0gU3RyaW5nKHJlcS5oZWFkZXJzLnJhbmdlKTtcclxuICAgIH1cclxuXHJcbiAgICBjb25zdCB1cHN0cmVhbSA9IGF3YWl0IGZldGNoKHZhbGlkYXRlZFVybCwge1xyXG4gICAgICBtZXRob2Q6IHJlcS5tZXRob2QsXHJcbiAgICAgIGhlYWRlcnM6IHVwc3RyZWFtSGVhZGVycyxcclxuICAgICAgcmVkaXJlY3Q6IFwiZm9sbG93XCIsXHJcbiAgICB9KTtcclxuXHJcbiAgICByZXMuc3RhdHVzQ29kZSA9IHVwc3RyZWFtLnN0YXR1cztcclxuXHJcbiAgICBmb3IgKGNvbnN0IGhlYWRlck5hbWUgb2YgW1wiY29udGVudC10eXBlXCIsIFwiY29udGVudC1sZW5ndGhcIiwgXCJhY2NlcHQtcmFuZ2VzXCIsIFwiY29udGVudC1yYW5nZVwiXSkge1xyXG4gICAgICBjb25zdCB2YWx1ZSA9IHVwc3RyZWFtLmhlYWRlcnMuZ2V0KGhlYWRlck5hbWUpO1xyXG4gICAgICBpZiAodmFsdWUpIHtcclxuICAgICAgICByZXMuc2V0SGVhZGVyKGhlYWRlck5hbWUsIHZhbHVlKTtcclxuICAgICAgfVxyXG4gICAgfVxyXG5cclxuICAgIGlmICghdXBzdHJlYW0uaGVhZGVycy5nZXQoXCJjb250ZW50LXR5cGVcIikpIHtcclxuICAgICAgcmVzLnNldEhlYWRlcihcIkNvbnRlbnQtVHlwZVwiLCBcImF1ZGlvL21wZWdcIik7XHJcbiAgICB9XHJcblxyXG4gICAgaWYgKHJlcS5tZXRob2QgPT09IFwiSEVBRFwiKSB7XHJcbiAgICAgIHJlcy5lbmQoKTtcclxuICAgICAgcmV0dXJuIHRydWU7XHJcbiAgICB9XHJcblxyXG4gICAgY29uc3QgYnVmZmVyID0gQnVmZmVyLmZyb20oYXdhaXQgdXBzdHJlYW0uYXJyYXlCdWZmZXIoKSk7XHJcbiAgICByZXMuZW5kKGJ1ZmZlcik7XHJcbiAgfSBjYXRjaCAoZXJyb3IpIHtcclxuICAgIHNlbmRFcnJvcihyZXMsIGVycm9yKTtcclxuICB9XHJcblxyXG4gIHJldHVybiB0cnVlO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGhhbmRsZVRlc3REcm9wYm94Q3JlZGVudGlhbHMgPSBhc3luYyAocmVxLCByZXMpID0+IHtcclxuICBpZiAocmVxLm1ldGhvZCAhPT0gXCJQT1NUXCIpIHtcclxuICAgIHJldHVybiBmYWxzZTtcclxuICB9XHJcblxyXG4gIHRyeSB7XHJcbiAgICBjb25zdCBwYXlsb2FkID0gYXdhaXQgcmVhZFJlcXVlc3RCb2R5KHJlcSk7XHJcbiAgICBjb25zdCB7IHJlc29sdmVEcm9wYm94QWNjZXNzVG9rZW4gfSA9IGF3YWl0IGltcG9ydChcIi4vZHJvcGJveC1ydW50aW1lLmpzXCIpO1xyXG4gICAgY29uc3QgYWNjZXNzVG9rZW4gPSBwYXlsb2FkLnVzZUVudlxyXG4gICAgICA/IGF3YWl0IHJlc29sdmVEcm9wYm94QWNjZXNzVG9rZW4oKVxyXG4gICAgICA6IGF3YWl0IHJlc29sdmVEcm9wYm94QWNjZXNzVG9rZW4ocGF5bG9hZC5hY2Nlc3NUb2tlbik7XHJcbiAgICBjb25zdCByZXN1bHQgPSBhd2FpdCB0ZXN0RHJvcGJveENyZWRlbnRpYWxzKGFjY2Vzc1Rva2VuKTtcclxuICAgIHNlbmRKc29uKHJlcywgMjAwLCByZXN1bHQpO1xyXG4gIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICBsb2dBcGlFcnJvcihcInRlc3QtZHJvcGJveC1jcmVkZW50aWFsc1wiLCBlcnJvcik7XHJcbiAgICBzZW5kSnNvbihyZXMsIDUwMCwge1xyXG4gICAgICBzdWNjZXNzOiBmYWxzZSxcclxuICAgICAgbWVzc2FnZTogXCJEcm9wYm94IGNyZWRlbnRpYWwgdGVzdCBmYWlsZWQuXCIsXHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIHJldHVybiB0cnVlO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGhhbmRsZVJlc2V0V29ya3NwYWNlID0gYXN5bmMgKHJlcSwgcmVzKSA9PiB7XHJcbiAgaWYgKHJlcS5tZXRob2QgIT09IFwiUE9TVFwiKSB7XHJcbiAgICByZXR1cm4gZmFsc2U7XHJcbiAgfVxyXG5cclxuICB0cnkge1xyXG4gICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgcmVzZXRXb3Jrc3BhY2VEYXRhRmlsZXMoKTtcclxuICAgIHNlbmRKc29uKHJlcywgMjAwLCByZXN1bHQpO1xyXG4gIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICBzZW5kRXJyb3IocmVzLCBlcnJvcik7XHJcbiAgfVxyXG5cclxuICByZXR1cm4gdHJ1ZTtcclxufTtcclxuXHJcbmNvbnN0IEFQSV9ST1VURVMgPSBbXHJcbiAgeyBwYXRoOiBcIi9hcGkvaGVhbHRoXCIsIGhhbmRsZXI6IGhhbmRsZUhlYWx0aCB9LFxyXG4gIHsgcGF0aDogXCIvYXBpL2RlbGV0ZS1wdWJsaXNoZWQtcmVjb3JkXCIsIGhhbmRsZXI6IGhhbmRsZURlbGV0ZVB1Ymxpc2hlZFJlY29yZCB9LFxyXG4gIHsgcGF0aDogXCIvYXBpL2xvY2FsLXB1Ymxpc2hcIiwgaGFuZGxlcjogaGFuZGxlTG9jYWxQdWJsaXNoIH0sXHJcbiAgeyBwYXRoOiBcIi9hcGkvcHVibGlzaC1ydW50aW1lXCIsIGhhbmRsZXI6IGhhbmRsZVB1Ymxpc2hSdW50aW1lIH0sXHJcbiAgeyBwYXRoOiBcIi9hcGkvc2Nhbi1tYXNqaWQtc2l0ZVwiLCBoYW5kbGVyOiBoYW5kbGVTY2FuTWFzamlkU2l0ZSB9LFxyXG4gIHsgcGF0aDogXCIvYXBpL3NjYW4tbWVnYS1hbGxcIiwgaGFuZGxlcjogaGFuZGxlU2Nhbk1lZ2FBbGwgfSxcclxuICB7IHBhdGg6IFwiL2FwaS9zY2FuLW1lZ2FcIiwgaGFuZGxlcjogaGFuZGxlU2Nhbk1lZ2EgfSxcclxuICB7IHBhdGg6IFwiL2FwaS9tZWdhLWVucmljaFwiLCBoYW5kbGVyOiBoYW5kbGVNZWdhRW5yaWNoIH0sXHJcbiAgeyBwYXRoOiBcIi9hcGkvbWVnYS1yZXBhaXJcIiwgaGFuZGxlcjogaGFuZGxlTWVnYVJlcGFpciB9LFxyXG4gIHsgcGF0aDogXCIvYXBpL21lZ2EtdmVyaWZ5XCIsIGhhbmRsZXI6IGhhbmRsZU1lZ2FWZXJpZnkgfSxcclxuICB7IHBhdGg6IFwiL2FwaS9zY2FuLWxpdmUtbWFzamlkXCIsIGhhbmRsZXI6IGhhbmRsZVNjYW5MaXZlTWFzamlkIH0sXHJcbiAgeyBwYXRoOiBcIi9hcGkvZW1iZWQtbWV0YWRhdGFcIiwgaGFuZGxlcjogaGFuZGxlRW1iZWRNZXRhZGF0YSB9LFxyXG4gIHsgcGF0aDogXCIvYXBpL3Byb3h5LWF1ZGlvXCIsIGhhbmRsZXI6IGhhbmRsZVByb3h5QXVkaW8gfSxcclxuICB7IHBhdGg6IFwiL2FwaS90ZXN0LWRyb3Bib3gtY3JlZGVudGlhbHNcIiwgaGFuZGxlcjogaGFuZGxlVGVzdERyb3Bib3hDcmVkZW50aWFscyB9LFxyXG4gIHsgcGF0aDogXCIvYXBpL3Jlc2V0LXdvcmtzcGFjZVwiLCBoYW5kbGVyOiBoYW5kbGVSZXNldFdvcmtzcGFjZSB9LFxyXG5dO1xyXG5cclxuZXhwb3J0IGNvbnN0IGhhbmRsZUFwaVJlcXVlc3QgPSBhc3luYyAocmVxLCByZXMpID0+IHtcclxuICBpZiAoIXZlcmlmeUFwaUF1dGgocmVxLCByZXMpKSB7XHJcbiAgICByZXR1cm4gdHJ1ZTtcclxuICB9XHJcblxyXG4gIGNvbnN0IHBhdGhuYW1lID0gZ2V0UmVxdWVzdFVybChyZXEpLnBhdGhuYW1lO1xyXG4gIGNvbnN0IHJvdXRlID0gQVBJX1JPVVRFUy5maW5kKChlbnRyeSkgPT4gZW50cnkucGF0aCA9PT0gcGF0aG5hbWUpO1xyXG5cclxuICBpZiAoIXJvdXRlKSB7XHJcbiAgICByZXR1cm4gZmFsc2U7XHJcbiAgfVxyXG5cclxuICBjb25zdCBoYW5kbGVkID0gYXdhaXQgcm91dGUuaGFuZGxlcihyZXEsIHJlcyk7XHJcbiAgaWYgKCFoYW5kbGVkKSB7XHJcbiAgICBzZW5kSnNvbihyZXMsIDQwNSwgeyBvazogZmFsc2UsIGVycm9yOiBcIk1ldGhvZCBub3QgYWxsb3dlZFwiIH0pO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIHRydWU7XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgcmVnaXN0ZXJFeHByZXNzQXBpUm91dGVzID0gKGFwcCkgPT4ge1xyXG4gIGZvciAoY29uc3Qgcm91dGUgb2YgQVBJX1JPVVRFUykge1xyXG4gICAgYXBwLmFsbChyb3V0ZS5wYXRoLCBhc3luYyAocmVxLCByZXMpID0+IHtcclxuICAgICAgY29uc3QgaGFuZGxlZCA9IGF3YWl0IHJvdXRlLmhhbmRsZXIocmVxLCByZXMpO1xyXG4gICAgICBpZiAoIWhhbmRsZWQpIHtcclxuICAgICAgICBzZW5kSnNvbihyZXMsIDQwNSwgeyBvazogZmFsc2UsIGVycm9yOiBcIk1ldGhvZCBub3QgYWxsb3dlZFwiIH0pO1xyXG4gICAgICB9XHJcbiAgICB9KTtcclxuICB9XHJcblxyXG4gIGFwcC51c2UoXCIvYXBpXCIsIChyZXEsIHJlcykgPT4ge1xyXG4gICAgc2VuZEpzb24ocmVzLCA0MDQsIHsgb2s6IGZhbHNlLCBlcnJvcjogXCJBUEkgcm91dGUgbm90IGZvdW5kXCIgfSk7XHJcbiAgfSk7XHJcbn07XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXGNhcHRpdmF0ZVwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXGNhcHRpdmF0ZVxcXFxydW50aW1lLmpzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9zaW10ZS9Eb2N1bWVudHMvR2l0a3Jha2VuL0MvaGlsYWwtdXBkYXRlcy93b3JrZXIvY2FwdGl2YXRlL3J1bnRpbWUuanNcIjtpbXBvcnQgeyBmZXRjaFdpdGhUaW1lb3V0IH0gZnJvbSBcIi4uL2h0dHAuanNcIjtcclxuaW1wb3J0IHsgcmVhZEpzb24sIHJlc29sdmVGcm9tUm9vdCB9IGZyb20gXCIuL3NoYXJlZC5qc1wiO1xyXG5cclxuY29uc3QgZGVmYXVsdENvbmZpZ1BhdGggPSByZXNvbHZlRnJvbVJvb3QoXCJjb25maWdcIiwgXCJjYXB0aXZhdGUtcHVibGlzaGluZy5qc29uXCIpO1xyXG5jb25zdCBDQVBUSVZBVEVfQVBJX0JBU0VfVVJMID0gXCJodHRwczovL2FwaS5jYXB0aXZhdGUuZm1cIjtcclxuXHJcbmNvbnN0IGdldFNob3dJZE1hcCA9ICgpID0+IHtcclxuICBjb25zdCByYXdWYWx1ZSA9IHByb2Nlc3MuZW52LkNBUFRJVkFURV9TSE9XX0lEX01BUDtcclxuXHJcbiAgaWYgKCFyYXdWYWx1ZSkge1xyXG4gICAgcmV0dXJuIHt9O1xyXG4gIH1cclxuXHJcbiAgdHJ5IHtcclxuICAgIHJldHVybiBKU09OLnBhcnNlKHJhd1ZhbHVlKTtcclxuICB9IGNhdGNoIHtcclxuICAgIHJldHVybiB7fTtcclxuICB9XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgcmVhZENhcHRpdmF0ZVJ1bnRpbWUgPSBhc3luYyAoY29uZmlnUGF0aCA9IGRlZmF1bHRDb25maWdQYXRoKSA9PiB7XHJcbiAgY29uc3QgY29uZmlnID0gYXdhaXQgcmVhZEpzb24oY29uZmlnUGF0aCk7XHJcbiAgY29uc3QgdXNlcklkRW52ID0gY29uZmlnLmNyZWRlbnRpYWxzPy51c2VySWRFbnYgPz8gXCJDQVBUSVZBVEVfVVNFUl9JRFwiO1xyXG4gIGNvbnN0IGFwaUtleUVudiA9IGNvbmZpZy5jcmVkZW50aWFscz8uYXBpS2V5RW52ID8/IFwiQ0FQVElWQVRFX0FQSV9LRVlcIjtcclxuICBjb25zdCB1c2VySWQgPSBwcm9jZXNzLmVudlt1c2VySWRFbnZdID8/IFwiXCI7XHJcbiAgY29uc3QgYXBpS2V5ID0gcHJvY2Vzcy5lbnZbYXBpS2V5RW52XSA/PyBcIlwiO1xyXG4gIGNvbnN0IHNob3dJZE1hcCA9IGdldFNob3dJZE1hcCgpO1xyXG5cclxuICByZXR1cm4ge1xyXG4gICAgY29uZmlnLFxyXG4gICAgY3JlZGVudGlhbHM6IHtcclxuICAgICAgdXNlcklkLFxyXG4gICAgICBhcGlLZXksXHJcbiAgICAgIGNvbmZpZ3VyZWQ6IEJvb2xlYW4odXNlcklkICYmIGFwaUtleSksXHJcbiAgICAgIHVzZXJJZEVudixcclxuICAgICAgYXBpS2V5RW52LFxyXG4gICAgfSxcclxuICAgIHNob3dJZE1hcCxcclxuICAgIGxpdmVQdWJsaXNoUmVhZHk6IEJvb2xlYW4odXNlcklkICYmIGFwaUtleSksXHJcbiAgfTtcclxufTtcclxuXHJcbmV4cG9ydCBjb25zdCBnZXRDYXB0aXZhdGVSdW50aW1lU3RhdHVzID0gYXN5bmMgKGNvbmZpZ1BhdGggPSBkZWZhdWx0Q29uZmlnUGF0aCkgPT4ge1xyXG4gIGNvbnN0IHJ1bnRpbWUgPSBhd2FpdCByZWFkQ2FwdGl2YXRlUnVudGltZShjb25maWdQYXRoKTtcclxuXHJcbiAgcmV0dXJuIHtcclxuICAgIHByb3ZpZGVyOiBydW50aW1lLmNvbmZpZy5wcm92aWRlcixcclxuICAgIGNyZWRlbnRpYWxzQ29uZmlndXJlZDogcnVudGltZS5jcmVkZW50aWFscy5jb25maWd1cmVkLFxyXG4gICAgbGl2ZVB1Ymxpc2hSZWFkeTogcnVudGltZS5saXZlUHVibGlzaFJlYWR5LFxyXG4gICAgY3JlZGVudGlhbEVudktleXM6IHtcclxuICAgICAgdXNlcklkRW52OiBydW50aW1lLmNyZWRlbnRpYWxzLnVzZXJJZEVudixcclxuICAgICAgYXBpS2V5RW52OiBydW50aW1lLmNyZWRlbnRpYWxzLmFwaUtleUVudixcclxuICAgIH0sXHJcbiAgICBjb25maWd1cmVkU2hvd1JvdXRlczogT2JqZWN0LmtleXMocnVudGltZS5zaG93SWRNYXApLFxyXG4gICAgbW9kZTogcnVudGltZS5saXZlUHVibGlzaFJlYWR5ID8gXCJsaXZlLXJlYWR5XCIgOiBcImRyeS1ydW5cIixcclxuICB9O1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IHZhbGlkYXRlQ2FwdGl2YXRlUnVudGltZSA9IGFzeW5jIChjb25maWdQYXRoID0gZGVmYXVsdENvbmZpZ1BhdGgpID0+IHtcclxuICBjb25zdCBydW50aW1lID0gYXdhaXQgcmVhZENhcHRpdmF0ZVJ1bnRpbWUoY29uZmlnUGF0aCk7XHJcblxyXG4gIGlmICghcnVudGltZS5jcmVkZW50aWFscy5jb25maWd1cmVkKSB7XHJcbiAgICByZXR1cm4ge1xyXG4gICAgICAuLi5hd2FpdCBnZXRDYXB0aXZhdGVSdW50aW1lU3RhdHVzKGNvbmZpZ1BhdGgpLFxyXG4gICAgICBjcmVkZW50aWFsc1ZhbGlkYXRlZDogZmFsc2UsXHJcbiAgICAgIHNob3dDb3VudDogMCxcclxuICAgICAgdmFsaWRhdGlvbk1lc3NhZ2U6IFwiQ2FwdGl2YXRlIHNlcnZlciBlbnYgaXMgbWlzc2luZy5cIixcclxuICAgIH07XHJcbiAgfVxyXG5cclxuICBjb25zdCBhdXRoQm9keSA9IG5ldyBVUkxTZWFyY2hQYXJhbXMoe1xyXG4gICAgdXNlcm5hbWU6IHJ1bnRpbWUuY3JlZGVudGlhbHMudXNlcklkLFxyXG4gICAgdG9rZW46IHJ1bnRpbWUuY3JlZGVudGlhbHMuYXBpS2V5LFxyXG4gIH0pO1xyXG5cclxuICBjb25zdCBhdXRoUmVzcG9uc2UgPSBhd2FpdCBmZXRjaFdpdGhUaW1lb3V0KGAke0NBUFRJVkFURV9BUElfQkFTRV9VUkx9L2F1dGhlbnRpY2F0ZS90b2tlbmAsIHtcclxuICAgIG1ldGhvZDogXCJQT1NUXCIsXHJcbiAgICBoZWFkZXJzOiB7XHJcbiAgICAgIFwiY29udGVudC10eXBlXCI6IFwiYXBwbGljYXRpb24veC13d3ctZm9ybS11cmxlbmNvZGVkXCIsXHJcbiAgICB9LFxyXG4gICAgYm9keTogYXV0aEJvZHksXHJcbiAgfSk7XHJcblxyXG4gIGlmICghYXV0aFJlc3BvbnNlLm9rKSB7XHJcbiAgICByZXR1cm4ge1xyXG4gICAgICAuLi5hd2FpdCBnZXRDYXB0aXZhdGVSdW50aW1lU3RhdHVzKGNvbmZpZ1BhdGgpLFxyXG4gICAgICBjcmVkZW50aWFsc1ZhbGlkYXRlZDogZmFsc2UsXHJcbiAgICAgIHNob3dDb3VudDogMCxcclxuICAgICAgdmFsaWRhdGlvbk1lc3NhZ2U6IGBDYXB0aXZhdGUgYXV0aGVudGljYXRpb24gZmFpbGVkIHdpdGggc3RhdHVzICR7YXV0aFJlc3BvbnNlLnN0YXR1c30uYCxcclxuICAgIH07XHJcbiAgfVxyXG5cclxuICBjb25zdCBhdXRoRGF0YSA9IGF3YWl0IGF1dGhSZXNwb25zZS5qc29uKCk7XHJcbiAgY29uc3QgdG9rZW4gPSBhdXRoRGF0YT8udXNlcj8udG9rZW47XHJcblxyXG4gIGlmICh0eXBlb2YgdG9rZW4gIT09IFwic3RyaW5nXCIgfHwgdG9rZW4udHJpbSgpLmxlbmd0aCA9PT0gMCkge1xyXG4gICAgcmV0dXJuIHtcclxuICAgICAgLi4uYXdhaXQgZ2V0Q2FwdGl2YXRlUnVudGltZVN0YXR1cyhjb25maWdQYXRoKSxcclxuICAgICAgY3JlZGVudGlhbHNWYWxpZGF0ZWQ6IGZhbHNlLFxyXG4gICAgICBzaG93Q291bnQ6IDAsXHJcbiAgICAgIHZhbGlkYXRpb25NZXNzYWdlOiBcIkNhcHRpdmF0ZSBhdXRoZW50aWNhdGlvbiBzdWNjZWVkZWQgYnV0IG5vIGJlYXJlciB0b2tlbiB3YXMgcmV0dXJuZWQuXCIsXHJcbiAgICB9O1xyXG4gIH1cclxuXHJcbiAgY29uc3Qgc2hvd3NSZXNwb25zZSA9IGF3YWl0IGZldGNoV2l0aFRpbWVvdXQoYCR7Q0FQVElWQVRFX0FQSV9CQVNFX1VSTH0vdXNlcnMvJHtydW50aW1lLmNyZWRlbnRpYWxzLnVzZXJJZH0vc2hvd3NgLCB7XHJcbiAgICBoZWFkZXJzOiB7XHJcbiAgICAgIEF1dGhvcml6YXRpb246IGBCZWFyZXIgJHt0b2tlbn1gLFxyXG4gICAgfSxcclxuICB9KTtcclxuXHJcbiAgaWYgKCFzaG93c1Jlc3BvbnNlLm9rKSB7XHJcbiAgICByZXR1cm4ge1xyXG4gICAgICAuLi5hd2FpdCBnZXRDYXB0aXZhdGVSdW50aW1lU3RhdHVzKGNvbmZpZ1BhdGgpLFxyXG4gICAgICBjcmVkZW50aWFsc1ZhbGlkYXRlZDogdHJ1ZSxcclxuICAgICAgc2hvd0NvdW50OiAwLFxyXG4gICAgICB2YWxpZGF0aW9uTWVzc2FnZTogYENhcHRpdmF0ZSBzaG93IGxvb2t1cCBmYWlsZWQgd2l0aCBzdGF0dXMgJHtzaG93c1Jlc3BvbnNlLnN0YXR1c30uYCxcclxuICAgIH07XHJcbiAgfVxyXG5cclxuICBjb25zdCBzaG93c0RhdGEgPSBhd2FpdCBzaG93c1Jlc3BvbnNlLmpzb24oKTtcclxuICBjb25zdCBzaG93Q291bnQgPSBBcnJheS5pc0FycmF5KHNob3dzRGF0YT8uc2hvd3MpID8gc2hvd3NEYXRhLnNob3dzLmxlbmd0aCA6IDA7XHJcblxyXG4gIHJldHVybiB7XHJcbiAgICAuLi5hd2FpdCBnZXRDYXB0aXZhdGVSdW50aW1lU3RhdHVzKGNvbmZpZ1BhdGgpLFxyXG4gICAgY3JlZGVudGlhbHNWYWxpZGF0ZWQ6IHRydWUsXHJcbiAgICBzaG93Q291bnQsXHJcbiAgICB2YWxpZGF0aW9uTWVzc2FnZTogYENhcHRpdmF0ZSBhdXRoZW50aWNhdGlvbiBzdWNjZWVkZWQgYW5kICR7c2hvd0NvdW50fSBzaG93JHtzaG93Q291bnQgPT09IDEgPyBcIlwiIDogXCJzXCJ9IHdlcmUgZm91bmQuYCxcclxuICB9O1xyXG59O1xyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclxcXFxjYXB0aXZhdGVcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclxcXFxjYXB0aXZhdGVcXFxcc2hhcmVkLmpzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9zaW10ZS9Eb2N1bWVudHMvR2l0a3Jha2VuL0MvaGlsYWwtdXBkYXRlcy93b3JrZXIvY2FwdGl2YXRlL3NoYXJlZC5qc1wiO2ltcG9ydCBkb3RlbnYgZnJvbSBcImRvdGVudlwiO1xyXG5pbXBvcnQgeyBta2RpciwgcmVhZEZpbGUsIHdyaXRlRmlsZSB9IGZyb20gXCJub2RlOmZzL3Byb21pc2VzXCI7XHJcbmltcG9ydCBwYXRoIGZyb20gXCJub2RlOnBhdGhcIjtcclxuaW1wb3J0IHsgZmlsZVVSTFRvUGF0aCB9IGZyb20gXCJub2RlOnVybFwiO1xyXG5cclxuY29uc3QgX19maWxlbmFtZSA9IGZpbGVVUkxUb1BhdGgoaW1wb3J0Lm1ldGEudXJsKTtcclxuY29uc3QgX19kaXJuYW1lID0gcGF0aC5kaXJuYW1lKF9fZmlsZW5hbWUpO1xyXG5leHBvcnQgY29uc3QgcHJvamVjdFJvb3QgPSBwYXRoLnJlc29sdmUoX19kaXJuYW1lLCBcIi4uXCIsIFwiLi5cIik7XHJcblxyXG5leHBvcnQgY29uc3QgcmVzb2x2ZUZyb21Sb290ID0gKC4uLnNlZ21lbnRzKSA9PiBwYXRoLnJlc29sdmUocHJvamVjdFJvb3QsIC4uLnNlZ21lbnRzKTtcclxuXHJcbmRvdGVudi5jb25maWcoeyBwYXRoOiByZXNvbHZlRnJvbVJvb3QoXCIuZW52LmxvY2FsXCIpIH0pO1xyXG5kb3RlbnYuY29uZmlnKHsgcGF0aDogcmVzb2x2ZUZyb21Sb290KFwiLmVudlwiKSB9KTtcclxuXHJcbmV4cG9ydCBjb25zdCByZWFkSnNvbiA9IGFzeW5jIChmaWxlUGF0aCkgPT4gSlNPTi5wYXJzZShhd2FpdCByZWFkRmlsZShmaWxlUGF0aCwgXCJ1dGY4XCIpKTtcclxuXHJcbmV4cG9ydCBjb25zdCB3cml0ZUpzb24gPSBhc3luYyAoZmlsZVBhdGgsIHZhbHVlKSA9PiB7XHJcbiAgYXdhaXQgbWtkaXIocGF0aC5kaXJuYW1lKGZpbGVQYXRoKSwgeyByZWN1cnNpdmU6IHRydWUgfSk7XHJcbiAgYXdhaXQgd3JpdGVGaWxlKGZpbGVQYXRoLCBgJHtKU09OLnN0cmluZ2lmeSh2YWx1ZSwgbnVsbCwgMil9XFxuYCwgXCJ1dGY4XCIpO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IG5vcm1hbGl6ZVZhbHVlID0gKHZhbHVlKSA9PlxyXG4gIFN0cmluZyh2YWx1ZSA/PyBcIlwiKVxyXG4gICAgLnRyaW0oKVxyXG4gICAgLnRvTG93ZXJDYXNlKClcclxuICAgIC5yZXBsYWNlKC9cXHMrL2csIFwiIFwiKTtcclxuXHJcbmV4cG9ydCBjb25zdCBnZXRUaW1lc3RhbXAgPSAoKSA9PiBuZXcgRGF0ZSgpLnRvSVNPU3RyaW5nKCk7XHJcblxyXG5leHBvcnQgY29uc3QgZ2V0T3V0cHV0UmVzdWx0UGF0aCA9IChqb2JJZCkgPT4gcmVzb2x2ZUZyb21Sb290KFwiZGF0YVwiLCBcInB1Ymxpc2gtcmVzdWx0c1wiLCBgJHtqb2JJZH0ucmVzdWx0Lmpzb25gKTtcclxuXHJcbmV4cG9ydCBjb25zdCBjcmVhdGVQcm92aWRlckVwaXNvZGVJZCA9IChqb2JJZCkgPT4gYGNhcHRpdmF0ZV8ke2pvYklkfV8ke0RhdGUubm93KCl9YDtcclxuIiwgImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclxcXFxsb2NhbC1wdWJsaXNoLXNlcnZpY2UuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9sb2NhbC1wdWJsaXNoLXNlcnZpY2UuanNcIjtpbXBvcnQgcGF0aCBmcm9tIFwibm9kZTpwYXRoXCI7XHJcbmltcG9ydCBmcyBmcm9tIFwibm9kZTpmcy9wcm9taXNlc1wiO1xyXG5pbXBvcnQgeyBydW5QdWJsaXNoSm9iIH0gZnJvbSBcIi4vY2FwdGl2YXRlL3J1bi5qc1wiO1xyXG5pbXBvcnQgeyB2YWxpZGF0ZUNhcHRpdmF0ZVJ1bnRpbWUgfSBmcm9tIFwiLi9jYXB0aXZhdGUvcnVudGltZS5qc1wiO1xyXG5pbXBvcnQgeyBnZXRUaW1lc3RhbXAsIHJlc29sdmVGcm9tUm9vdCwgd3JpdGVKc29uLCByZWFkSnNvbiB9IGZyb20gXCIuL2NhcHRpdmF0ZS9zaGFyZWQuanNcIjtcclxuaW1wb3J0IHsgdXBsb2FkVG9Ecm9wYm94IH0gZnJvbSBcIi4vZHJvcGJveC11cGxvYWQtc2VydmljZS5qc1wiO1xyXG5pbXBvcnQgeyBwcmVwYXJlQXVkaW9Gb3JPdXRwdXQgfSBmcm9tIFwiLi9wcmVwYXJlLWF1ZGlvLWZvci1vdXRwdXQuanNcIjtcclxuaW1wb3J0IHsgZ2V0RHJvcGJveFJ1bnRpbWVDb25maWcsIHJlc29sdmVEcm9wYm94QWNjZXNzVG9rZW4gfSBmcm9tIFwiLi9kcm9wYm94LXJ1bnRpbWUuanNcIjtcclxuaW1wb3J0IHsgbG9hZEFydHdvcmtCdWZmZXIgfSBmcm9tIFwiLi9sb2FkLWFydHdvcmstYnVmZmVyLmpzXCI7XHJcbmltcG9ydCB7IGZldGNoUmVtb3RlQXVkaW9CdWZmZXIgfSBmcm9tIFwiLi9mZXRjaC1yZW1vdGUtYXVkaW8uanNcIjtcclxuaW1wb3J0IHsgcmVhZFByZXBhcmVkQXVkaW8sIGdldFByZXBhcmVkQXVkaW9QYXRoIH0gZnJvbSBcIi4vcHJlcGFyZWQtYXVkaW8tc3RvcmUuanNcIjtcclxuaW1wb3J0IHsgQVVESU9fT1VUUFVUX0JJVFJBVEVfS0JQUyB9IGZyb20gXCIuL2F1ZGlvLW91dHB1dC1jb25maWcuanNcIjtcclxuXHJcbmNvbnN0IHNhbml0aXplU2x1ZyA9ICh2YWx1ZSkgPT5cclxuICBTdHJpbmcodmFsdWUgPz8gXCJhdWRpb1wiKVxyXG4gICAgLnRvTG93ZXJDYXNlKClcclxuICAgIC5yZXBsYWNlKC9bXmEtejAtOV0rL2csIFwiLVwiKVxyXG4gICAgLnJlcGxhY2UoL14tK3wtKyQvZywgXCJcIikgfHwgXCJhdWRpb1wiO1xyXG5cclxuY29uc3QgY3JlYXRlSm9iSWQgPSAoKSA9PiBgcHViXyR7RGF0ZS5ub3coKX1gO1xyXG5cclxuY29uc3QgY3JlYXRlUG9kY2FzdEpvYlBheWxvYWQgPSAoeyBqb2JJZCwgcmV2aWV3SXRlbUlkLCBtZXRhZGF0YSwgYXVkaW9VcmwsIHByZXBhcmVkQXVkaW9QYXRoIH0pID0+ICh7XHJcbiAgam9iSWQsXHJcbiAgc3RhdHVzOiBcInF1ZXVlZFwiLFxyXG4gIGNyZWF0ZWRBdDogZ2V0VGltZXN0YW1wKCksXHJcbiAgYXBwcm92ZWRBdDogZ2V0VGltZXN0YW1wKCksXHJcbiAgc291cmNlSXRlbToge1xyXG4gICAgaWQ6IHJldmlld0l0ZW1JZCxcclxuICAgIHNvdXJjZTogXCJBcHByb3ZlXCIsXHJcbiAgICBhdWRpb1VybDogYXVkaW9VcmwgPz8gXCJcIixcclxuICAgIHByZXBhcmVkQXVkaW9QYXRoOiBwcmVwYXJlZEF1ZGlvUGF0aCA/PyBcIlwiLFxyXG4gICAgZHVyYXRpb246IFwiMDA6MDA6MDBcIixcclxuICAgIHNpemU6IFwiVW5rbm93blwiLFxyXG4gIH0sXHJcbiAgbWV0YWRhdGE6IHtcclxuICAgIHRpdGxlOiBtZXRhZGF0YS50aXRsZSxcclxuICAgIGFydGlzdDogbWV0YWRhdGEuc3BlYWtlcixcclxuICAgIGFsYnVtOiBtZXRhZGF0YS5hbGJ1bSxcclxuICAgIGNhdGVnb3J5OiBtZXRhZGF0YS5jYXRlZ29yeSxcclxuICAgIHllYXI6IG1ldGFkYXRhLnllYXIsXHJcbiAgICBnZW5yZTogbWV0YWRhdGEuZ2VucmUsXHJcbiAgICBub3RlczogbWV0YWRhdGEubm90ZXMsXHJcbiAgICB0aHVtYm5haWw6IG1ldGFkYXRhLnRodW1ibmFpbCxcclxuICB9LFxyXG4gIHB1Ymxpc2hpbmc6IHtcclxuICAgIHByb3ZpZGVyOiBcImNhcHRpdmF0ZVwiLFxyXG4gICAgcHVibGlzaE1vZGU6IFwiaW1tZWRpYXRlXCIsXHJcbiAgICBlcGlzb2RlU3RhdHVzOiBcImRyYWZ0XCIsXHJcbiAgICBzaG91bGRUYWdBdWRpb0JlZm9yZVVwbG9hZDogdHJ1ZSxcclxuICAgIHNob3VsZEVtYmVkQXJ0d29yazogdHJ1ZSxcclxuICB9LFxyXG59KTtcclxuXHJcbmNvbnN0IGNyZWF0ZUNsb3VkSm9iUGF5bG9hZCA9ICh7IGpvYklkLCByZXZpZXdJdGVtSWQsIG1ldGFkYXRhLCBhdWRpb1VybCwgY2xvdWREcml2ZUNvbmZpZyB9KSA9PiAoe1xyXG4gIGpvYklkLFxyXG4gIGRlc3RpbmF0aW9uOiBcImNsb3VkRHJpdmVcIixcclxuICBzdGF0dXM6IFwicXVldWVkXCIsXHJcbiAgY3JlYXRlZEF0OiBnZXRUaW1lc3RhbXAoKSxcclxuICBhcHByb3ZlZEF0OiBnZXRUaW1lc3RhbXAoKSxcclxuICBzb3VyY2VJdGVtOiB7XHJcbiAgICBpZDogcmV2aWV3SXRlbUlkLFxyXG4gICAgc291cmNlOiBcIkFwcHJvdmVcIixcclxuICAgIGF1ZGlvVXJsOiBhdWRpb1VybCA/PyBcIlwiLFxyXG4gIH0sXHJcbiAgbWV0YWRhdGEsXHJcbiAgYXJjaGl2ZToge1xyXG4gICAgcHJvdmlkZXI6IGNsb3VkRHJpdmVDb25maWcucHJvdmlkZXIsXHJcbiAgICBzaGFyZVVybDogY2xvdWREcml2ZUNvbmZpZy5zaGFyZVVybCxcclxuICAgIGFyY2hpdmVGb2xkZXI6IGNsb3VkRHJpdmVDb25maWcuYXJjaGl2ZUZvbGRlcixcclxuICB9LFxyXG59KTtcclxuXHJcbmNvbnN0IGNyZWF0ZUNsb3VkUmVzdWx0UGF5bG9hZCA9ICh7IGpvYiwgcmVzdWx0UGF0aCwgdXBsb2FkUmVzdWx0IH0pID0+ICh7XHJcbiAgam9iSWQ6IGpvYi5qb2JJZCxcclxuICBzdGF0dXM6IHVwbG9hZFJlc3VsdCA/IFwicHVibGlzaGVkXCIgOiBcImZhaWxlZFwiLFxyXG4gIHB1Ymxpc2hlZEF0OiBnZXRUaW1lc3RhbXAoKSxcclxuICBwcm92aWRlcjogam9iLmFyY2hpdmUucHJvdmlkZXIsXHJcbiAgZGVzdGluYXRpb246IFwiY2xvdWREcml2ZVwiLFxyXG4gIGFyY2hpdmU6IHtcclxuICAgIHRhcmdldFVybDogdXBsb2FkUmVzdWx0Py5mb2xkZXJTaGFyZUxpbmsgfHwgam9iLmFyY2hpdmUuc2hhcmVVcmwsXHJcbiAgICB0YXJnZXRMYWJlbDogam9iLmFyY2hpdmUuYXJjaGl2ZUZvbGRlcixcclxuICAgIGZpbGVOYW1lOiB1cGxvYWRSZXN1bHQ/LmZpbGVOYW1lLFxyXG4gICAgZmlsZVNpemU6IHVwbG9hZFJlc3VsdD8uZmlsZVNpemUsXHJcbiAgICBmaWxlU2hhcmVMaW5rOiB1cGxvYWRSZXN1bHQ/LmZpbGVTaGFyZUxpbmssXHJcbiAgICB1cGxvYWRlZEF0OiB1cGxvYWRSZXN1bHQ/LnVwbG9hZGVkQXQsXHJcbiAgICBsb2NhdGlvblZlcmlmaWVkOiB1cGxvYWRSZXN1bHQ/LmxvY2F0aW9uVmVyaWZpZWQsXHJcbiAgICBiaXRyYXRlOiB1cGxvYWRSZXN1bHQ/LmJpdHJhdGUsXHJcbiAgICB1cGxvYWRFcnJvcjogdXBsb2FkUmVzdWx0ID8gdW5kZWZpbmVkIDogXCJEcm9wYm94IHVwbG9hZCBkaWQgbm90IGNvbXBsZXRlLlwiLFxyXG4gIH0sXHJcbiAgZXBpc29kZToge1xyXG4gICAgdGl0bGU6IGpvYi5tZXRhZGF0YS50aXRsZSxcclxuICAgIGF1ZGlvVXJsOiBqb2Iuc291cmNlSXRlbS5hdWRpb1VybCxcclxuICAgIGFydHdvcmtVcmw6IGpvYi5tZXRhZGF0YS50aHVtYm5haWwsXHJcbiAgfSxcclxuICB0YWdnaW5nOiB7XHJcbiAgICB0aXRsZTogam9iLm1ldGFkYXRhLnRpdGxlLFxyXG4gICAgYXJ0aXN0OiBqb2IubWV0YWRhdGEuc3BlYWtlcixcclxuICAgIGFsYnVtOiBqb2IubWV0YWRhdGEuYWxidW0sXHJcbiAgICBjYXRlZ29yeTogam9iLm1ldGFkYXRhLmNhdGVnb3J5LFxyXG4gICAgeWVhcjogam9iLm1ldGFkYXRhLnllYXIsXHJcbiAgICBnZW5yZTogam9iLm1ldGFkYXRhLmdlbnJlLFxyXG4gICAgdGh1bWJuYWlsOiBqb2IubWV0YWRhdGEudGh1bWJuYWlsLFxyXG4gICAgYml0cmF0ZTogdXBsb2FkUmVzdWx0Py5iaXRyYXRlLFxyXG4gIH0sXHJcbiAgcmVzdWx0UGF0aDogcGF0aC5yZWxhdGl2ZShyZXNvbHZlRnJvbVJvb3QoKSwgcmVzdWx0UGF0aCkucmVwbGFjZUFsbChcIlxcXFxcIiwgXCIvXCIpLFxyXG59KTtcclxuXHJcbmNvbnN0IHRvUHVibGlzaGVkUmVjb3JkID0gKHtcclxuICByZXN1bHQsXHJcbiAgbWV0YWRhdGEsXHJcbiAgYXVkaW9VcmwsXHJcbiAgZGVzdGluYXRpb24sXHJcbiAgdGFyZ2V0TGFiZWwsXHJcbiAgdGFyZ2V0VXJsLFxyXG4gIHByb3ZpZGVyLFxyXG4gIHJldmlld0l0ZW1JZCxcclxuICBqb2JGaWxlUGF0aCxcclxuICByZXN1bHRGaWxlUGF0aCxcclxuICByb3V0ZUlkLFxyXG59KSA9PiAoe1xyXG4gIGlkOiBgJHtkZXN0aW5hdGlvbn0tJHtyZXN1bHQuam9iSWR9YCxcclxuICByZXZpZXdJdGVtSWQsXHJcbiAgZGVzdGluYXRpb24sXHJcbiAgc3RhdHVzOiByZXN1bHQuc3RhdHVzID8/IFwicHVibGlzaGVkXCIsXHJcbiAgdGl0bGU6IG1ldGFkYXRhLnRpdGxlLFxyXG4gIHNwZWFrZXI6IG1ldGFkYXRhLnNwZWFrZXIsXHJcbiAgYWxidW06IG1ldGFkYXRhLmFsYnVtLFxyXG4gIGNhdGVnb3J5OiBtZXRhZGF0YS5jYXRlZ29yeSxcclxuICB5ZWFyOiBtZXRhZGF0YS55ZWFyLFxyXG4gIGdlbnJlOiBtZXRhZGF0YS5nZW5yZSxcclxuICBhdWRpb1VybCxcclxuICB0aHVtYm5haWw6IG1ldGFkYXRhLnRodW1ibmFpbCxcclxuICBwcm92aWRlcixcclxuICB0YXJnZXRMYWJlbCxcclxuICB0YXJnZXRVcmwsXHJcbiAgcm91dGVJZCxcclxuICBqb2JGaWxlUGF0aCxcclxuICByZXN1bHRGaWxlUGF0aCxcclxuICBjcmVhdGVkQXQ6IHJlc3VsdC5wdWJsaXNoZWRBdCxcclxuICBwdWJsaXNoZWRBdDogcmVzdWx0LnB1Ymxpc2hlZEF0LFxyXG59KTtcclxuXHJcbmNvbnN0IHJlc29sdmVUYWdnZWRBdWRpbyA9IGFzeW5jICh7IGF1ZGlvVXJsLCBtZXRhZGF0YSwgcHJlcGFyZWRBdWRpb0tleSB9KSA9PiB7XHJcbiAgaWYgKHByZXBhcmVkQXVkaW9LZXkpIHtcclxuICAgIGNvbnN0IGF1ZGlvQnVmZmVyID0gYXdhaXQgcmVhZFByZXBhcmVkQXVkaW8ocHJlcGFyZWRBdWRpb0tleSk7XHJcbiAgICByZXR1cm4ge1xyXG4gICAgICBhdWRpb0J1ZmZlcixcclxuICAgICAgYml0cmF0ZTogQVVESU9fT1VUUFVUX0JJVFJBVEVfS0JQUyxcclxuICAgICAgcHJlcGFyZWRBdWRpb1BhdGg6IGdldFByZXBhcmVkQXVkaW9QYXRoKHByZXBhcmVkQXVkaW9LZXkpLFxyXG4gICAgfTtcclxuICB9XHJcblxyXG4gIGNvbnN0IGF1ZGlvQnVmZmVyID0gYXdhaXQgZmV0Y2hSZW1vdGVBdWRpb0J1ZmZlcihhdWRpb1VybCk7XHJcbiAgY29uc3QgYXJ0d29ya0J1ZmZlciA9IGF3YWl0IGxvYWRBcnR3b3JrQnVmZmVyKG1ldGFkYXRhLnRodW1ibmFpbCwge1xyXG4gICAgY2F0ZWdvcnk6IG1ldGFkYXRhLmNhdGVnb3J5LFxyXG4gICAgYWxidW06IG1ldGFkYXRhLmFsYnVtLFxyXG4gIH0pO1xyXG5cclxuICBjb25zdCBlbWJlZGRlZFJlc3VsdCA9IGF3YWl0IHByZXBhcmVBdWRpb0Zvck91dHB1dChcclxuICAgIGF1ZGlvQnVmZmVyLFxyXG4gICAge1xyXG4gICAgICB0aXRsZTogbWV0YWRhdGEudGl0bGUsXHJcbiAgICAgIGFydGlzdDogbWV0YWRhdGEuc3BlYWtlcixcclxuICAgICAgYWxidW06IG1ldGFkYXRhLmFsYnVtLFxyXG4gICAgICB5ZWFyOiBtZXRhZGF0YS55ZWFyLFxyXG4gICAgICBnZW5yZTogbWV0YWRhdGEuZ2VucmUsXHJcbiAgICAgIGNhdGVnb3J5OiBtZXRhZGF0YS5jYXRlZ29yeSxcclxuICAgIH0sXHJcbiAgICBhcnR3b3JrQnVmZmVyLFxyXG4gICk7XHJcblxyXG4gIHJldHVybiB7XHJcbiAgICBhdWRpb0J1ZmZlcjogZW1iZWRkZWRSZXN1bHQuYXVkaW9CdWZmZXIsXHJcbiAgICBiaXRyYXRlOiBlbWJlZGRlZFJlc3VsdC5iaXRyYXRlLFxyXG4gICAgcHJlcGFyZWRBdWRpb1BhdGg6IG51bGwsXHJcbiAgfTtcclxufTtcclxuXHJcbmNvbnN0IGV4ZWN1dGVTaW5nbGVQdWJsaXNoID0gYXN5bmMgKHtcclxuICByZXZpZXdJdGVtSWQsXHJcbiAgbWV0YWRhdGEsXHJcbiAgYXVkaW9VcmwsXHJcbiAgcHJlcGFyZWRBdWRpb0tleSxcclxuICBkZXN0aW5hdGlvbnMsXHJcbiAgY2xvdWREcml2ZUNvbmZpZyxcclxuICBwb2RjYXN0RmVlZENvbmZpZyxcclxuICBjb25maWdQYXRoLFxyXG59KSA9PiB7XHJcbiAgY29uc3QgcmVjb3JkcyA9IFtdO1xyXG4gIGxldCBzaGFyZWRQcmVwYXJlZEF1ZGlvUGF0aCA9IHByZXBhcmVkQXVkaW9LZXkgPyBnZXRQcmVwYXJlZEF1ZGlvUGF0aChwcmVwYXJlZEF1ZGlvS2V5KSA6IG51bGw7XHJcblxyXG4gIGlmIChkZXN0aW5hdGlvbnMuY2xvdWREcml2ZUVuYWJsZWQpIHtcclxuICAgIGNvbnN0IGNsb3VkSm9iSWQgPSBgJHtjcmVhdGVKb2JJZCgpfV9jbG91ZGA7XHJcbiAgICBjb25zdCBjbG91ZEpvYiA9IGNyZWF0ZUNsb3VkSm9iUGF5bG9hZCh7XHJcbiAgICAgIGpvYklkOiBjbG91ZEpvYklkLFxyXG4gICAgICByZXZpZXdJdGVtSWQsXHJcbiAgICAgIG1ldGFkYXRhLFxyXG4gICAgICBhdWRpb1VybCxcclxuICAgICAgY2xvdWREcml2ZUNvbmZpZyxcclxuICAgIH0pO1xyXG4gICAgY29uc3QgY2xvdWRKb2JQYXRoID0gcmVzb2x2ZUZyb21Sb290KFwiZGF0YVwiLCBcInB1Ymxpc2gtam9ic1wiLCBgJHtjbG91ZEpvYklkfS5qc29uYCk7XHJcbiAgICBjb25zdCBjbG91ZFJlc3VsdFBhdGggPSByZXNvbHZlRnJvbVJvb3QoXCJkYXRhXCIsIFwicHVibGlzaC1yZXN1bHRzXCIsIGAke2Nsb3VkSm9iSWR9LnJlc3VsdC5qc29uYCk7XHJcbiAgICBhd2FpdCB3cml0ZUpzb24oY2xvdWRKb2JQYXRoLCBjbG91ZEpvYik7XHJcblxyXG4gICAgbGV0IHVwbG9hZFJlc3VsdCA9IG51bGw7XHJcbiAgICBsZXQgdXBsb2FkRXJyb3JNZXNzYWdlID0gbnVsbDtcclxuXHJcbiAgICAvLyBDaGVjayBpZiBEcm9wYm94IGNyZWRlbnRpYWxzIGFyZSBhdmFpbGFibGUgKGVpdGhlciBmcm9tIC5lbnYgb3IgYnJvd3NlciBjb25maWcpXHJcbiAgICBjb25zdCBkcm9wYm94RW52Q29uZmlnID0gZ2V0RHJvcGJveFJ1bnRpbWVDb25maWcoKTtcclxuICAgIGNvbnN0IGhhc0NyZWRlbnRpYWxzID0gZHJvcGJveEVudkNvbmZpZy5jb25maWd1cmVkIHx8IGNsb3VkRHJpdmVDb25maWcuYWNjZXNzVG9rZW47XHJcblxyXG4gICAgLy8gUGVyZm9ybSBhY3R1YWwgRHJvcGJveCB1cGxvYWQgaWYgY3JlZGVudGlhbHMgYXJlIHByb3ZpZGVkXHJcbiAgICBpZiAoaGFzQ3JlZGVudGlhbHMpIHtcclxuICAgICAgdHJ5IHtcclxuICAgICAgICBjb25zb2xlLmxvZyhgW0Nsb3VkIERyaXZlXSBTdGFydGluZyBEcm9wYm94IHVwbG9hZCBmb3I6ICR7bWV0YWRhdGEudGl0bGV9YCk7XHJcbiAgICAgICAgXHJcbiAgICAgICAgLy8gVXNlIC5lbnYgY3JlZGVudGlhbHMgaWYgYXZhaWxhYmxlLCBvdGhlcndpc2UgdXNlIHBhc3NlZCBjcmVkZW50aWFsc1xyXG4gICAgICAgIGNvbnN0IGFjY2Vzc1Rva2VuID0gZHJvcGJveEVudkNvbmZpZy5jb25maWd1cmVkXHJcbiAgICAgICAgICA/IGF3YWl0IHJlc29sdmVEcm9wYm94QWNjZXNzVG9rZW4oKVxyXG4gICAgICAgICAgOiBhd2FpdCByZXNvbHZlRHJvcGJveEFjY2Vzc1Rva2VuKGNsb3VkRHJpdmVDb25maWcuYWNjZXNzVG9rZW4pO1xyXG4gICAgICAgIGNvbnN0IHRhcmdldEZvbGRlciA9IGNsb3VkRHJpdmVDb25maWc/LmFyY2hpdmVGb2xkZXIgfHwgZHJvcGJveEVudkNvbmZpZy51cGxvYWRGb2xkZXI7XHJcbiAgICAgICAgXHJcbiAgICAgICAgY29uc29sZS5sb2coYFtDbG91ZCBEcml2ZV0gVXNpbmcgY3JlZGVudGlhbHMgZnJvbTogJHtkcm9wYm94RW52Q29uZmlnLmNvbmZpZ3VyZWQgPyAnLmVudiBmaWxlJyA6ICdicm93c2VyIGNvbmZpZyd9YCk7XHJcbiAgICAgICAgaWYgKGRyb3Bib3hFbnZDb25maWcudXNlc1JlZnJlc2hUb2tlbikge1xyXG4gICAgICAgICAgY29uc29sZS5sb2coXCJbQ2xvdWQgRHJpdmVdIERyb3Bib3ggYWNjZXNzIHRva2VuIHJlZnJlc2hlZCBmcm9tIHJlZnJlc2ggdG9rZW4uXCIpO1xyXG4gICAgICAgIH1cclxuICAgICAgICBcclxuICAgICAgICBjb25zdCB0YWdnZWRBdWRpbyA9IGF3YWl0IHJlc29sdmVUYWdnZWRBdWRpbyh7IGF1ZGlvVXJsLCBtZXRhZGF0YSwgcHJlcGFyZWRBdWRpb0tleSB9KTtcclxuICAgICAgICBjb25zdCB0YWdnZWRBdWRpb0J1ZmZlciA9IHRhZ2dlZEF1ZGlvLmF1ZGlvQnVmZmVyO1xyXG4gICAgICAgIGNvbnN0IGRldGVjdGVkQml0cmF0ZSA9IHRhZ2dlZEF1ZGlvLmJpdHJhdGU7XHJcbiAgICAgICAgaWYgKHRhZ2dlZEF1ZGlvLnByZXBhcmVkQXVkaW9QYXRoKSB7XHJcbiAgICAgICAgICBzaGFyZWRQcmVwYXJlZEF1ZGlvUGF0aCA9IHRhZ2dlZEF1ZGlvLnByZXBhcmVkQXVkaW9QYXRoO1xyXG4gICAgICAgIH1cclxuICAgICAgICBcclxuICAgICAgICBjb25zb2xlLmxvZyhgW0Nsb3VkIERyaXZlXSBEZXRlY3RlZCBiaXRyYXRlOiAke2RldGVjdGVkQml0cmF0ZSB8fCAndW5rbm93bid9IGticHNgKTtcclxuXHJcbiAgICAgICAgLy8gU2F2ZSB0YWdnZWQgYXVkaW8gdG8gdGVtcCBmaWxlXHJcbiAgICAgICAgY29uc3QgdGVtcERpciA9IHJlc29sdmVGcm9tUm9vdChcImRhdGFcIiwgXCJ0ZW1wXCIpO1xyXG4gICAgICAgIGF3YWl0IGZzLm1rZGlyKHRlbXBEaXIsIHsgcmVjdXJzaXZlOiB0cnVlIH0pO1xyXG4gICAgICAgIGNvbnN0IHNhbml0aXplZFRpdGxlID0gc2FuaXRpemVTbHVnKG1ldGFkYXRhLnRpdGxlKTtcclxuICAgICAgICBjb25zdCB0ZW1wRmlsZVBhdGggPSBwYXRoLmpvaW4odGVtcERpciwgYCR7c2FuaXRpemVkVGl0bGV9Lm1wM2ApO1xyXG4gICAgICAgIGF3YWl0IGZzLndyaXRlRmlsZSh0ZW1wRmlsZVBhdGgsIHRhZ2dlZEF1ZGlvQnVmZmVyKTtcclxuXHJcbiAgICAgICAgLy8gVXBsb2FkIHRvIERyb3Bib3hcclxuICAgICAgICB1cGxvYWRSZXN1bHQgPSBhd2FpdCB1cGxvYWRUb0Ryb3Bib3goe1xyXG4gICAgICAgICAgYXVkaW9GaWxlUGF0aDogdGVtcEZpbGVQYXRoLFxyXG4gICAgICAgICAgYWNjZXNzVG9rZW46IGFjY2Vzc1Rva2VuLFxyXG4gICAgICAgICAgdGFyZ2V0Rm9sZGVyOiB0YXJnZXRGb2xkZXIsXHJcbiAgICAgICAgICBmaWxlTmFtZTogYCR7c2FuaXRpemVkVGl0bGV9Lm1wM2AsXHJcbiAgICAgICAgfSk7XHJcbiAgICAgICAgXHJcbiAgICAgICAgLy8gQWRkIGJpdHJhdGUgaW5mbyB0byB1cGxvYWQgcmVzdWx0XHJcbiAgICAgICAgaWYgKGRldGVjdGVkQml0cmF0ZSkge1xyXG4gICAgICAgICAgdXBsb2FkUmVzdWx0LmJpdHJhdGUgPSBkZXRlY3RlZEJpdHJhdGU7XHJcbiAgICAgICAgfVxyXG5cclxuICAgICAgICAvLyBDbGVhbiB1cCB0ZW1wIGZpbGVcclxuICAgICAgICBhd2FpdCBmcy51bmxpbmsodGVtcEZpbGVQYXRoKTtcclxuXHJcbiAgICAgICAgY29uc29sZS5sb2coYFtDbG91ZCBEcml2ZV0gVXBsb2FkIHN1Y2Nlc3NmdWw6ICR7dXBsb2FkUmVzdWx0LmZpbGVTaGFyZUxpbmt9YCk7XHJcbiAgICAgIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICAgICAgY29uc29sZS5lcnJvcihgW0Nsb3VkIERyaXZlXSBVcGxvYWQgZmFpbGVkOiAke2Vycm9yLm1lc3NhZ2V9YCk7XHJcbiAgICAgICAgdXBsb2FkRXJyb3JNZXNzYWdlID0gZXJyb3IubWVzc2FnZTtcclxuICAgICAgfVxyXG4gICAgfVxyXG5cclxuICAgIGNvbnN0IGNsb3VkUmVzdWx0ID0gY3JlYXRlQ2xvdWRSZXN1bHRQYXlsb2FkKHsgXHJcbiAgICAgIGpvYjogY2xvdWRKb2IsIFxyXG4gICAgICByZXN1bHRQYXRoOiBjbG91ZFJlc3VsdFBhdGgsXHJcbiAgICAgIHVwbG9hZFJlc3VsdCxcclxuICAgIH0pO1xyXG4gICAgaWYgKCF1cGxvYWRSZXN1bHQgJiYgdXBsb2FkRXJyb3JNZXNzYWdlKSB7XHJcbiAgICAgIGNsb3VkUmVzdWx0LmFyY2hpdmUudXBsb2FkRXJyb3IgPSB1cGxvYWRFcnJvck1lc3NhZ2U7XHJcbiAgICB9XHJcbiAgICBhd2FpdCB3cml0ZUpzb24oY2xvdWRSZXN1bHRQYXRoLCBjbG91ZFJlc3VsdCk7XHJcblxyXG4gICAgcmVjb3Jkcy5wdXNoKFxyXG4gICAgICB0b1B1Ymxpc2hlZFJlY29yZCh7XHJcbiAgICAgICAgcmVzdWx0OiBjbG91ZFJlc3VsdCxcclxuICAgICAgICBtZXRhZGF0YSxcclxuICAgICAgICBhdWRpb1VybCxcclxuICAgICAgICBkZXN0aW5hdGlvbjogXCJjbG91ZERyaXZlXCIsXHJcbiAgICAgICAgcHJvdmlkZXI6IGNsb3VkRHJpdmVDb25maWcucHJvdmlkZXIgfHwgXCJDbG91ZCBEcml2ZVwiLFxyXG4gICAgICAgIHRhcmdldExhYmVsOiBjbG91ZERyaXZlQ29uZmlnLmFyY2hpdmVGb2xkZXIgfHwgXCJBcmNoaXZlIEZvbGRlclwiLFxyXG4gICAgICAgIHRhcmdldFVybDogdXBsb2FkUmVzdWx0Py5maWxlU2hhcmVMaW5rIHx8IHVwbG9hZFJlc3VsdD8uZm9sZGVyU2hhcmVMaW5rIHx8IGNsb3VkRHJpdmVDb25maWcuc2hhcmVVcmwgfHwgXCJcIixcclxuICAgICAgICByZXZpZXdJdGVtSWQsXHJcbiAgICAgICAgam9iRmlsZVBhdGg6IHBhdGgucmVsYXRpdmUocmVzb2x2ZUZyb21Sb290KCksIGNsb3VkSm9iUGF0aCkucmVwbGFjZUFsbChcIlxcXFxcIiwgXCIvXCIpLFxyXG4gICAgICAgIHJlc3VsdEZpbGVQYXRoOiBwYXRoLnJlbGF0aXZlKHJlc29sdmVGcm9tUm9vdCgpLCBjbG91ZFJlc3VsdFBhdGgpLnJlcGxhY2VBbGwoXCJcXFxcXCIsIFwiL1wiKSxcclxuICAgICAgfSksXHJcbiAgICApO1xyXG4gIH1cclxuXHJcbiAgaWYgKGRlc3RpbmF0aW9ucy5wb2RjYXN0RW5hYmxlZCkge1xyXG4gICAgY29uc3QgY2FwdGl2YXRlUnVudGltZVN0YXR1cyA9IGF3YWl0IHZhbGlkYXRlQ2FwdGl2YXRlUnVudGltZShjb25maWdQYXRoKTtcclxuICAgIGNvbnN0IHBvZGNhc3RKb2JJZCA9IGAke2NyZWF0ZUpvYklkKCl9XyR7c2FuaXRpemVTbHVnKG1ldGFkYXRhLnRpdGxlKX1gO1xyXG4gICAgY29uc3QgcG9kY2FzdEpvYiA9IGNyZWF0ZVBvZGNhc3RKb2JQYXlsb2FkKHtcclxuICAgICAgam9iSWQ6IHBvZGNhc3RKb2JJZCxcclxuICAgICAgcmV2aWV3SXRlbUlkLFxyXG4gICAgICBtZXRhZGF0YSxcclxuICAgICAgYXVkaW9VcmwsXHJcbiAgICAgIHByZXBhcmVkQXVkaW9QYXRoOiBzaGFyZWRQcmVwYXJlZEF1ZGlvUGF0aCxcclxuICAgIH0pO1xyXG4gICAgY29uc3QgcG9kY2FzdEpvYlBhdGggPSByZXNvbHZlRnJvbVJvb3QoXCJkYXRhXCIsIFwicHVibGlzaC1qb2JzXCIsIGAke3BvZGNhc3RKb2JJZH0uanNvbmApO1xyXG4gICAgYXdhaXQgd3JpdGVKc29uKHBvZGNhc3RKb2JQYXRoLCBwb2RjYXN0Sm9iKTtcclxuICAgIGNvbnN0IHB1Ymxpc2hTdW1tYXJ5ID0gYXdhaXQgcnVuUHVibGlzaEpvYih7XHJcbiAgICAgIGpvYlBhdGg6IHBvZGNhc3RKb2JQYXRoLFxyXG4gICAgICBjb25maWdQYXRoLFxyXG4gICAgICBsaXZlOiBCb29sZWFuKGNhcHRpdmF0ZVJ1bnRpbWVTdGF0dXMuY3JlZGVudGlhbHNWYWxpZGF0ZWQpLFxyXG4gICAgfSk7XHJcblxyXG4gICAgcmVjb3Jkcy5wdXNoKFxyXG4gICAgICB0b1B1Ymxpc2hlZFJlY29yZCh7XHJcbiAgICAgICAgcmVzdWx0OiBwdWJsaXNoU3VtbWFyeS5yZXN1bHRQYXlsb2FkLFxyXG4gICAgICAgIG1ldGFkYXRhLFxyXG4gICAgICAgIGF1ZGlvVXJsLFxyXG4gICAgICAgIGRlc3RpbmF0aW9uOiBcInBvZGNhc3RcIixcclxuICAgICAgICBwcm92aWRlcjogcG9kY2FzdEZlZWRDb25maWcucHJvdmlkZXIgfHwgXCJQb2RjYXN0XCIsXHJcbiAgICAgICAgdGFyZ2V0TGFiZWw6IHB1Ymxpc2hTdW1tYXJ5LnJvdXRlSWQsXHJcbiAgICAgICAgdGFyZ2V0VXJsOiBwdWJsaXNoU3VtbWFyeS5mZWVkVXJsLFxyXG4gICAgICAgIHJldmlld0l0ZW1JZCxcclxuICAgICAgICByb3V0ZUlkOiBwdWJsaXNoU3VtbWFyeS5yb3V0ZUlkLFxyXG4gICAgICAgIGpvYkZpbGVQYXRoOiBwYXRoLnJlbGF0aXZlKHJlc29sdmVGcm9tUm9vdCgpLCBwb2RjYXN0Sm9iUGF0aCkucmVwbGFjZUFsbChcIlxcXFxcIiwgXCIvXCIpLFxyXG4gICAgICAgIHJlc3VsdEZpbGVQYXRoOiBwYXRoLnJlbGF0aXZlKHJlc29sdmVGcm9tUm9vdCgpLCBwdWJsaXNoU3VtbWFyeS5yZXN1bHRQYXRoKS5yZXBsYWNlQWxsKFwiXFxcXFwiLCBcIi9cIiksXHJcbiAgICAgIH0pLFxyXG4gICAgKTtcclxuICB9XHJcblxyXG4gIHJldHVybiByZWNvcmRzO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGV4ZWN1dGVMb2NhbFB1Ymxpc2ggPSBhc3luYyAocGFyYW1zKSA9PiB7XHJcbiAgY29uc3QgeyBtZXRhZGF0YSB9ID0gcGFyYW1zO1xyXG4gIGNvbnN0IHNwZWFrZXJMb3dlciA9IFN0cmluZyhtZXRhZGF0YS5zcGVha2VyIHx8IFwiXCIpLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xyXG4gIGNvbnN0IGlzS2hhdGFuaSA9IHNwZWFrZXJMb3dlci5pbmNsdWRlcyhcImtoYXRhbmlcIik7XHJcbiAgXHJcbiAgY29uc3QgcmVjb3JkcyA9IGF3YWl0IGV4ZWN1dGVTaW5nbGVQdWJsaXNoKHBhcmFtcyk7XHJcbiAgXHJcbiAgaWYgKGlzS2hhdGFuaSkge1xyXG4gICAgdHJ5IHtcclxuICAgICAgY29uc3Qga2hhdGFuaUpzb25QYXRoID0gcmVzb2x2ZUZyb21Sb290KFwicHVibGljXCIsIFwiYXVkaW9cIiwgXCJraGF0YW5pX2pzb24uanNvblwiKTtcclxuICAgICAgY29uc3Qga2hhdGFuaUpzb24gPSBhd2FpdCByZWFkSnNvbihraGF0YW5pSnNvblBhdGgpO1xyXG4gICAgICBjb25zdCBtZXRhQ2F0ID0gU3RyaW5nKG1ldGFkYXRhLmNhdGVnb3J5IHx8IFwiXCIpLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xyXG4gICAgICBjb25zdCBtZXRhQWxiID0gU3RyaW5nKG1ldGFkYXRhLmFsYnVtIHx8IFwiXCIpLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xyXG4gICAgICBjb25zdCBraGF0YW5pTWF0Y2ggPSBraGF0YW5pSnNvbi5maW5kKGsgPT4ge1xyXG4gICAgICAgIGNvbnN0IGMgPSBTdHJpbmcoay5DYXRlZ29yeSB8fCBcIlwiKS50cmltKCkudG9Mb3dlckNhc2UoKTtcclxuICAgICAgICBjb25zdCBhID0gU3RyaW5nKGsuQWxidW1zIHx8IFwiXCIpLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xyXG4gICAgICAgIHJldHVybiAoYyAmJiBjID09PSBtZXRhQ2F0KSB8fCAoYSAmJiBhID09PSBtZXRhQWxiKTtcclxuICAgICAgfSk7XHJcbiAgICAgIFxyXG4gICAgICBpZiAoa2hhdGFuaU1hdGNoKSB7XHJcbiAgICAgICAgY29uc29sZS5sb2coYFtEdWFsIFB1Ymxpc2hdIEtoYXRhbmkgc3BlYWtlciBkZXRlY3RlZC4gRXhlY3V0aW5nIHNlY29uZGFyeSBwdWJsaXNoIGZvciBjYXRlZ29yeTogJHtraGF0YW5pTWF0Y2guQ2F0ZWdvcnl9YCk7XHJcbiAgICAgICAgXHJcbiAgICAgICAgY29uc3Qga2hhdGFuaU1ldGFkYXRhID0ge1xyXG4gICAgICAgICAgLi4ubWV0YWRhdGEsXHJcbiAgICAgICAgICBhbGJ1bToga2hhdGFuaU1hdGNoLkFsYnVtcyxcclxuICAgICAgICAgIGNhdGVnb3J5OiBraGF0YW5pTWF0Y2guQ2F0ZWdvcnksXHJcbiAgICAgICAgfTtcclxuICAgICAgICBcclxuICAgICAgICBjb25zdCBraGF0YW5pQ2xvdWREcml2ZUNvbmZpZyA9IHtcclxuICAgICAgICAgIC4uLnBhcmFtcy5jbG91ZERyaXZlQ29uZmlnLFxyXG4gICAgICAgICAgYXJjaGl2ZUZvbGRlcjogcHJvY2Vzcy5lbnYuRFJPUEJPWF9VUExPQURfRk9MREVSX0tIQVRBTkkgfHwgXCIvS2hhdGFuaSBVcGRhdGVzXCIsXHJcbiAgICAgICAgfTtcclxuICAgICAgICBcclxuICAgICAgICBjb25zdCBraGF0YW5pUGFyYW1zID0ge1xyXG4gICAgICAgICAgLi4ucGFyYW1zLFxyXG4gICAgICAgICAgbWV0YWRhdGE6IGtoYXRhbmlNZXRhZGF0YSxcclxuICAgICAgICAgIGNsb3VkRHJpdmVDb25maWc6IGtoYXRhbmlDbG91ZERyaXZlQ29uZmlnLFxyXG4gICAgICAgICAgY29uZmlnUGF0aDogcmVzb2x2ZUZyb21Sb290KFwiY29uZmlnXCIsIFwia2hhdGFuaS1wdWJsaXNoaW5nLmpzb25cIiksXHJcbiAgICAgICAgfTtcclxuICAgICAgICBcclxuICAgICAgICBjb25zdCBraGF0YW5pUmVjb3JkcyA9IGF3YWl0IGV4ZWN1dGVTaW5nbGVQdWJsaXNoKGtoYXRhbmlQYXJhbXMpO1xyXG4gICAgICAgIHJlY29yZHMucHVzaCguLi5raGF0YW5pUmVjb3Jkcyk7XHJcbiAgICAgIH0gZWxzZSB7XHJcbiAgICAgICAgY29uc29sZS53YXJuKGBbRHVhbCBQdWJsaXNoXSBLaGF0YW5pIHNwZWFrZXIgZGV0ZWN0ZWQgYnV0IG5vIG1hcHBpbmcgZm91bmQgaW4ga2hhdGFuaV9qc29uIGZvciBjYXRlZ29yeTogJHttZXRhZGF0YS5jYXRlZ29yeX1gKTtcclxuICAgICAgfVxyXG4gICAgfSBjYXRjaCAoZXJyKSB7XHJcbiAgICAgIGNvbnNvbGUuZXJyb3IoXCJbRHVhbCBQdWJsaXNoXSBGYWlsZWQgdG8gZXhlY3V0ZSBzZWNvbmRhcnkgS2hhdGFuaSBwdWJsaXNoOlwiLCBlcnIpO1xyXG4gICAgfVxyXG4gIH1cclxuICBcclxuICByZXR1cm4gcmVjb3JkcztcclxufTtcclxuIiwgImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcY2FwdGl2YXRlXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcY2FwdGl2YXRlXFxcXHJ1bi5qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvd29ya2VyL2NhcHRpdmF0ZS9ydW4uanNcIjtpbXBvcnQgcGF0aCBmcm9tIFwibm9kZTpwYXRoXCI7XHJcbmltcG9ydCB7IHBhdGhUb0ZpbGVVUkwgfSBmcm9tIFwibm9kZTp1cmxcIjtcclxuaW1wb3J0IHsgcHVibGlzaFRvQ2FwdGl2YXRlIH0gZnJvbSBcIi4vcHVibGlzaGVyLmpzXCI7XHJcbmltcG9ydCB7IHJlc29sdmVQdWJsaXNoaW5nUm91dGUgfSBmcm9tIFwiLi9yb3V0aW5nLmpzXCI7XHJcbmltcG9ydCB7IHJlYWRDYXB0aXZhdGVSdW50aW1lIH0gZnJvbSBcIi4vcnVudGltZS5qc1wiO1xyXG5pbXBvcnQge1xyXG4gIGdldE91dHB1dFJlc3VsdFBhdGgsXHJcbiAgZ2V0VGltZXN0YW1wLFxyXG4gIHJlYWRKc29uLFxyXG4gIHJlc29sdmVGcm9tUm9vdCxcclxuICB3cml0ZUpzb24sXHJcbn0gZnJvbSBcIi4vc2hhcmVkLmpzXCI7XHJcblxyXG5jb25zdCBhcmdzID0gcHJvY2Vzcy5hcmd2LnNsaWNlKDIpO1xyXG5jb25zdCBsaXZlID0gYXJncy5pbmNsdWRlcyhcIi0tbGl2ZVwiKTtcclxuY29uc3Qgam9iQXJnID0gYXJncy5maW5kKCh2YWx1ZSkgPT4gdmFsdWUuc3RhcnRzV2l0aChcIi0tam9iPVwiKSk7XHJcbmNvbnN0IGNvbmZpZ0FyZyA9IGFyZ3MuZmluZCgodmFsdWUpID0+IHZhbHVlLnN0YXJ0c1dpdGgoXCItLWNvbmZpZz1cIikpO1xyXG5cclxuY29uc3QgY29uZmlnUGF0aCA9IGNvbmZpZ0FyZ1xyXG4gID8gcmVzb2x2ZUZyb21Sb290KGNvbmZpZ0FyZy5zbGljZShcIi0tY29uZmlnPVwiLmxlbmd0aCkpXHJcbiAgOiByZXNvbHZlRnJvbVJvb3QoXCJjb25maWdcIiwgXCJjYXB0aXZhdGUtcHVibGlzaGluZy5qc29uXCIpO1xyXG5cclxuY29uc3Qgam9iUGF0aCA9IGpvYkFyZ1xyXG4gID8gcmVzb2x2ZUZyb21Sb290KGpvYkFyZy5zbGljZShcIi0tam9iPVwiLmxlbmd0aCkpXHJcbiAgOiByZXNvbHZlRnJvbVJvb3QoXCJkYXRhXCIsIFwicHVibGlzaC1qb2JzXCIsIFwiZXhhbXBsZS1hcHByb3ZlZC1hdWRpby5qc29uXCIpO1xyXG5cclxuY29uc3QgcmVkYWN0UHVibGlzaFJlcXVlc3QgPSAocmVxdWVzdCkgPT4ge1xyXG4gIGlmICghcmVxdWVzdCB8fCB0eXBlb2YgcmVxdWVzdCAhPT0gXCJvYmplY3RcIikge1xyXG4gICAgcmV0dXJuIHJlcXVlc3Q7XHJcbiAgfVxyXG4gIGNvbnN0IHsgYXV0aGVudGljYXRpb24sIC4uLnJlc3QgfSA9IHJlcXVlc3Q7XHJcbiAgaWYgKCFhdXRoZW50aWNhdGlvbikge1xyXG4gICAgcmV0dXJuIHJlc3Q7XHJcbiAgfVxyXG4gIHJldHVybiB7XHJcbiAgICAuLi5yZXN0LFxyXG4gICAgYXV0aGVudGljYXRpb246IHtcclxuICAgICAgdXNlcklkOiBhdXRoZW50aWNhdGlvbi51c2VySWQsXHJcbiAgICAgIGFwaUtleTogYXV0aGVudGljYXRpb24uYXBpS2V5ID8gXCJbcmVkYWN0ZWRdXCIgOiB1bmRlZmluZWQsXHJcbiAgICB9LFxyXG4gIH07XHJcbn07XHJcblxyXG5jb25zdCBjcmVhdGVSZXN1bHRQYXlsb2FkID0gKHsgam9iLCByb3V0ZSwgcHVibGlzaFJlc3VsdCwgY29uZmlnLCBqb2JGaWxlUGF0aCB9KSA9PiAoe1xyXG4gIGpvYklkOiBqb2Iuam9iSWQsXHJcbiAgc3RhdHVzOiBwdWJsaXNoUmVzdWx0Lm1vZGUgPT09IFwibGl2ZVwiID8gXCJwdWJsaXNoZWRcIiA6IFwiZHJ5LXJ1blwiLFxyXG4gIHB1Ymxpc2hlZEF0OiBwdWJsaXNoUmVzdWx0LnJlc3BvbnNlLnB1Ymxpc2hlZEF0LFxyXG4gIHByb3ZpZGVyOiBjb25maWcucHJvdmlkZXIsXHJcbiAgZmVlZFVybDogcm91dGUuZmVlZFVybCxcclxuICByb3V0ZUlkOiByb3V0ZS5yb3V0ZUlkLFxyXG4gIG1hdGNoZWRCeTogcm91dGUubWF0Y2hlZEJ5LFxyXG4gIHNvdXJjZUpvYkZpbGU6IHBhdGgucmVsYXRpdmUocmVzb2x2ZUZyb21Sb290KCksIGpvYkZpbGVQYXRoKS5yZXBsYWNlQWxsKFwiXFxcXFwiLCBcIi9cIiksXHJcbiAgZXBpc29kZToge1xyXG4gICAgcHJvdmlkZXJFcGlzb2RlSWQ6IHB1Ymxpc2hSZXN1bHQucmVzcG9uc2UucHJvdmlkZXJFcGlzb2RlSWQsXHJcbiAgICB0aXRsZTogam9iLm1ldGFkYXRhLnRpdGxlLFxyXG4gICAgYXVkaW9Vcmw6IGpvYi5zb3VyY2VJdGVtLmF1ZGlvVXJsLFxyXG4gICAgYXJ0d29ya1VybDogcm91dGUuYXJ0d29yayA/PyBqb2IubWV0YWRhdGEudGh1bWJuYWlsID8/IGNvbmZpZy5hcnR3b3JrPy5mYWxsYmFjayxcclxuICB9LFxyXG4gIHRhZ2dpbmc6IHtcclxuICAgIHRpdGxlOiBqb2IubWV0YWRhdGEudGl0bGUsXHJcbiAgICBhcnRpc3Q6IGpvYi5tZXRhZGF0YS5hcnRpc3QsXHJcbiAgICBhbGJ1bTogam9iLm1ldGFkYXRhLmFsYnVtLFxyXG4gICAgY2F0ZWdvcnk6IGpvYi5tZXRhZGF0YS5jYXRlZ29yeSxcclxuICAgIHllYXI6IGpvYi5tZXRhZGF0YS55ZWFyLFxyXG4gICAgZ2VucmU6IGpvYi5tZXRhZGF0YS5nZW5yZSxcclxuICAgIHRodW1ibmFpbDogcm91dGUuYXJ0d29yayA/PyBqb2IubWV0YWRhdGEudGh1bWJuYWlsID8/IGNvbmZpZy5hcnR3b3JrPy5mYWxsYmFjayxcclxuICB9LFxyXG4gIHB1Ymxpc2hSZXF1ZXN0OiByZWRhY3RQdWJsaXNoUmVxdWVzdChwdWJsaXNoUmVzdWx0LnJlcXVlc3QpLFxyXG4gIHVwZGF0ZWRBdDogZ2V0VGltZXN0YW1wKCksXHJcbn0pO1xyXG5cclxuZXhwb3J0IGNvbnN0IHJ1blB1Ymxpc2hKb2IgPSBhc3luYyAoe1xyXG4gIGpvYlBhdGgsXHJcbiAgY29uZmlnUGF0aCA9IHJlc29sdmVGcm9tUm9vdChcImNvbmZpZ1wiLCBcImNhcHRpdmF0ZS1wdWJsaXNoaW5nLmpzb25cIiksXHJcbiAgbGl2ZSA9IGZhbHNlLFxyXG59KSA9PiB7XHJcbiAgY29uc3QgW3J1bnRpbWUsIGpvYl0gPSBhd2FpdCBQcm9taXNlLmFsbChbcmVhZENhcHRpdmF0ZVJ1bnRpbWUoY29uZmlnUGF0aCksIHJlYWRKc29uKGpvYlBhdGgpXSk7XHJcbiAgY29uc3QgeyBjb25maWcsIGNyZWRlbnRpYWxzLCBzaG93SWRNYXAsIGxpdmVQdWJsaXNoUmVhZHkgfSA9IHJ1bnRpbWU7XHJcblxyXG4gIGlmICghY29uZmlnLmVuYWJsZWQpIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihcIkNhcHRpdmF0ZSBwdWJsaXNoaW5nIGlzIGRpc2FibGVkIGluIGNvbmZpZy5cIik7XHJcbiAgfVxyXG5cclxuICBjb25zdCByb3V0ZSA9IHJlc29sdmVQdWJsaXNoaW5nUm91dGUoeyBjb25maWcsIG1ldGFkYXRhOiBqb2IubWV0YWRhdGEgfSk7XHJcbiAgY29uc3QgcHVibGlzaFJlc3VsdCA9IGF3YWl0IHB1Ymxpc2hUb0NhcHRpdmF0ZSh7XHJcbiAgICBqb2IsXHJcbiAgICBjb25maWcsXHJcbiAgICByb3V0ZSxcclxuICAgIGNyZWRlbnRpYWxzLFxyXG4gICAgc2hvd0lkTWFwLFxyXG4gICAgbGl2ZTogbGl2ZSAmJiBsaXZlUHVibGlzaFJlYWR5LFxyXG4gIH0pO1xyXG5cclxuICBjb25zdCByZXN1bHRQYXlsb2FkID0gY3JlYXRlUmVzdWx0UGF5bG9hZCh7XHJcbiAgICBqb2IsXHJcbiAgICByb3V0ZSxcclxuICAgIHB1Ymxpc2hSZXN1bHQsXHJcbiAgICBjb25maWcsXHJcbiAgICBqb2JGaWxlUGF0aDogam9iUGF0aCxcclxuICB9KTtcclxuXHJcbiAgY29uc3QgcmVzdWx0UGF0aCA9IGdldE91dHB1dFJlc3VsdFBhdGgoam9iLmpvYklkKTtcclxuICBhd2FpdCB3cml0ZUpzb24ocmVzdWx0UGF0aCwgcmVzdWx0UGF5bG9hZCk7XHJcblxyXG4gIHJldHVybiB7XHJcbiAgICBtb2RlOiBwdWJsaXNoUmVzdWx0Lm1vZGUsXHJcbiAgICBqb2JJZDogam9iLmpvYklkLFxyXG4gICAgcm91dGVJZDogcm91dGUucm91dGVJZCxcclxuICAgIGZlZWRVcmw6IHJvdXRlLmZlZWRVcmwsXHJcbiAgICByZXN1bHRQYXRoLFxyXG4gICAgcmVzdWx0UGF5bG9hZCxcclxuICB9O1xyXG59O1xyXG5cclxuY29uc3QgcnVuID0gYXN5bmMgKCkgPT4ge1xyXG4gIGNvbnN0IHN1bW1hcnkgPSBhd2FpdCBydW5QdWJsaXNoSm9iKHsgam9iUGF0aCwgY29uZmlnUGF0aCwgbGl2ZSB9KTtcclxuICBjb25zb2xlLmxvZyhcclxuICAgIEpTT04uc3RyaW5naWZ5KFxyXG4gICAgICB7XHJcbiAgICAgICAgb2s6IHRydWUsXHJcbiAgICAgICAgbW9kZTogc3VtbWFyeS5tb2RlLFxyXG4gICAgICAgIGpvYklkOiBzdW1tYXJ5LmpvYklkLFxyXG4gICAgICAgIHJvdXRlSWQ6IHN1bW1hcnkucm91dGVJZCxcclxuICAgICAgICBmZWVkVXJsOiBzdW1tYXJ5LmZlZWRVcmwsXHJcbiAgICAgICAgcmVzdWx0UGF0aDogcGF0aC5yZWxhdGl2ZShyZXNvbHZlRnJvbVJvb3QoKSwgc3VtbWFyeS5yZXN1bHRQYXRoKS5yZXBsYWNlQWxsKFwiXFxcXFwiLCBcIi9cIiksXHJcbiAgICAgIH0sXHJcbiAgICAgIG51bGwsXHJcbiAgICAgIDIsXHJcbiAgICApLFxyXG4gICk7XHJcbn07XHJcblxyXG5jb25zdCBpc0RpcmVjdFJ1biA9IHByb2Nlc3MuYXJndlsxXSAmJiBwYXRoVG9GaWxlVVJMKHByb2Nlc3MuYXJndlsxXSkuaHJlZiA9PT0gaW1wb3J0Lm1ldGEudXJsO1xyXG5cclxuaWYgKGlzRGlyZWN0UnVuKSB7XHJcbiAgcnVuKCkuY2F0Y2goKGVycm9yKSA9PiB7XHJcbiAgICBjb25zb2xlLmVycm9yKFxyXG4gICAgICBKU09OLnN0cmluZ2lmeShcclxuICAgICAgICB7XHJcbiAgICAgICAgICBvazogZmFsc2UsXHJcbiAgICAgICAgICBlcnJvcjogZXJyb3IgaW5zdGFuY2VvZiBFcnJvciA/IGVycm9yLm1lc3NhZ2UgOiBTdHJpbmcoZXJyb3IpLFxyXG4gICAgICAgIH0sXHJcbiAgICAgICAgbnVsbCxcclxuICAgICAgICAyLFxyXG4gICAgICApLFxyXG4gICAgKTtcclxuICAgIHByb2Nlc3MuZXhpdENvZGUgPSAxO1xyXG4gIH0pO1xyXG59XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXGNhcHRpdmF0ZVwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXGNhcHRpdmF0ZVxcXFxwdWJsaXNoZXIuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9jYXB0aXZhdGUvcHVibGlzaGVyLmpzXCI7aW1wb3J0IHsgY3JlYXRlV3JpdGVTdHJlYW0gfSBmcm9tIFwibm9kZTpmc1wiO1xyXG5pbXBvcnQgeyBta2R0ZW1wLCByZWFkRmlsZSwgcm0gfSBmcm9tIFwibm9kZTpmcy9wcm9taXNlc1wiO1xyXG5pbXBvcnQgb3MgZnJvbSBcIm5vZGU6b3NcIjtcclxuaW1wb3J0IHBhdGggZnJvbSBcIm5vZGU6cGF0aFwiO1xyXG5pbXBvcnQgeyBwaXBlbGluZSB9IGZyb20gXCJub2RlOnN0cmVhbS9wcm9taXNlc1wiO1xyXG5pbXBvcnQgeyBBVURJT19GRVRDSF9USU1FT1VUX01TLCBmZXRjaFdpdGhUaW1lb3V0IH0gZnJvbSBcIi4uL2h0dHAuanNcIjtcclxuaW1wb3J0IHsgY3JlYXRlUHJvdmlkZXJFcGlzb2RlSWQsIGdldFRpbWVzdGFtcCwgbm9ybWFsaXplVmFsdWUgfSBmcm9tIFwiLi9zaGFyZWQuanNcIjtcclxuY29uc3QgQ0FQVElWQVRFX0FQSV9CQVNFX1VSTCA9IFwiaHR0cHM6Ly9hcGkuY2FwdGl2YXRlLmZtXCI7XHJcblxyXG5jb25zdCBidWlsZFBheWxvYWQgPSAoeyBqb2IsIGNvbmZpZywgcm91dGUsIGNyZWRlbnRpYWxzIH0pID0+ICh7XHJcbiAgcHJvdmlkZXI6IGNvbmZpZy5wcm92aWRlcixcclxuICBhdXRoZW50aWNhdGlvbjoge1xyXG4gICAgdXNlcklkOiBjcmVkZW50aWFscy51c2VySWQsXHJcbiAgICBhcGlLZXk6IGNyZWRlbnRpYWxzLmFwaUtleSxcclxuICB9LFxyXG4gIGZlZWRVcmw6IHJvdXRlLmZlZWRVcmwsXHJcbiAgZGVmYXVsdHM6IGNvbmZpZy5kZWZhdWx0cyxcclxuICBzb3VyY2VJdGVtOiBqb2Iuc291cmNlSXRlbSxcclxuICBtZXRhZGF0YToge1xyXG4gICAgLi4uam9iLm1ldGFkYXRhLFxyXG4gICAgdGh1bWJuYWlsOiByb3V0ZS5hcnR3b3JrID8/IGpvYi5tZXRhZGF0YS50aHVtYm5haWwgPz8gY29uZmlnLmFydHdvcms/LmZhbGxiYWNrLFxyXG4gIH0sXHJcbiAgcHVibGlzaGluZzogam9iLnB1Ymxpc2hpbmcsXHJcbn0pO1xyXG5cclxuY29uc3QgcHVibGlzaERyeVJ1biA9ICh7IGpvYiwgY29uZmlnLCByb3V0ZSwgY3JlZGVudGlhbHMgfSkgPT4gKHtcclxuICBtb2RlOiBcImRyeS1ydW5cIixcclxuICByZXF1ZXN0OiBidWlsZFBheWxvYWQoeyBqb2IsIGNvbmZpZywgcm91dGUsIGNyZWRlbnRpYWxzIH0pLFxyXG4gIHJlc3BvbnNlOiB7XHJcbiAgICBwcm92aWRlckVwaXNvZGVJZDogY3JlYXRlUHJvdmlkZXJFcGlzb2RlSWQoam9iLmpvYklkKSxcclxuICAgIHB1Ymxpc2hlZEF0OiBnZXRUaW1lc3RhbXAoKSxcclxuICAgIHN0YXR1czogXCJzaW11bGF0ZWRcIixcclxuICB9LFxyXG59KTtcclxuXHJcbmNvbnN0IG5vcm1hbGl6ZVVybCA9ICh2YWx1ZSkgPT4gbm9ybWFsaXplVmFsdWUoU3RyaW5nKHZhbHVlID8/IFwiXCIpLnJlcGxhY2UoL1xcLyskLywgXCJcIikpO1xyXG5cclxuY29uc3QgZ2V0U2hvd0lkRnJvbU1hcCA9ICh7IHJvdXRlLCBzaG93SWRNYXAgfSkgPT4ge1xyXG4gIGNvbnN0IG1hcHBlZElkID0gc2hvd0lkTWFwPy5bcm91dGUucm91dGVJZF0gPz8gc2hvd0lkTWFwPy5bcm91dGUuZmVlZFVybF07XHJcbiAgcmV0dXJuIHR5cGVvZiBtYXBwZWRJZCA9PT0gXCJzdHJpbmdcIiAmJiBtYXBwZWRJZC50cmltKCkubGVuZ3RoID4gMCA/IG1hcHBlZElkLnRyaW0oKSA6IHVuZGVmaW5lZDtcclxufTtcclxuXHJcbmNvbnN0IGdldEZlZWRDYW5kaWRhdGVzID0gKHNob3cpID0+XHJcbiAgW1xyXG4gICAgc2hvdz8uZmVlZFVybCxcclxuICAgIHNob3c/LmZlZWRfdXJsLFxyXG4gICAgc2hvdz8ucnNzRmVlZCxcclxuICAgIHNob3c/LnJzc19mZWVkLFxyXG4gICAgc2hvdz8ucnNzLFxyXG4gICAgc2hvdz8uZmVlZCxcclxuICBdXHJcbiAgICAubWFwKCh2YWx1ZSkgPT4gU3RyaW5nKHZhbHVlID8/IFwiXCIpLnRyaW0oKSlcclxuICAgIC5maWx0ZXIoQm9vbGVhbik7XHJcblxyXG5jb25zdCByZXNvbHZlU2hvd0lkID0gKHsgcm91dGUsIHNob3dzLCBzaG93SWRNYXAgfSkgPT4ge1xyXG4gIGNvbnN0IG1hcHBlZFNob3dJZCA9IGdldFNob3dJZEZyb21NYXAoeyByb3V0ZSwgc2hvd0lkTWFwIH0pO1xyXG5cclxuICBpZiAobWFwcGVkU2hvd0lkKSB7XHJcbiAgICByZXR1cm4gbWFwcGVkU2hvd0lkO1xyXG4gIH1cclxuXHJcbiAgY29uc3QgbWF0Y2hpbmdTaG93ID0gc2hvd3MuZmluZCgoc2hvdykgPT4ge1xyXG4gICAgY29uc3QgZmVlZENhbmRpZGF0ZXMgPSBnZXRGZWVkQ2FuZGlkYXRlcyhzaG93KTtcclxuICAgIHJldHVybiBmZWVkQ2FuZGlkYXRlcy5zb21lKChjYW5kaWRhdGUpID0+IG5vcm1hbGl6ZVVybChjYW5kaWRhdGUpID09PSBub3JtYWxpemVVcmwocm91dGUuZmVlZFVybCkpO1xyXG4gIH0pO1xyXG5cclxuICBjb25zdCBzaG93SWQgPSBtYXRjaGluZ1Nob3c/LmlkID8/IG1hdGNoaW5nU2hvdz8uc2hvd0lkID8/IG1hdGNoaW5nU2hvdz8uc2hvd3NfaWQ7XHJcbiAgaWYgKHR5cGVvZiBzaG93SWQgPT09IFwic3RyaW5nXCIgJiYgc2hvd0lkLnRyaW0oKS5sZW5ndGggPiAwKSB7XHJcbiAgICByZXR1cm4gc2hvd0lkLnRyaW0oKTtcclxuICB9XHJcblxyXG4gIHRocm93IG5ldyBFcnJvcihcclxuICAgIGBVbmFibGUgdG8gcmVzb2x2ZSBhIENhcHRpdmF0ZSBzaG93IGZvciByb3V0ZSBcIiR7cm91dGUucm91dGVJZH1cIi4gQWRkIENBUFRJVkFURV9TSE9XX0lEX01BUCB3aXRoIGEgcm91dGUtdG8tc2hvdyBtYXBwaW5nIGlmIHRoZSBmZWVkIFVSTCBkb2VzIG5vdCBtYXRjaCBhdXRvbWF0aWNhbGx5LmAsXHJcbiAgKTtcclxufTtcclxuXHJcbmNvbnN0IGRvd25sb2FkQXVkaW9Ub1RlbXBGaWxlID0gYXN5bmMgKGF1ZGlvVXJsKSA9PiB7XHJcbiAgaWYgKCFhdWRpb1VybCkge1xyXG4gICAgdGhyb3cgbmV3IEVycm9yKFwiQXVkaW8gVVJMIGlzIHJlcXVpcmVkIGZvciBsaXZlIENhcHRpdmF0ZSBwdWJsaXNoaW5nLlwiKTtcclxuICB9XHJcblxyXG4gIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2hXaXRoVGltZW91dChhdWRpb1VybCwge30sIEFVRElPX0ZFVENIX1RJTUVPVVRfTVMpO1xyXG4gIGlmICghcmVzcG9uc2Uub2sgfHwgIXJlc3BvbnNlLmJvZHkpIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihgVW5hYmxlIHRvIGRvd25sb2FkIHNvdXJjZSBhdWRpbyAoJHtyZXNwb25zZS5zdGF0dXN9KS5gKTtcclxuICB9XHJcblxyXG4gIGNvbnN0IGV4dGVuc2lvbkZyb21VcmwgPSBwYXRoLmV4dG5hbWUobmV3IFVSTChhdWRpb1VybCkucGF0aG5hbWUpIHx8IFwiLm1wM1wiO1xyXG4gIGNvbnN0IHRlbXBEaXJlY3RvcnkgPSBhd2FpdCBta2R0ZW1wKHBhdGguam9pbihvcy50bXBkaXIoKSwgXCJoaWxhbC1jYXB0aXZhdGUtXCIpKTtcclxuICBjb25zdCBmaWxlUGF0aCA9IHBhdGguam9pbih0ZW1wRGlyZWN0b3J5LCBgZXBpc29kZSR7ZXh0ZW5zaW9uRnJvbVVybH1gKTtcclxuXHJcbiAgYXdhaXQgcGlwZWxpbmUocmVzcG9uc2UuYm9keSwgY3JlYXRlV3JpdGVTdHJlYW0oZmlsZVBhdGgpKTtcclxuXHJcbiAgcmV0dXJuIHtcclxuICAgIGZpbGVQYXRoLFxyXG4gICAgY2xlYW51cDogKCkgPT4gcm0odGVtcERpcmVjdG9yeSwgeyByZWN1cnNpdmU6IHRydWUsIGZvcmNlOiB0cnVlIH0pLFxyXG4gIH07XHJcbn07XHJcblxyXG5jb25zdCByZXNvbHZlRXBpc29kZUF1ZGlvRmlsZSA9IGFzeW5jIChqb2IpID0+IHtcclxuICBjb25zdCBwcmVwYXJlZEF1ZGlvUGF0aCA9IGpvYi5zb3VyY2VJdGVtPy5wcmVwYXJlZEF1ZGlvUGF0aDtcclxuICBpZiAocHJlcGFyZWRBdWRpb1BhdGggJiYgcHJlcGFyZWRBdWRpb1BhdGgudHJpbSgpLmxlbmd0aCA+IDApIHtcclxuICAgIHJldHVybiB7XHJcbiAgICAgIGZpbGVQYXRoOiBwcmVwYXJlZEF1ZGlvUGF0aCxcclxuICAgICAgY2xlYW51cDogYXN5bmMgKCkgPT4ge30sXHJcbiAgICB9O1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIGRvd25sb2FkQXVkaW9Ub1RlbXBGaWxlKGpvYi5zb3VyY2VJdGVtLmF1ZGlvVXJsKTtcclxufTtcclxuXHJcbmNvbnN0IGdldFB1Ymxpc2hEYXRlID0gKGpvYikgPT4ge1xyXG4gIGNvbnN0IHNvdXJjZURhdGUgPSBqb2IuYXBwcm92ZWRBdCA/PyBqb2IuY3JlYXRlZEF0ID8/IGdldFRpbWVzdGFtcCgpO1xyXG4gIHJldHVybiBuZXcgRGF0ZShzb3VyY2VEYXRlKS50b0lTT1N0cmluZygpLnNsaWNlKDAsIDEwKTtcclxufTtcclxuXHJcbmNvbnN0IGdldEVwaXNvZGVOdW1iZXIgPSAoam9iKSA9PiB7XHJcbiAgY29uc3Qgc291cmNlRGF0ZSA9IG5ldyBEYXRlKGpvYi5hcHByb3ZlZEF0ID8/IGpvYi5jcmVhdGVkQXQgPz8gZ2V0VGltZXN0YW1wKCkpO1xyXG4gIHJldHVybiBOdW1iZXIoc291cmNlRGF0ZS50b0lTT1N0cmluZygpLnNsaWNlKDAsIDEwKS5yZXBsYWNlQWxsKFwiLVwiLCBcIlwiKSk7XHJcbn07XHJcblxyXG5jb25zdCBwYXJzZUNhcHRpdmF0ZVJlc3BvbnNlID0gYXN5bmMgKHJlc3BvbnNlKSA9PiB7XHJcbiAgY29uc3QgY29udGVudFR5cGUgPSByZXNwb25zZS5oZWFkZXJzLmdldChcImNvbnRlbnQtdHlwZVwiKSA/PyBcIlwiO1xyXG5cclxuICBpZiAoY29udGVudFR5cGUuaW5jbHVkZXMoXCJhcHBsaWNhdGlvbi9qc29uXCIpKSB7XHJcbiAgICByZXR1cm4gcmVzcG9uc2UuanNvbigpO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIHJlc3BvbnNlLnRleHQoKTtcclxufTtcclxuXHJcbmNvbnN0IGFzc2VydENhcHRpdmF0ZVJlc3BvbnNlID0gYXN5bmMgKHJlc3BvbnNlLCBtZXNzYWdlKSA9PiB7XHJcbiAgY29uc3QgZGF0YSA9IGF3YWl0IHBhcnNlQ2FwdGl2YXRlUmVzcG9uc2UocmVzcG9uc2UpO1xyXG5cclxuICBpZiAoIXJlc3BvbnNlLm9rKSB7XHJcbiAgICBjb25zdCBkZXRhaWwgPSB0eXBlb2YgZGF0YSA9PT0gXCJzdHJpbmdcIiA/IGRhdGEgOiBKU09OLnN0cmluZ2lmeShkYXRhKTtcclxuICAgIHRocm93IG5ldyBFcnJvcihgJHttZXNzYWdlfSAoJHtyZXNwb25zZS5zdGF0dXN9KTogJHtkZXRhaWx9YCk7XHJcbiAgfVxyXG5cclxuICByZXR1cm4gZGF0YTtcclxufTtcclxuXHJcbmNvbnN0IGF1dGhlbnRpY2F0ZUNhcHRpdmF0ZSA9IGFzeW5jIChjcmVkZW50aWFscykgPT4ge1xyXG4gIGNvbnN0IGZvcm1EYXRhID0gbmV3IEZvcm1EYXRhKCk7XHJcbiAgZm9ybURhdGEuYXBwZW5kKFwidXNlcm5hbWVcIiwgY3JlZGVudGlhbHMudXNlcklkKTtcclxuICBmb3JtRGF0YS5hcHBlbmQoXCJ0b2tlblwiLCBjcmVkZW50aWFscy5hcGlLZXkpO1xyXG5cclxuICBjb25zdCByZXNwb25zZSA9IGF3YWl0IGZldGNoV2l0aFRpbWVvdXQoYCR7Q0FQVElWQVRFX0FQSV9CQVNFX1VSTH0vYXV0aGVudGljYXRlL3Rva2VuYCwge1xyXG4gICAgbWV0aG9kOiBcIlBPU1RcIixcclxuICAgIGJvZHk6IGZvcm1EYXRhLFxyXG4gIH0pO1xyXG4gIGNvbnN0IGRhdGEgPSBhd2FpdCBhc3NlcnRDYXB0aXZhdGVSZXNwb25zZShyZXNwb25zZSwgXCJDYXB0aXZhdGUgYXV0aGVudGljYXRpb24gZmFpbGVkXCIpO1xyXG5cclxuICBjb25zdCB0b2tlbiA9IGRhdGE/LnVzZXI/LnRva2VuO1xyXG4gIGlmICh0eXBlb2YgdG9rZW4gIT09IFwic3RyaW5nXCIgfHwgdG9rZW4udHJpbSgpLmxlbmd0aCA9PT0gMCkge1xyXG4gICAgdGhyb3cgbmV3IEVycm9yKFwiQ2FwdGl2YXRlIGF1dGhlbnRpY2F0aW9uIGRpZCBub3QgcmV0dXJuIGEgYmVhcmVyIHRva2VuLlwiKTtcclxuICB9XHJcblxyXG4gIHJldHVybiB0b2tlbjtcclxufTtcclxuXHJcbmNvbnN0IGdldENhcHRpdmF0ZVNob3dzID0gYXN5bmMgKHsgY3JlZGVudGlhbHMsIHRva2VuIH0pID0+IHtcclxuICBjb25zdCByZXNwb25zZSA9IGF3YWl0IGZldGNoV2l0aFRpbWVvdXQoYCR7Q0FQVElWQVRFX0FQSV9CQVNFX1VSTH0vdXNlcnMvJHtjcmVkZW50aWFscy51c2VySWR9L3Nob3dzYCwge1xyXG4gICAgaGVhZGVyczoge1xyXG4gICAgICBBdXRob3JpemF0aW9uOiBgQmVhcmVyICR7dG9rZW59YCxcclxuICAgIH0sXHJcbiAgfSk7XHJcbiAgY29uc3QgZGF0YSA9IGF3YWl0IGFzc2VydENhcHRpdmF0ZVJlc3BvbnNlKHJlc3BvbnNlLCBcIlVuYWJsZSB0byBsb2FkIENhcHRpdmF0ZSBzaG93c1wiKTtcclxuICByZXR1cm4gQXJyYXkuaXNBcnJheShkYXRhPy5zaG93cykgPyBkYXRhLnNob3dzIDogW107XHJcbn07XHJcblxyXG5jb25zdCB1cGxvYWRDYXB0aXZhdGVNZWRpYSA9IGFzeW5jICh7IHRva2VuLCBzaG93SWQsIGZpbGVQYXRoIH0pID0+IHtcclxuICBjb25zdCBhdWRpb0J1ZmZlciA9IGF3YWl0IHJlYWRGaWxlKGZpbGVQYXRoKTtcclxuICBjb25zdCBmb3JtRGF0YSA9IG5ldyBGb3JtRGF0YSgpO1xyXG4gIGZvcm1EYXRhLmFwcGVuZChcclxuICAgIFwiZmlsZVwiLFxyXG4gICAgbmV3IEJsb2IoW2F1ZGlvQnVmZmVyXSwgeyB0eXBlOiBcImF1ZGlvL21wZWdcIiB9KSxcclxuICAgIHBhdGguYmFzZW5hbWUoZmlsZVBhdGgpLFxyXG4gICk7XHJcblxyXG4gIGNvbnN0IHJlc3BvbnNlID0gYXdhaXQgZmV0Y2hXaXRoVGltZW91dChcclxuICAgIGAke0NBUFRJVkFURV9BUElfQkFTRV9VUkx9L3Nob3dzLyR7c2hvd0lkfS9tZWRpYWAsXHJcbiAgICB7XHJcbiAgICAgIG1ldGhvZDogXCJQT1NUXCIsXHJcbiAgICAgIGhlYWRlcnM6IHtcclxuICAgICAgICBBdXRob3JpemF0aW9uOiBgQmVhcmVyICR7dG9rZW59YCxcclxuICAgICAgfSxcclxuICAgICAgYm9keTogZm9ybURhdGEsXHJcbiAgICB9LFxyXG4gICAgQVVESU9fRkVUQ0hfVElNRU9VVF9NUyxcclxuICApO1xyXG4gIGNvbnN0IGRhdGEgPSBhd2FpdCBhc3NlcnRDYXB0aXZhdGVSZXNwb25zZShyZXNwb25zZSwgXCJDYXB0aXZhdGUgbWVkaWEgdXBsb2FkIGZhaWxlZFwiKTtcclxuXHJcbiAgY29uc3QgbWVkaWFJZCA9IGRhdGE/Lm1lZGlhPy5pZDtcclxuICBpZiAodHlwZW9mIG1lZGlhSWQgIT09IFwic3RyaW5nXCIgfHwgbWVkaWFJZC50cmltKCkubGVuZ3RoID09PSAwKSB7XHJcbiAgICB0aHJvdyBuZXcgRXJyb3IoXCJDYXB0aXZhdGUgbWVkaWEgdXBsb2FkIGRpZCBub3QgcmV0dXJuIGEgbWVkaWEgaWQuXCIpO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIG1lZGlhSWQ7XHJcbn07XHJcblxyXG5jb25zdCBjcmVhdGVDYXB0aXZhdGVFcGlzb2RlID0gYXN5bmMgKHsgdG9rZW4sIHBheWxvYWQsIHNob3dJZCwgbWVkaWFJZCwgam9iIH0pID0+IHtcclxuICBjb25zdCBmb3JtRGF0YSA9IG5ldyBGb3JtRGF0YSgpO1xyXG4gIGZvcm1EYXRhLmFwcGVuZChcInNob3dzX2lkXCIsIHNob3dJZCk7XHJcbiAgZm9ybURhdGEuYXBwZW5kKFwidGl0bGVcIiwgcGF5bG9hZC5tZXRhZGF0YS50aXRsZSk7XHJcbiAgZm9ybURhdGEuYXBwZW5kKFwiaXR1bmVzX3RpdGxlXCIsIHBheWxvYWQubWV0YWRhdGEudGl0bGUpO1xyXG4gIGZvcm1EYXRhLmFwcGVuZChcIm1lZGlhX2lkXCIsIG1lZGlhSWQpO1xyXG4gIGZvcm1EYXRhLmFwcGVuZChcImRhdGVcIiwgZ2V0UHVibGlzaERhdGUoam9iKSk7XHJcbiAgZm9ybURhdGEuYXBwZW5kKFwiZXBpc29kZV9udW1iZXJcIiwgU3RyaW5nKGdldEVwaXNvZGVOdW1iZXIoam9iKSkpO1xyXG4gIGZvcm1EYXRhLmFwcGVuZChcImVwaXNvZGVfdHlwZVwiLCBcImZ1bGxcIik7XHJcbiAgZm9ybURhdGEuYXBwZW5kKFwic2hvd25vdGVzXCIsIHBheWxvYWQubWV0YWRhdGEubm90ZXMgfHwgcGF5bG9hZC5tZXRhZGF0YS50aXRsZSk7XHJcbiAgZm9ybURhdGEuYXBwZW5kKFwic3VtbWFyeVwiLCBwYXlsb2FkLm1ldGFkYXRhLm5vdGVzIHx8IHBheWxvYWQubWV0YWRhdGEudGl0bGUpO1xyXG4gIC8vIENhcHRpdmF0ZSBleHBlY3RzIGNhcGl0YWxpemVkIHN0YXR1cyB2YWx1ZXM6IERyYWZ0LCBQdWJsaXNoZWQsIFNjaGVkdWxlZCwgZXRjLlxyXG4gIGNvbnN0IGVwaXNvZGVTdGF0dXMgPSBqb2IucHVibGlzaGluZz8uZXBpc29kZVN0YXR1cyA/PyBcImRyYWZ0XCI7XHJcbiAgZm9ybURhdGEuYXBwZW5kKFwic3RhdHVzXCIsIGVwaXNvZGVTdGF0dXMuY2hhckF0KDApLnRvVXBwZXJDYXNlKCkgKyBlcGlzb2RlU3RhdHVzLnNsaWNlKDEpKTtcclxuICBmb3JtRGF0YS5hcHBlbmQoXCJhdXRob3JcIiwgcGF5bG9hZC5kZWZhdWx0cy5hdXRob3IgPz8gXCJcIik7XHJcbiAgZm9ybURhdGEuYXBwZW5kKFwiZXhwbGljaXRcIiwgU3RyaW5nKEJvb2xlYW4ocGF5bG9hZC5kZWZhdWx0cy5leHBsaWNpdCkpKTtcclxuICBmb3JtRGF0YS5hcHBlbmQoXCJsaW5rXCIsIHBheWxvYWQuZGVmYXVsdHMud2Vic2l0ZVVybCA/PyBcIlwiKTtcclxuXHJcbiAgaWYgKHBheWxvYWQubWV0YWRhdGEudGh1bWJuYWlsKSB7XHJcbiAgICBmb3JtRGF0YS5hcHBlbmQoXCJlcGlzb2RlX2FydFwiLCBwYXlsb2FkLm1ldGFkYXRhLnRodW1ibmFpbCk7XHJcbiAgfVxyXG5cclxuICBjb25zdCByZXNwb25zZSA9IGF3YWl0IGZldGNoV2l0aFRpbWVvdXQoYCR7Q0FQVElWQVRFX0FQSV9CQVNFX1VSTH0vZXBpc29kZXNgLCB7XHJcbiAgICBtZXRob2Q6IFwiUE9TVFwiLFxyXG4gICAgaGVhZGVyczoge1xyXG4gICAgICBBdXRob3JpemF0aW9uOiBgQmVhcmVyICR7dG9rZW59YCxcclxuICAgIH0sXHJcbiAgICBib2R5OiBmb3JtRGF0YSxcclxuICB9KTtcclxuXHJcbiAgcmV0dXJuIGFzc2VydENhcHRpdmF0ZVJlc3BvbnNlKHJlc3BvbnNlLCBcIkNhcHRpdmF0ZSBlcGlzb2RlIGNyZWF0aW9uIGZhaWxlZFwiKTtcclxufTtcclxuXHJcbmNvbnN0IHB1Ymxpc2hMaXZlID0gYXN5bmMgKHsgam9iLCBjb25maWcsIHJvdXRlLCBjcmVkZW50aWFscywgc2hvd0lkTWFwIH0pID0+IHtcclxuICBjb25zdCBwYXlsb2FkID0gYnVpbGRQYXlsb2FkKHsgam9iLCBjb25maWcsIHJvdXRlLCBjcmVkZW50aWFscyB9KTtcclxuICBjb25zdCB0b2tlbiA9IGF3YWl0IGF1dGhlbnRpY2F0ZUNhcHRpdmF0ZShjcmVkZW50aWFscyk7XHJcbiAgY29uc3Qgc2hvd3MgPSBhd2FpdCBnZXRDYXB0aXZhdGVTaG93cyh7IGNyZWRlbnRpYWxzLCB0b2tlbiB9KTtcclxuICBpZiAoIUFycmF5LmlzQXJyYXkoc2hvd3MpIHx8IHNob3dzLmxlbmd0aCA9PT0gMCkge1xyXG4gICAgdGhyb3cgbmV3IEVycm9yKFwiQ2FwdGl2YXRlIHJldHVybmVkIG5vIGF2YWlsYWJsZSBzaG93cyBmb3IgdGhpcyBhY2NvdW50LlwiKTtcclxuICB9XHJcblxyXG4gIGNvbnN0IHNob3dJZCA9IHJlc29sdmVTaG93SWQoeyByb3V0ZSwgc2hvd3MsIHNob3dJZE1hcCB9KTtcclxuICBjb25zdCB7IGZpbGVQYXRoLCBjbGVhbnVwIH0gPSBhd2FpdCByZXNvbHZlRXBpc29kZUF1ZGlvRmlsZShqb2IpO1xyXG5cclxuICB0cnkge1xyXG4gICAgY29uc3QgbWVkaWFJZCA9IGF3YWl0IHVwbG9hZENhcHRpdmF0ZU1lZGlhKHtcclxuICAgICAgdG9rZW4sXHJcbiAgICAgIHNob3dJZCxcclxuICAgICAgZmlsZVBhdGgsXHJcbiAgICB9KTtcclxuICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjcmVhdGVDYXB0aXZhdGVFcGlzb2RlKHsgdG9rZW4sIHBheWxvYWQsIHNob3dJZCwgbWVkaWFJZCwgam9iIH0pO1xyXG5cclxuICAgIHJldHVybiB7XHJcbiAgICAgIG1vZGU6IFwibGl2ZVwiLFxyXG4gICAgICByZXF1ZXN0OiBwYXlsb2FkLFxyXG4gICAgICByZXNwb25zZToge1xyXG4gICAgICAgIHByb3ZpZGVyRXBpc29kZUlkOiBkYXRhPy5lcGlzb2RlPy5pZCA/PyBkYXRhPy5pZCA/PyBjcmVhdGVQcm92aWRlckVwaXNvZGVJZChqb2Iuam9iSWQpLFxyXG4gICAgICAgIHB1Ymxpc2hlZEF0OiBkYXRhPy5lcGlzb2RlPy5jcmVhdGVkX2F0ID8/IGRhdGE/LnB1Ymxpc2hlZEF0ID8/IGdldFRpbWVzdGFtcCgpLFxyXG4gICAgICAgIHN0YXR1czogXCJwdWJsaXNoZWRcIixcclxuICAgICAgICByYXc6IGRhdGEsXHJcbiAgICAgIH0sXHJcbiAgICB9O1xyXG4gIH0gZmluYWxseSB7XHJcbiAgICBhd2FpdCBjbGVhbnVwKCk7XHJcbiAgfVxyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IHB1Ymxpc2hUb0NhcHRpdmF0ZSA9IGFzeW5jICh7IGpvYiwgY29uZmlnLCByb3V0ZSwgY3JlZGVudGlhbHMsIGxpdmUsIHNob3dJZE1hcCB9KSA9PlxyXG4gIGxpdmVcclxuICAgID8gcHVibGlzaExpdmUoeyBqb2IsIGNvbmZpZywgcm91dGUsIGNyZWRlbnRpYWxzLCBzaG93SWRNYXAgfSlcclxuICAgIDogcHVibGlzaERyeVJ1bih7IGpvYiwgY29uZmlnLCByb3V0ZSwgY3JlZGVudGlhbHMgfSk7XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXGNhcHRpdmF0ZVwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXGNhcHRpdmF0ZVxcXFxyb3V0aW5nLmpzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9zaW10ZS9Eb2N1bWVudHMvR2l0a3Jha2VuL0MvaGlsYWwtdXBkYXRlcy93b3JrZXIvY2FwdGl2YXRlL3JvdXRpbmcuanNcIjtpbXBvcnQgeyBub3JtYWxpemVWYWx1ZSB9IGZyb20gXCIuL3NoYXJlZC5qc1wiO1xyXG5cclxuY29uc3QgaW5jbHVkZXNNYXRjaCA9IChjYW5kaWRhdGVzID0gW10sIHZhbHVlKSA9PiBjYW5kaWRhdGVzLm1hcChub3JtYWxpemVWYWx1ZSkuaW5jbHVkZXMobm9ybWFsaXplVmFsdWUodmFsdWUpKTtcclxuXHJcbmNvbnN0IHJvdXRlTWF0Y2hlcyA9IChyb3V0ZSwgbWV0YWRhdGEpID0+IHtcclxuICBjb25zdCBhbGJ1bSA9IG1ldGFkYXRhLmFsYnVtID8/IG1ldGFkYXRhLmNhdGVnb3J5O1xyXG4gIGNvbnN0IGNhdGVnb3J5ID0gbWV0YWRhdGEuY2F0ZWdvcnkgPz8gbWV0YWRhdGEuYWxidW07XHJcblxyXG4gIHJldHVybiAoXHJcbiAgICBpbmNsdWRlc01hdGNoKHJvdXRlLm1hdGNoPy5hbGJ1bSwgYWxidW0pIHx8XHJcbiAgICBpbmNsdWRlc01hdGNoKHJvdXRlLm1hdGNoPy5jYXRlZ29yeSwgY2F0ZWdvcnkpXHJcbiAgKTtcclxufTtcclxuXHJcbmV4cG9ydCBjb25zdCByZXNvbHZlUHVibGlzaGluZ1JvdXRlID0gKHsgY29uZmlnLCBtZXRhZGF0YSB9KSA9PiB7XHJcbiAgY29uc3QgYWxidW0gPSBtZXRhZGF0YS5hbGJ1bSA/PyBtZXRhZGF0YS5jYXRlZ29yeTtcclxuICBjb25zdCBjYXRlZ29yeSA9IG1ldGFkYXRhLmNhdGVnb3J5ID8/IG1ldGFkYXRhLmFsYnVtO1xyXG4gIGNvbnN0IHllYXIgPSBTdHJpbmcobWV0YWRhdGEueWVhciA/PyBcIlwiKTtcclxuXHJcbiAgY29uc3Qgc3BlY2lhbFJvdXRlID0gY29uZmlnLnNwZWNpYWxSb3V0ZXM/LmZpbmQoKHJvdXRlKSA9PiByb3V0ZU1hdGNoZXMocm91dGUsIHsgYWxidW0sIGNhdGVnb3J5IH0pKTtcclxuICBpZiAoc3BlY2lhbFJvdXRlKSB7XHJcbiAgICByZXR1cm4ge1xyXG4gICAgICByb3V0ZUlkOiBzcGVjaWFsUm91dGUuaWQsXHJcbiAgICAgIGZlZWRVcmw6IHNwZWNpYWxSb3V0ZS5mZWVkVXJsLFxyXG4gICAgICBhcnR3b3JrOiBzcGVjaWFsUm91dGUuYXJ0d29yayA/PyBjb25maWcuYXJ0d29yaz8uZmFsbGJhY2ssXHJcbiAgICAgIG1hdGNoZWRCeTogXCJzcGVjaWFsUm91dGVcIixcclxuICAgIH07XHJcbiAgfVxyXG5cclxuICBjb25zdCB5ZWFyQmFzZWRSb3V0ZSA9IGNvbmZpZy55ZWFyQmFzZWRGZWVkcz8uZmluZCgocm91dGUpID0+XHJcbiAgICBub3JtYWxpemVWYWx1ZShyb3V0ZS5hbGJ1bSkgPT09IG5vcm1hbGl6ZVZhbHVlKGFsYnVtKSB8fFxyXG4gICAgbm9ybWFsaXplVmFsdWUocm91dGUuY2F0ZWdvcnkpID09PSBub3JtYWxpemVWYWx1ZShjYXRlZ29yeSksXHJcbiAgKTtcclxuXHJcbiAgaWYgKHllYXJCYXNlZFJvdXRlKSB7XHJcbiAgICBjb25zdCB5ZWFyRmVlZFVybCA9IHllYXJCYXNlZFJvdXRlLmZlZWRzPy5beWVhcl07XHJcbiAgICBpZiAoIXllYXJGZWVkVXJsKSB7XHJcbiAgICAgIHRocm93IG5ldyBFcnJvcihgTm8geWVhci1iYXNlZCBDYXB0aXZhdGUgZmVlZCBjb25maWd1cmVkIGZvciAke2FsYnVtIHx8IGNhdGVnb3J5fSAke3llYXJ9LmApO1xyXG4gICAgfVxyXG5cclxuICAgIHJldHVybiB7XHJcbiAgICAgIHJvdXRlSWQ6IGAke3llYXJCYXNlZFJvdXRlLmdyb3VwfS0ke3llYXJ9YCxcclxuICAgICAgZmVlZFVybDogeWVhckZlZWRVcmwsXHJcbiAgICAgIGFydHdvcms6IHllYXJCYXNlZFJvdXRlLmFydHdvcmsgPz8gY29uZmlnLmFydHdvcms/LmZhbGxiYWNrLFxyXG4gICAgICBtYXRjaGVkQnk6IFwieWVhckJhc2VkRmVlZFwiLFxyXG4gICAgfTtcclxuICB9XHJcblxyXG4gIGNvbnN0IGZlZWRSb3V0ZSA9IGNvbmZpZy5mZWVkcz8uZmluZCgocm91dGUpID0+IHJvdXRlTWF0Y2hlcyhyb3V0ZSwgeyBhbGJ1bSwgY2F0ZWdvcnkgfSkpO1xyXG4gIGlmIChmZWVkUm91dGUpIHtcclxuICAgIHJldHVybiB7XHJcbiAgICAgIHJvdXRlSWQ6IGZlZWRSb3V0ZS5pZCxcclxuICAgICAgZmVlZFVybDogZmVlZFJvdXRlLmZlZWRVcmwsXHJcbiAgICAgIGFydHdvcms6IGZlZWRSb3V0ZS5hcnR3b3JrID8/IGNvbmZpZy5hcnR3b3JrPy5mYWxsYmFjayxcclxuICAgICAgbWF0Y2hlZEJ5OiBcImZlZWRcIixcclxuICAgIH07XHJcbiAgfVxyXG5cclxuICB0aHJvdyBuZXcgRXJyb3IoYE5vIENhcHRpdmF0ZSBmZWVkIG1hcHBpbmcgZm91bmQgZm9yIGFsYnVtIFwiJHthbGJ1bX1cIiBhbmQgY2F0ZWdvcnkgXCIke2NhdGVnb3J5fVwiLmApO1xyXG59O1xyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXGRyb3Bib3gtdXBsb2FkLXNlcnZpY2UuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9kcm9wYm94LXVwbG9hZC1zZXJ2aWNlLmpzXCI7LyoqXHJcbiAqIERyb3Bib3ggVXBsb2FkIFNlcnZpY2VcclxuICogSGFuZGxlcyB1cGxvYWRpbmcgYXVkaW8gZmlsZXMgdG8gRHJvcGJveCBjbG91ZCBzdG9yYWdlXHJcbiAqL1xyXG5cclxuaW1wb3J0IGZzIGZyb20gJ2ZzL3Byb21pc2VzJztcclxuaW1wb3J0IHBhdGggZnJvbSAncGF0aCc7XHJcbmltcG9ydCB7IEFVRElPX0ZFVENIX1RJTUVPVVRfTVMsIGZldGNoV2l0aFRpbWVvdXQgfSBmcm9tICcuL2h0dHAuanMnO1xyXG5cclxuY29uc3QgRFJPUEJPWF9VUExPQURfVVJMID0gJ2h0dHBzOi8vY29udGVudC5kcm9wYm94YXBpLmNvbS8yL2ZpbGVzL3VwbG9hZCc7XHJcbmNvbnN0IERST1BCT1hfU0hBUkVfVVJMID0gJ2h0dHBzOi8vYXBpLmRyb3Bib3hhcGkuY29tLzIvc2hhcmluZy9jcmVhdGVfc2hhcmVkX2xpbmtfd2l0aF9zZXR0aW5ncyc7XHJcbmNvbnN0IERST1BCT1hfQUNDT1VOVF9VUkwgPSAnaHR0cHM6Ly9hcGkuZHJvcGJveGFwaS5jb20vMi91c2Vycy9nZXRfY3VycmVudF9hY2NvdW50JztcclxuY29uc3QgRFJPUEJPWF9DUkVBVEVfRk9MREVSX1VSTCA9ICdodHRwczovL2FwaS5kcm9wYm94YXBpLmNvbS8yL2ZpbGVzL2NyZWF0ZV9mb2xkZXJfdjInO1xyXG5jb25zdCBEUk9QQk9YX0dFVF9NRVRBREFUQV9VUkwgPSAnaHR0cHM6Ly9hcGkuZHJvcGJveGFwaS5jb20vMi9maWxlcy9nZXRfbWV0YWRhdGEnO1xyXG5cclxuYXN5bmMgZnVuY3Rpb24gZW5zdXJlRHJvcGJveEZvbGRlcih7IGFjY2Vzc1Rva2VuLCB0YXJnZXRGb2xkZXIgfSkge1xyXG4gIGlmICghdGFyZ2V0Rm9sZGVyIHx8IHRhcmdldEZvbGRlciA9PT0gXCIvXCIpIHtcclxuICAgIHJldHVybjtcclxuICB9XHJcblxyXG4gIGNvbnN0IG1ldGFkYXRhUmVzcG9uc2UgPSBhd2FpdCBmZXRjaFdpdGhUaW1lb3V0KERST1BCT1hfR0VUX01FVEFEQVRBX1VSTCwge1xyXG4gICAgbWV0aG9kOiAnUE9TVCcsXHJcbiAgICBoZWFkZXJzOiB7XHJcbiAgICAgICdBdXRob3JpemF0aW9uJzogYEJlYXJlciAke2FjY2Vzc1Rva2VufWAsXHJcbiAgICAgICdDb250ZW50LVR5cGUnOiAnYXBwbGljYXRpb24vanNvbicsXHJcbiAgICB9LFxyXG4gICAgYm9keTogSlNPTi5zdHJpbmdpZnkoe1xyXG4gICAgICBwYXRoOiB0YXJnZXRGb2xkZXIsXHJcbiAgICB9KSxcclxuICB9KTtcclxuXHJcbiAgaWYgKG1ldGFkYXRhUmVzcG9uc2Uub2spIHtcclxuICAgIHJldHVybjtcclxuICB9XHJcblxyXG4gIGlmIChtZXRhZGF0YVJlc3BvbnNlLnN0YXR1cyAhPT0gNDA5KSB7XHJcbiAgICBjb25zdCBtZXRhZGF0YUVycm9yID0gYXdhaXQgbWV0YWRhdGFSZXNwb25zZS50ZXh0KCk7XHJcbiAgICB0aHJvdyBuZXcgRXJyb3IoYERyb3Bib3ggZm9sZGVyIGxvb2t1cCBmYWlsZWQgKCR7bWV0YWRhdGFSZXNwb25zZS5zdGF0dXN9KTogJHttZXRhZGF0YUVycm9yfWApO1xyXG4gIH1cclxuXHJcbiAgY29uc3QgY3JlYXRlRm9sZGVyUmVzcG9uc2UgPSBhd2FpdCBmZXRjaFdpdGhUaW1lb3V0KERST1BCT1hfQ1JFQVRFX0ZPTERFUl9VUkwsIHtcclxuICAgIG1ldGhvZDogJ1BPU1QnLFxyXG4gICAgaGVhZGVyczoge1xyXG4gICAgICAnQXV0aG9yaXphdGlvbic6IGBCZWFyZXIgJHthY2Nlc3NUb2tlbn1gLFxyXG4gICAgICAnQ29udGVudC1UeXBlJzogJ2FwcGxpY2F0aW9uL2pzb24nLFxyXG4gICAgfSxcclxuICAgIGJvZHk6IEpTT04uc3RyaW5naWZ5KHtcclxuICAgICAgcGF0aDogdGFyZ2V0Rm9sZGVyLFxyXG4gICAgICBhdXRvcmVuYW1lOiBmYWxzZSxcclxuICAgIH0pLFxyXG4gIH0pO1xyXG5cclxuICBpZiAoIWNyZWF0ZUZvbGRlclJlc3BvbnNlLm9rKSB7XHJcbiAgICBjb25zdCBjcmVhdGVGb2xkZXJFcnJvciA9IGF3YWl0IGNyZWF0ZUZvbGRlclJlc3BvbnNlLnRleHQoKTtcclxuICAgIHRocm93IG5ldyBFcnJvcihgRHJvcGJveCBmb2xkZXIgY3JlYXRpb24gZmFpbGVkICgke2NyZWF0ZUZvbGRlclJlc3BvbnNlLnN0YXR1c30pOiAke2NyZWF0ZUZvbGRlckVycm9yfWApO1xyXG4gIH1cclxufVxyXG5cclxuLyoqXHJcbiAqIFVwbG9hZCBhIGZpbGUgdG8gRHJvcGJveFxyXG4gKi9cclxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHVwbG9hZFRvRHJvcGJveCh7IGF1ZGlvRmlsZVBhdGgsIGFjY2Vzc1Rva2VuLCB0YXJnZXRGb2xkZXIsIGZpbGVOYW1lIH0pIHtcclxuICB0cnkge1xyXG4gICAgY29uc29sZS5sb2coYFtEcm9wYm94IFVwbG9hZF0gU3RhcnRpbmcgdXBsb2FkOiAke2ZpbGVOYW1lfWApO1xyXG5cclxuICAgIGNvbnN0IGZpbGVCdWZmZXIgPSBhd2FpdCBmcy5yZWFkRmlsZShhdWRpb0ZpbGVQYXRoKTtcclxuICAgIGNvbnN0IGZpbGVTaXplID0gZmlsZUJ1ZmZlci5sZW5ndGg7XHJcbiAgICBjb25zdCBkcm9wYm94UGF0aCA9IGAke3RhcmdldEZvbGRlcn0vJHtmaWxlTmFtZX1gLnJlcGxhY2UoL1xcLysvZywgJy8nKTtcclxuXHJcbiAgICBjb25zb2xlLmxvZyhgW0Ryb3Bib3ggVXBsb2FkXSBGaWxlIHNpemU6ICR7KGZpbGVTaXplIC8gMTAyNCAvIDEwMjQpLnRvRml4ZWQoMil9IE1CYCk7XHJcbiAgICBjb25zb2xlLmxvZyhgW0Ryb3Bib3ggVXBsb2FkXSBUYXJnZXQgcGF0aDogJHtkcm9wYm94UGF0aH1gKTtcclxuXHJcbiAgICBhd2FpdCBlbnN1cmVEcm9wYm94Rm9sZGVyKHsgYWNjZXNzVG9rZW4sIHRhcmdldEZvbGRlciB9KTtcclxuXHJcbiAgICAvLyBVcGxvYWQgZmlsZVxyXG4gICAgY29uc3QgdXBsb2FkUmVzcG9uc2UgPSBhd2FpdCBmZXRjaFdpdGhUaW1lb3V0KFxyXG4gICAgICBEUk9QQk9YX1VQTE9BRF9VUkwsXHJcbiAgICAgIHtcclxuICAgICAgICBtZXRob2Q6ICdQT1NUJyxcclxuICAgICAgICBoZWFkZXJzOiB7XHJcbiAgICAgICAgICAnQXV0aG9yaXphdGlvbic6IGBCZWFyZXIgJHthY2Nlc3NUb2tlbn1gLFxyXG4gICAgICAgICAgJ0Ryb3Bib3gtQVBJLUFyZyc6IEpTT04uc3RyaW5naWZ5KHtcclxuICAgICAgICAgICAgcGF0aDogZHJvcGJveFBhdGgsXHJcbiAgICAgICAgICAgIG1vZGU6ICdhZGQnLFxyXG4gICAgICAgICAgICBhdXRvcmVuYW1lOiB0cnVlLFxyXG4gICAgICAgICAgICBtdXRlOiBmYWxzZSxcclxuICAgICAgICAgIH0pLFxyXG4gICAgICAgICAgJ0NvbnRlbnQtVHlwZSc6ICdhcHBsaWNhdGlvbi9vY3RldC1zdHJlYW0nLFxyXG4gICAgICAgIH0sXHJcbiAgICAgICAgYm9keTogZmlsZUJ1ZmZlcixcclxuICAgICAgfSxcclxuICAgICAgQVVESU9fRkVUQ0hfVElNRU9VVF9NUyxcclxuICAgICk7XHJcblxyXG4gICAgaWYgKCF1cGxvYWRSZXNwb25zZS5vaykge1xyXG4gICAgICBjb25zdCBlcnJvckJvZHkgPSBhd2FpdCB1cGxvYWRSZXNwb25zZS50ZXh0KCk7XHJcbiAgICAgIHRocm93IG5ldyBFcnJvcihgRHJvcGJveCB1cGxvYWQgZmFpbGVkICgke3VwbG9hZFJlc3BvbnNlLnN0YXR1c30pOiAke2Vycm9yQm9keX1gKTtcclxuICAgIH1cclxuXHJcbiAgICBjb25zdCB1cGxvYWRSZXN1bHQgPSBhd2FpdCB1cGxvYWRSZXNwb25zZS5qc29uKCk7XHJcbiAgICBjb25zb2xlLmxvZygnW0Ryb3Bib3ggVXBsb2FkXSBVcGxvYWQgY29tcGxldGUnKTtcclxuXHJcbiAgICAvLyBDcmVhdGUgc2hhcmVkIGxpbmtcclxuICAgIGxldCBmaWxlU2hhcmVMaW5rID0gbnVsbDtcclxuICAgIHRyeSB7XHJcbiAgICAgIGNvbnN0IHNoYXJlUmVzcG9uc2UgPSBhd2FpdCBmZXRjaFdpdGhUaW1lb3V0KERST1BCT1hfU0hBUkVfVVJMLCB7XHJcbiAgICAgICAgbWV0aG9kOiAnUE9TVCcsXHJcbiAgICAgICAgaGVhZGVyczoge1xyXG4gICAgICAgICAgJ0F1dGhvcml6YXRpb24nOiBgQmVhcmVyICR7YWNjZXNzVG9rZW59YCxcclxuICAgICAgICAgICdDb250ZW50LVR5cGUnOiAnYXBwbGljYXRpb24vanNvbicsXHJcbiAgICAgICAgfSxcclxuICAgICAgICBib2R5OiBKU09OLnN0cmluZ2lmeSh7XHJcbiAgICAgICAgICBwYXRoOiB1cGxvYWRSZXN1bHQucGF0aF9kaXNwbGF5LFxyXG4gICAgICAgICAgc2V0dGluZ3M6IHsgcmVxdWVzdGVkX3Zpc2liaWxpdHk6ICdwdWJsaWMnIH0sXHJcbiAgICAgICAgfSksXHJcbiAgICAgIH0pO1xyXG5cclxuICAgICAgaWYgKHNoYXJlUmVzcG9uc2Uub2spIHtcclxuICAgICAgICBjb25zdCBzaGFyZVJlc3VsdCA9IGF3YWl0IHNoYXJlUmVzcG9uc2UuanNvbigpO1xyXG4gICAgICAgIGZpbGVTaGFyZUxpbmsgPSBzaGFyZVJlc3VsdC51cmw7XHJcbiAgICAgIH1cclxuICAgIH0gY2F0Y2ggKGVycikge1xyXG4gICAgICBjb25zb2xlLndhcm4oJ1tEcm9wYm94IFVwbG9hZF0gQ291bGQgbm90IGNyZWF0ZSBzaGFyZWQgbGluazonLCBlcnIubWVzc2FnZSk7XHJcbiAgICB9XHJcblxyXG4gICAgcmV0dXJuIHtcclxuICAgICAgc3VjY2VzczogdHJ1ZSxcclxuICAgICAgZmlsZU5hbWU6IHVwbG9hZFJlc3VsdC5uYW1lLFxyXG4gICAgICBmaWxlU2l6ZTogdXBsb2FkUmVzdWx0LnNpemUsXHJcbiAgICAgIGZpbGVTaGFyZUxpbmssXHJcbiAgICAgIGZvbGRlclNoYXJlTGluazogbnVsbCxcclxuICAgICAgdXBsb2FkZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpLFxyXG4gICAgICB0YXJnZXRGb2xkZXIsXHJcbiAgICAgIGxvY2F0aW9uVmVyaWZpZWQ6IHRydWUsXHJcbiAgICB9O1xyXG4gIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICBjb25zb2xlLmVycm9yKCdbRHJvcGJveCBVcGxvYWRdIEVycm9yOicsIGVycm9yKTtcclxuICAgIHRocm93IG5ldyBFcnJvcihgRHJvcGJveCB1cGxvYWQgZmFpbGVkOiAke2Vycm9yLm1lc3NhZ2V9YCk7XHJcbiAgfVxyXG59XHJcblxyXG4vKipcclxuICogVGVzdCBEcm9wYm94IGNyZWRlbnRpYWxzXHJcbiAqL1xyXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gdGVzdERyb3Bib3hDcmVkZW50aWFscyhhY2Nlc3NUb2tlbikge1xyXG4gIHRyeSB7XHJcbiAgICBjb25zdCByZXNwb25zZSA9IGF3YWl0IGZldGNoV2l0aFRpbWVvdXQoRFJPUEJPWF9BQ0NPVU5UX1VSTCwge1xyXG4gICAgICBtZXRob2Q6ICdQT1NUJyxcclxuICAgICAgaGVhZGVyczoge1xyXG4gICAgICAgICdBdXRob3JpemF0aW9uJzogYEJlYXJlciAke2FjY2Vzc1Rva2VufWAsXHJcbiAgICAgIH0sXHJcbiAgICB9KTtcclxuXHJcbiAgICBpZiAoIXJlc3BvbnNlLm9rKSB7XHJcbiAgICAgIGNvbnN0IGVycm9yQm9keSA9IGF3YWl0IHJlc3BvbnNlLnRleHQoKTtcclxuICAgICAgdGhyb3cgbmV3IEVycm9yKGBBdXRoZW50aWNhdGlvbiBmYWlsZWQgKCR7cmVzcG9uc2Uuc3RhdHVzfSk6ICR7ZXJyb3JCb2R5fWApO1xyXG4gICAgfVxyXG5cclxuICAgIGNvbnN0IGFjY291bnQgPSBhd2FpdCByZXNwb25zZS5qc29uKCk7XHJcblxyXG4gICAgcmV0dXJuIHtcclxuICAgICAgc3VjY2VzczogdHJ1ZSxcclxuICAgICAgbWVzc2FnZTogJ0Ryb3Bib3ggY3JlZGVudGlhbHMgYXJlIHZhbGlkJyxcclxuICAgICAgYWNjb3VudEluZm86IHtcclxuICAgICAgICBlbWFpbDogYWNjb3VudC5lbWFpbCxcclxuICAgICAgICBuYW1lOiBhY2NvdW50Lm5hbWU/LmRpc3BsYXlfbmFtZSB8fCAnVW5rbm93bicsXHJcbiAgICAgICAgYXZhaWxhYmxlOiB0cnVlLFxyXG4gICAgICB9LFxyXG4gICAgfTtcclxuICB9IGNhdGNoIChlcnJvcikge1xyXG4gICAgcmV0dXJuIHtcclxuICAgICAgc3VjY2VzczogZmFsc2UsXHJcbiAgICAgIG1lc3NhZ2U6IGBEcm9wYm94IGF1dGhlbnRpY2F0aW9uIGZhaWxlZDogJHtlcnJvci5tZXNzYWdlfWAsXHJcbiAgICB9O1xyXG4gIH1cclxufVxyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXGF1ZGlvLW91dHB1dC1jb25maWcuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9hdWRpby1vdXRwdXQtY29uZmlnLmpzXCI7LyoqIFRhcmdldCBNUDMgZm9ybWF0IGZvciBkb3dubG9hZHMgYW5kIHB1Ymxpc2hpbmcuICovXHJcbmV4cG9ydCBjb25zdCBBVURJT19PVVRQVVRfQklUUkFURV9LQlBTID0gNjQ7XHJcbmV4cG9ydCBjb25zdCBBVURJT19PVVRQVVRfU0FNUExFX1JBVEUgPSA0NDEwMDtcclxuZXhwb3J0IGNvbnN0IEFVRElPX09VVFBVVF9DSEFOTkVMUyA9IDI7XHJcblxyXG5leHBvcnQgY29uc3QgQVVESU9fT1VUUFVUX0xBQkVMID0gYCR7QVVESU9fT1VUUFVUX0JJVFJBVEVfS0JQU31rYnBzIHN0ZXJlbyBAICR7QVVESU9fT1VUUFVUX1NBTVBMRV9SQVRFfUh6YDtcclxuIiwgImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclxcXFxlbWJlZC1tZXRhZGF0YS1zZXJ2aWNlLmpzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9zaW10ZS9Eb2N1bWVudHMvR2l0a3Jha2VuL0MvaGlsYWwtdXBkYXRlcy93b3JrZXIvZW1iZWQtbWV0YWRhdGEtc2VydmljZS5qc1wiO2ltcG9ydCBOb2RlSUQzIGZyb20gJ25vZGUtaWQzJztcclxuaW1wb3J0IHNoYXJwIGZyb20gJ3NoYXJwJztcclxuaW1wb3J0IHsgcGFyc2VCdWZmZXIgfSBmcm9tICdtdXNpYy1tZXRhZGF0YSc7XHJcbmltcG9ydCB7IHN0cmlwQWxsSWQzVGFncyB9IGZyb20gJy4vc3RyaXAtaWQzLXRhZ3MuanMnO1xyXG5cclxuLyoqXHJcbiAqIERldGVjdHMgdGhlIGFjdHVhbCBiaXRyYXRlIG9mIGFuIE1QMyBhdWRpbyBmaWxlXHJcbiAqIEBwYXJhbSB7QnVmZmVyfSBhdWRpb0J1ZmZlciAtIFRoZSBhdWRpbyBmaWxlIGJ1ZmZlclxyXG4gKiBAcmV0dXJucyB7UHJvbWlzZTxudW1iZXI+fSAtIEJpdHJhdGUgaW4ga2Jwc1xyXG4gKi9cclxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRldGVjdEF1ZGlvQml0cmF0ZShhdWRpb0J1ZmZlcikge1xyXG4gIHRyeSB7XHJcbiAgICBjb25zdCBtZXRhZGF0YSA9IGF3YWl0IHBhcnNlQnVmZmVyKGF1ZGlvQnVmZmVyLCAnYXVkaW8vbXBlZycpO1xyXG4gICAgY29uc3QgYml0cmF0ZSA9IG1ldGFkYXRhLmZvcm1hdC5iaXRyYXRlO1xyXG4gICAgXHJcbiAgICBpZiAoYml0cmF0ZSkge1xyXG4gICAgICAvLyBDb252ZXJ0IGZyb20gYnBzIHRvIGticHMgYW5kIHJvdW5kXHJcbiAgICAgIHJldHVybiBNYXRoLnJvdW5kKGJpdHJhdGUgLyAxMDAwKTtcclxuICAgIH1cclxuICAgIFxyXG4gICAgcmV0dXJuIG51bGw7XHJcbiAgfSBjYXRjaCAoZXJyb3IpIHtcclxuICAgIGNvbnNvbGUud2FybignRmFpbGVkIHRvIGRldGVjdCBhdWRpbyBiaXRyYXRlOicsIGVycm9yKTtcclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxufVxyXG5cclxuLyoqXHJcbiAqIEVtYmVkcyBJRDMgbWV0YWRhdGEgYW5kIGFydHdvcmsgaW50byBhbiBNUDMgYXVkaW8gZmlsZVxyXG4gKiBAcGFyYW0ge0J1ZmZlcn0gYXVkaW9CdWZmZXIgLSBUaGUgb3JpZ2luYWwgYXVkaW8gZmlsZSBidWZmZXJcclxuICogQHBhcmFtIHtPYmplY3R9IG1ldGFkYXRhIC0gTWV0YWRhdGEgdG8gZW1iZWRcclxuICogQHBhcmFtIHtCdWZmZXJ9IFthcnR3b3JrQnVmZmVyXSAtIE9wdGlvbmFsIGFydHdvcmsgaW1hZ2UgYnVmZmVyXHJcbiAqIEByZXR1cm5zIHtQcm9taXNlPE9iamVjdD59IC0gT2JqZWN0IHdpdGggdGFnZ2VkIGF1ZGlvIGJ1ZmZlciBhbmQgZGV0ZWN0ZWQgYml0cmF0ZVxyXG4gKi9cclxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGVtYmVkTWV0YWRhdGFJbnRvQXVkaW8oYXVkaW9CdWZmZXIsIG1ldGFkYXRhLCBhcnR3b3JrQnVmZmVyKSB7XHJcbiAgdHJ5IHtcclxuICAgIC8vIERldGVjdCBhY3R1YWwgYml0cmF0ZSBiZWZvcmUgbW9kaWZ5aW5nIHRoZSBmaWxlXHJcbiAgICBjb25zdCBkZXRlY3RlZEJpdHJhdGUgPSBhd2FpdCBkZXRlY3RBdWRpb0JpdHJhdGUoYXVkaW9CdWZmZXIpO1xyXG4gICAgXHJcbiAgICAvLyBQcmVwYXJlIElEMyB0YWdzXHJcbiAgICBjb25zdCB0YWdzID0ge1xyXG4gICAgICB0aXRsZTogbWV0YWRhdGEudGl0bGUgfHwgJ1Vua25vd24gVGl0bGUnLFxyXG4gICAgICBhcnRpc3Q6IG1ldGFkYXRhLmFydGlzdCB8fCAnVW5rbm93biBBcnRpc3QnLFxyXG4gICAgICBhbGJ1bTogbWV0YWRhdGEuYWxidW0gfHwgJ1Vua25vd24gQWxidW0nLFxyXG4gICAgICB5ZWFyOiBtZXRhZGF0YS55ZWFyIHx8IG5ldyBEYXRlKCkuZ2V0RnVsbFllYXIoKS50b1N0cmluZygpLFxyXG4gICAgICBnZW5yZTogbWV0YWRhdGEuZ2VucmUgfHwgJ0xlY3R1cmUnLFxyXG4gICAgICBjb21tZW50OiB7XHJcbiAgICAgICAgbGFuZ3VhZ2U6ICdlbmcnLFxyXG4gICAgICAgIHRleHQ6IG1ldGFkYXRhLmNhdGVnb3J5ID8gYENhdGVnb3J5OiAke21ldGFkYXRhLmNhdGVnb3J5fWAgOiAnJyxcclxuICAgICAgfSxcclxuICAgIH07XHJcblxyXG4gICAgLy8gSWYgYXJ0d29yayBpcyBwcm92aWRlZCwgY29udmVydCBpdCB0byBKUEVHIGFuZCBlbWJlZCBpdFxyXG4gICAgaWYgKGFydHdvcmtCdWZmZXIpIHtcclxuICAgICAgdHJ5IHtcclxuICAgICAgICAvLyBDb252ZXJ0IGFydHdvcmsgdG8gSlBFRyBmb3JtYXQgKElEM3YyIHByZWZlcnMgSlBFRylcclxuICAgICAgICBjb25zdCBqcGVnQnVmZmVyID0gYXdhaXQgc2hhcnAoYXJ0d29ya0J1ZmZlcilcclxuICAgICAgICAgIC5yZXNpemUoNjAwLCA2MDAsIHsgZml0OiAnY292ZXInIH0pXHJcbiAgICAgICAgICAuanBlZyh7IHF1YWxpdHk6IDkwIH0pXHJcbiAgICAgICAgICAudG9CdWZmZXIoKTtcclxuXHJcbiAgICAgICAgdGFncy5pbWFnZSA9IHtcclxuICAgICAgICAgIG1pbWU6ICdpbWFnZS9qcGVnJyxcclxuICAgICAgICAgIHR5cGU6IHtcclxuICAgICAgICAgICAgaWQ6IDMsIC8vIEZyb250IGNvdmVyXHJcbiAgICAgICAgICAgIG5hbWU6ICdmcm9udCBjb3ZlcicsXHJcbiAgICAgICAgICB9LFxyXG4gICAgICAgICAgZGVzY3JpcHRpb246ICdDb3ZlcicsXHJcbiAgICAgICAgICBpbWFnZUJ1ZmZlcjoganBlZ0J1ZmZlcixcclxuICAgICAgICB9O1xyXG4gICAgICB9IGNhdGNoIChhcnR3b3JrRXJyb3IpIHtcclxuICAgICAgICBjb25zb2xlLndhcm4oJ0ZhaWxlZCB0byBwcm9jZXNzIGFydHdvcms6JywgYXJ0d29ya0Vycm9yKTtcclxuICAgICAgICAvLyBDb250aW51ZSB3aXRob3V0IGFydHdvcmsgaWYgcHJvY2Vzc2luZyBmYWlsc1xyXG4gICAgICB9XHJcbiAgICB9XHJcblxyXG4gICAgLy8gV3JpdGUgSUQzIHRhZ3MgdG8gdGhlIGF1ZGlvIGJ1ZmZlclxyXG4gICAgaWYgKCFhdWRpb0J1ZmZlciB8fCBhdWRpb0J1ZmZlci5sZW5ndGggPCAyNTYpIHtcclxuICAgICAgdGhyb3cgbmV3IEVycm9yKFwiQXVkaW8gZmlsZSBpcyBlbXB0eSBvciB0b28gc21hbGwgdG8gdGFnLlwiKTtcclxuICAgIH1cclxuXHJcbiAgICBjb25zdCBjbGVhbkF1ZGlvQnVmZmVyID0gc3RyaXBBbGxJZDNUYWdzKGF1ZGlvQnVmZmVyKTtcclxuICAgIGNvbnN0IHRhZ2dlZEF1ZGlvQnVmZmVyID0gTm9kZUlEMy53cml0ZSh0YWdzLCBjbGVhbkF1ZGlvQnVmZmVyKTtcclxuXHJcbiAgICBpZiAoIUJ1ZmZlci5pc0J1ZmZlcih0YWdnZWRBdWRpb0J1ZmZlcikpIHtcclxuICAgICAgdGhyb3cgdGFnZ2VkQXVkaW9CdWZmZXIgaW5zdGFuY2VvZiBFcnJvclxyXG4gICAgICAgID8gdGFnZ2VkQXVkaW9CdWZmZXJcclxuICAgICAgICA6IG5ldyBFcnJvcihcIkZhaWxlZCB0byB3cml0ZSBJRDMgdGFncyB0byBhdWRpbyBmaWxlXCIpO1xyXG4gICAgfVxyXG5cclxuICAgIHJldHVybiB7XHJcbiAgICAgIGF1ZGlvQnVmZmVyOiB0YWdnZWRBdWRpb0J1ZmZlcixcclxuICAgICAgYml0cmF0ZTogZGV0ZWN0ZWRCaXRyYXRlLFxyXG4gICAgfTtcclxuICB9IGNhdGNoIChlcnJvcikge1xyXG4gICAgY29uc29sZS5lcnJvcignRXJyb3IgZW1iZWRkaW5nIG1ldGFkYXRhOicsIGVycm9yKTtcclxuICAgIHRocm93IG5ldyBFcnJvcihgRmFpbGVkIHRvIGVtYmVkIG1ldGFkYXRhOiAke2Vycm9yLm1lc3NhZ2V9YCk7XHJcbiAgfVxyXG59XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcc3RyaXAtaWQzLXRhZ3MuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9zdHJpcC1pZDMtdGFncy5qc1wiO2NvbnN0IElEM1YyX0hFQURFUl9TSVpFID0gMTA7XHJcblxyXG5jb25zdCBkZWNvZGVTeW5jc2FmZVNpemUgPSAoYnl0ZXMpID0+XHJcbiAgKChieXRlc1swXSAmIDB4N2YpIDw8IDIxKSB8ICgoYnl0ZXNbMV0gJiAweDdmKSA8PCAxNCkgfCAoKGJ5dGVzWzJdICYgMHg3ZikgPDwgNykgfCAoYnl0ZXNbM10gJiAweDdmKTtcclxuXHJcbi8qKlxyXG4gKiBSZW1vdmUgSUQzdjIgdGFnIGJsb2NrcyBmcm9tIHRoZSBzdGFydCBvZiBhbiBNUDMgYnVmZmVyIChtYXkgcmVwZWF0KS5cclxuICogQHBhcmFtIHtCdWZmZXJ9IGJ1ZmZlclxyXG4gKiBAcmV0dXJucyB7QnVmZmVyfVxyXG4gKi9cclxuZXhwb3J0IGNvbnN0IHN0cmlwTGVhZGluZ0lkM3YyID0gKGJ1ZmZlcikgPT4ge1xyXG4gIGxldCByZXN1bHQgPSBidWZmZXI7XHJcblxyXG4gIHdoaWxlIChyZXN1bHQubGVuZ3RoID49IElEM1YyX0hFQURFUl9TSVpFICYmIHJlc3VsdC5zdWJhcnJheSgwLCAzKS50b1N0cmluZyhcImFzY2lpXCIpID09PSBcIklEM1wiKSB7XHJcbiAgICBjb25zdCB0YWdTaXplID0gZGVjb2RlU3luY3NhZmVTaXplKHJlc3VsdC5zdWJhcnJheSg2LCAxMCkpO1xyXG4gICAgY29uc3QgdG90YWxTaXplID0gSUQzVjJfSEVBREVSX1NJWkUgKyB0YWdTaXplO1xyXG5cclxuICAgIGlmICghTnVtYmVyLmlzRmluaXRlKHRhZ1NpemUpIHx8IHRvdGFsU2l6ZSA8PSAwIHx8IHRvdGFsU2l6ZSA+IHJlc3VsdC5sZW5ndGgpIHtcclxuICAgICAgYnJlYWs7XHJcbiAgICB9XHJcblxyXG4gICAgcmVzdWx0ID0gcmVzdWx0LnN1YmFycmF5KHRvdGFsU2l6ZSk7XHJcbiAgfVxyXG5cclxuICByZXR1cm4gcmVzdWx0O1xyXG59O1xyXG5cclxuLyoqXHJcbiAqIFJlbW92ZSBhIHRyYWlsaW5nIElEM3YxICgxMjgtYnl0ZSBcIlRBR1wiKSBmb290ZXIgaWYgcHJlc2VudC5cclxuICogQHBhcmFtIHtCdWZmZXJ9IGJ1ZmZlclxyXG4gKiBAcmV0dXJucyB7QnVmZmVyfVxyXG4gKi9cclxuZXhwb3J0IGNvbnN0IHN0cmlwSWQzdjFGb290ZXIgPSAoYnVmZmVyKSA9PiB7XHJcbiAgaWYgKGJ1ZmZlci5sZW5ndGggPCAxMjgpIHtcclxuICAgIHJldHVybiBidWZmZXI7XHJcbiAgfVxyXG5cclxuICBjb25zdCBmb290ZXIgPSBidWZmZXIuc3ViYXJyYXkoYnVmZmVyLmxlbmd0aCAtIDEyOCk7XHJcbiAgaWYgKGZvb3Rlci5zdWJhcnJheSgwLCAzKS50b1N0cmluZyhcImFzY2lpXCIpID09PSBcIlRBR1wiKSB7XHJcbiAgICByZXR1cm4gYnVmZmVyLnN1YmFycmF5KDAsIGJ1ZmZlci5sZW5ndGggLSAxMjgpO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIGJ1ZmZlcjtcclxufTtcclxuXHJcbi8qKiBTdHJpcCBJRDN2MiBoZWFkZXJzIGF0IHRoZSBzdGFydCBhbmQgYW55IElEM3YxIGZvb3RlciBiZWZvcmUgcmUtdGFnZ2luZy4gKi9cclxuZXhwb3J0IGNvbnN0IHN0cmlwQWxsSWQzVGFncyA9IChidWZmZXIpID0+IHN0cmlwSWQzdjFGb290ZXIoc3RyaXBMZWFkaW5nSWQzdjIoYnVmZmVyKSk7XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcdHJhbnNjb2RlLWF1ZGlvLmpzXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCA9IFwiZmlsZTovLy9DOi9Vc2Vycy9zaW10ZS9Eb2N1bWVudHMvR2l0a3Jha2VuL0MvaGlsYWwtdXBkYXRlcy93b3JrZXIvdHJhbnNjb2RlLWF1ZGlvLmpzXCI7aW1wb3J0IHsgcmFuZG9tVVVJRCB9IGZyb20gXCJub2RlOmNyeXB0b1wiO1xyXG5pbXBvcnQgZnMgZnJvbSBcIm5vZGU6ZnMvcHJvbWlzZXNcIjtcclxuaW1wb3J0IG9zIGZyb20gXCJub2RlOm9zXCI7XHJcbmltcG9ydCBwYXRoIGZyb20gXCJub2RlOnBhdGhcIjtcclxuaW1wb3J0IGZmbXBlZyBmcm9tIFwiZmx1ZW50LWZmbXBlZ1wiO1xyXG5pbXBvcnQgZmZtcGVnU3RhdGljIGZyb20gXCJmZm1wZWctc3RhdGljXCI7XHJcbmltcG9ydCB7XHJcbiAgQVVESU9fT1VUUFVUX0JJVFJBVEVfS0JQUyxcclxuICBBVURJT19PVVRQVVRfQ0hBTk5FTFMsXHJcbiAgQVVESU9fT1VUUFVUX1NBTVBMRV9SQVRFLFxyXG59IGZyb20gXCIuL2F1ZGlvLW91dHB1dC1jb25maWcuanNcIjtcclxuXHJcbmlmIChmZm1wZWdTdGF0aWMpIHtcclxuICBmZm1wZWcuc2V0RmZtcGVnUGF0aChmZm1wZWdTdGF0aWMpO1xyXG59XHJcblxyXG4vKipcclxuICogUmUtZW5jb2RlIGFuIE1QMyBidWZmZXIgdG8gNjQga2JwcyBzdGVyZW8gQCA0NC4xIGtIeiAobGlibXAzbGFtZSkuXHJcbiAqIEBwYXJhbSB7QnVmZmVyfSBhdWRpb0J1ZmZlclxyXG4gKiBAcGFyYW0ge3sgYml0cmF0ZUticHM/OiBudW1iZXI7IHNhbXBsZVJhdGU/OiBudW1iZXI7IGNoYW5uZWxzPzogbnVtYmVyIH19IFtvcHRpb25zXVxyXG4gKiBAcmV0dXJucyB7UHJvbWlzZTxCdWZmZXI+fVxyXG4gKi9cclxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHRyYW5zY29kZUF1ZGlvQnVmZmVyKFxyXG4gIGF1ZGlvQnVmZmVyLFxyXG4gIHtcclxuICAgIGJpdHJhdGVLYnBzID0gQVVESU9fT1VUUFVUX0JJVFJBVEVfS0JQUyxcclxuICAgIHNhbXBsZVJhdGUgPSBBVURJT19PVVRQVVRfU0FNUExFX1JBVEUsXHJcbiAgICBjaGFubmVscyA9IEFVRElPX09VVFBVVF9DSEFOTkVMUyxcclxuICAgIG9uUHJvZ3Jlc3MsXHJcbiAgfSA9IHt9LFxyXG4pIHtcclxuICBpZiAoIWZmbXBlZ1N0YXRpYykge1xyXG4gICAgdGhyb3cgbmV3IEVycm9yKFxyXG4gICAgICBcIkZGbXBlZyBiaW5hcnkgbm90IGZvdW5kLiBSZWluc3RhbGwgZGVwZW5kZW5jaWVzIChmZm1wZWctc3RhdGljKSBvciBpbnN0YWxsIEZGbXBlZyBvbiB5b3VyIHN5c3RlbS5cIixcclxuICAgICk7XHJcbiAgfVxyXG5cclxuICBpZiAoIWF1ZGlvQnVmZmVyIHx8IGF1ZGlvQnVmZmVyLmxlbmd0aCA8IDI1Nikge1xyXG4gICAgdGhyb3cgbmV3IEVycm9yKFwiQXVkaW8gZmlsZSBpcyBlbXB0eSBvciB0b28gc21hbGwgdG8gdHJhbnNjb2RlLlwiKTtcclxuICB9XHJcblxyXG4gIGNvbnN0IHRlbXBEaXIgPSBhd2FpdCBmcy5ta2R0ZW1wKHBhdGguam9pbihvcy50bXBkaXIoKSwgXCJoaWxhbC1hdWRpby1cIikpO1xyXG4gIGNvbnN0IGlucHV0UGF0aCA9IHBhdGguam9pbih0ZW1wRGlyLCBgJHtyYW5kb21VVUlEKCl9LWluLm1wM2ApO1xyXG4gIGNvbnN0IG91dHB1dFBhdGggPSBwYXRoLmpvaW4odGVtcERpciwgYCR7cmFuZG9tVVVJRCgpfS1vdXQubXAzYCk7XHJcblxyXG4gIHRyeSB7XHJcbiAgICBhd2FpdCBmcy53cml0ZUZpbGUoaW5wdXRQYXRoLCBhdWRpb0J1ZmZlcik7XHJcblxyXG4gICAgYXdhaXQgbmV3IFByb21pc2UoKHJlc29sdmUsIHJlamVjdCkgPT4ge1xyXG4gICAgICBmZm1wZWcoaW5wdXRQYXRoKVxyXG4gICAgICAgIC5hdWRpb0NvZGVjKFwibGlibXAzbGFtZVwiKVxyXG4gICAgICAgIC5hdWRpb0JpdHJhdGUoYCR7Yml0cmF0ZUticHN9a2ApXHJcbiAgICAgICAgLmF1ZGlvRnJlcXVlbmN5KHNhbXBsZVJhdGUpXHJcbiAgICAgICAgLmF1ZGlvQ2hhbm5lbHMoY2hhbm5lbHMpXHJcbiAgICAgICAgLmZvcm1hdChcIm1wM1wiKVxyXG4gICAgICAgIC5vdXRwdXRPcHRpb25zKFtcIi1tYXBfbWV0YWRhdGFcIiwgXCItMVwiLCBcIi13cml0ZV9pZDN2MVwiLCBcIjBcIl0pXHJcbiAgICAgICAgLm9uKFwicHJvZ3Jlc3NcIiwgKHByb2dyZXNzKSA9PiB7XHJcbiAgICAgICAgICBpZiAoIW9uUHJvZ3Jlc3MgfHwgIU51bWJlci5pc0Zpbml0ZShwcm9ncmVzcy5wZXJjZW50KSkge1xyXG4gICAgICAgICAgICByZXR1cm47XHJcbiAgICAgICAgICB9XHJcblxyXG4gICAgICAgICAgb25Qcm9ncmVzcyh7XHJcbiAgICAgICAgICAgIHN0ZXA6IFwidHJhbnNjb2RlXCIsXHJcbiAgICAgICAgICAgIHN0YXR1czogXCJhY3RpdmVcIixcclxuICAgICAgICAgICAgbWVzc2FnZTogYFRyYW5zY29kaW5nIHRvICR7Yml0cmF0ZUticHN9a2JwcyBzdGVyZW8gQCAke3NhbXBsZVJhdGV9SHpcdTIwMjYgJHtNYXRoLnJvdW5kKHByb2dyZXNzLnBlcmNlbnQpfSVgLFxyXG4gICAgICAgICAgICBwZXJjZW50OiA0NSArIE1hdGgubWluKDMwLCBwcm9ncmVzcy5wZXJjZW50ICogMC4zKSxcclxuICAgICAgICAgIH0pO1xyXG4gICAgICAgIH0pXHJcbiAgICAgICAgLm9uKFwiZW5kXCIsICgpID0+IHJlc29sdmUoKSlcclxuICAgICAgICAub24oXCJlcnJvclwiLCAoZXJyb3IpID0+IHJlamVjdChlcnJvcikpXHJcbiAgICAgICAgLnNhdmUob3V0cHV0UGF0aCk7XHJcbiAgICB9KTtcclxuXHJcbiAgICBjb25zdCBvdXRwdXRCdWZmZXIgPSBhd2FpdCBmcy5yZWFkRmlsZShvdXRwdXRQYXRoKTtcclxuXHJcbiAgICBpZiAoIW91dHB1dEJ1ZmZlciB8fCBvdXRwdXRCdWZmZXIubGVuZ3RoIDwgMjU2KSB7XHJcbiAgICAgIHRocm93IG5ldyBFcnJvcihcIlRyYW5zY29kaW5nIHByb2R1Y2VkIGFuIGVtcHR5IG91dHB1dCBmaWxlLlwiKTtcclxuICAgIH1cclxuXHJcbiAgICByZXR1cm4gb3V0cHV0QnVmZmVyO1xyXG4gIH0gZmluYWxseSB7XHJcbiAgICBhd2FpdCBmcy5ybSh0ZW1wRGlyLCB7IHJlY3Vyc2l2ZTogdHJ1ZSwgZm9yY2U6IHRydWUgfSkuY2F0Y2goKCkgPT4ge30pO1xyXG4gIH1cclxufVxyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXHByZXBhcmUtYXVkaW8tZm9yLW91dHB1dC5qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvd29ya2VyL3ByZXBhcmUtYXVkaW8tZm9yLW91dHB1dC5qc1wiO2ltcG9ydCB7IEFVRElPX09VVFBVVF9CSVRSQVRFX0tCUFMgfSBmcm9tIFwiLi9hdWRpby1vdXRwdXQtY29uZmlnLmpzXCI7XHJcbmltcG9ydCB7IGVtYmVkTWV0YWRhdGFJbnRvQXVkaW8gfSBmcm9tIFwiLi9lbWJlZC1tZXRhZGF0YS1zZXJ2aWNlLmpzXCI7XHJcbmltcG9ydCB7IHRyYW5zY29kZUF1ZGlvQnVmZmVyIH0gZnJvbSBcIi4vdHJhbnNjb2RlLWF1ZGlvLmpzXCI7XHJcblxyXG4vKipcclxuICogU3RhbmRhcmQgcGlwZWxpbmU6IHRyYW5zY29kZSBcdTIxOTIgZW1iZWQgSUQzIHRhZ3MgKyBhcnR3b3JrLlxyXG4gKiBAcGFyYW0ge0J1ZmZlcn0gYXVkaW9CdWZmZXJcclxuICogQHBhcmFtIHtPYmplY3R9IG1ldGFkYXRhXHJcbiAqIEBwYXJhbSB7QnVmZmVyfSBbYXJ0d29ya0J1ZmZlcl1cclxuICogQHBhcmFtIHt7IG9uUHJvZ3Jlc3M/OiAoZXZlbnQ6IHsgc3RlcDogc3RyaW5nOyBzdGF0dXM/OiBzdHJpbmc7IG1lc3NhZ2U/OiBzdHJpbmc7IHBlcmNlbnQ/OiBudW1iZXIgfSkgPT4gdm9pZCB9fSBbb3B0aW9uc11cclxuICovXHJcbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBwcmVwYXJlQXVkaW9Gb3JPdXRwdXQoYXVkaW9CdWZmZXIsIG1ldGFkYXRhLCBhcnR3b3JrQnVmZmVyLCB7IG9uUHJvZ3Jlc3MgfSA9IHt9KSB7XHJcbiAgb25Qcm9ncmVzcz8uKHtcclxuICAgIHN0ZXA6IFwidHJhbnNjb2RlXCIsXHJcbiAgICBzdGF0dXM6IFwiYWN0aXZlXCIsXHJcbiAgICBtZXNzYWdlOiBgVHJhbnNjb2RpbmcgdG8gJHtBVURJT19PVVRQVVRfQklUUkFURV9LQlBTfWticHMgc3RlcmVvIEAgNDQuMWtIelx1MjAyNmAsXHJcbiAgICBwZXJjZW50OiA0NSxcclxuICB9KTtcclxuXHJcbiAgY29uc3QgdHJhbnNjb2RlZEJ1ZmZlciA9IGF3YWl0IHRyYW5zY29kZUF1ZGlvQnVmZmVyKGF1ZGlvQnVmZmVyLCB7IG9uUHJvZ3Jlc3MgfSk7XHJcblxyXG4gIG9uUHJvZ3Jlc3M/Lih7XHJcbiAgICBzdGVwOiBcInRyYW5zY29kZVwiLFxyXG4gICAgc3RhdHVzOiBcImRvbmVcIixcclxuICAgIG1lc3NhZ2U6IFwiVHJhbnNjb2RlIGNvbXBsZXRlLlwiLFxyXG4gICAgcGVyY2VudDogNzUsXHJcbiAgfSk7XHJcblxyXG4gIG9uUHJvZ3Jlc3M/Lih7XHJcbiAgICBzdGVwOiBcIm1ldGFkYXRhXCIsXHJcbiAgICBzdGF0dXM6IFwiYWN0aXZlXCIsXHJcbiAgICBtZXNzYWdlOiBcIkVtYmVkZGluZyB0aXRsZSwgYXJ0aXN0LCBhbGJ1bSwgeWVhciwgZ2VucmUsIGFuZCBhcnR3b3JrIGludG8gSUQzIHRhZ3NcdTIwMjZcIixcclxuICAgIHBlcmNlbnQ6IDgwLFxyXG4gIH0pO1xyXG5cclxuICBjb25zdCByZXN1bHQgPSBhd2FpdCBlbWJlZE1ldGFkYXRhSW50b0F1ZGlvKHRyYW5zY29kZWRCdWZmZXIsIG1ldGFkYXRhLCBhcnR3b3JrQnVmZmVyKTtcclxuXHJcbiAgb25Qcm9ncmVzcz8uKHtcclxuICAgIHN0ZXA6IFwibWV0YWRhdGFcIixcclxuICAgIHN0YXR1czogXCJkb25lXCIsXHJcbiAgICBtZXNzYWdlOiBcIklEMyBtZXRhZGF0YSBhbmQgYXJ0d29yayBlbWJlZGRlZC5cIixcclxuICAgIHBlcmNlbnQ6IDkyLFxyXG4gIH0pO1xyXG5cclxuICByZXR1cm4ge1xyXG4gICAgLi4ucmVzdWx0LFxyXG4gICAgYml0cmF0ZTogQVVESU9fT1VUUFVUX0JJVFJBVEVfS0JQUyxcclxuICB9O1xyXG59XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcbG9hZC1hcnR3b3JrLWJ1ZmZlci5qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvd29ya2VyL2xvYWQtYXJ0d29yay1idWZmZXIuanNcIjtpbXBvcnQgZnMgZnJvbSBcIm5vZGU6ZnMvcHJvbWlzZXNcIjtcclxuaW1wb3J0IHBhdGggZnJvbSBcIm5vZGU6cGF0aFwiO1xyXG5pbXBvcnQgeyByZXNvbHZlRnJvbVJvb3QgfSBmcm9tIFwiLi9jYXB0aXZhdGUvc2hhcmVkLmpzXCI7XHJcbmltcG9ydCB7IHJlc29sdmVDYXRlZ29yeVRodW1ibmFpbFBhdGggfSBmcm9tIFwiLi9jYXRlZ29yeS10aHVtYm5haWwuanNcIjtcclxuXHJcbi8qKlxyXG4gKiBMb2FkIGNhdGVnb3J5IGFydHdvcmsgZnJvbSBhIHB1YmxpYyBVUkwgcGF0aCAoZS5nLiAvYXVkaW8vaUhpbGFsX3dlYnAvMDJpSGlsYWxNb3JuaW5nLndlYnApLlxyXG4gKiBGYWxscyBiYWNrIHRvIGNhdGVnb3J5L2FsYnVtIG5hbWUgd2hlbiB0aHVtYm5haWwgcGF0aCBpcyBtaXNzaW5nLlxyXG4gKiBAcGFyYW0ge3N0cmluZyB8IHVuZGVmaW5lZH0gdGh1bWJuYWlsUGF0aFxyXG4gKiBAcGFyYW0ge3sgY2F0ZWdvcnk/OiBzdHJpbmc7IGFsYnVtPzogc3RyaW5nIH19IFtvcHRpb25zXVxyXG4gKiBAcmV0dXJucyB7UHJvbWlzZTxCdWZmZXIgfCBudWxsPn1cclxuICovXHJcbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkQXJ0d29ya0J1ZmZlcih0aHVtYm5haWxQYXRoLCB7IGNhdGVnb3J5LCBhbGJ1bSB9ID0ge30pIHtcclxuICBjb25zdCByZXNvbHZlZFBhdGggPVxyXG4gICAgdGh1bWJuYWlsUGF0aCB8fCByZXNvbHZlQ2F0ZWdvcnlUaHVtYm5haWxQYXRoKGNhdGVnb3J5IHx8IGFsYnVtIHx8IFwibWlzY2VsbGFuZW91c1wiKTtcclxuXHJcbiAgaWYgKCFyZXNvbHZlZFBhdGggfHwgdHlwZW9mIHJlc29sdmVkUGF0aCAhPT0gXCJzdHJpbmdcIikge1xyXG4gICAgcmV0dXJuIG51bGw7XHJcbiAgfVxyXG5cclxuICB0cnkge1xyXG4gICAgY29uc3QgcHVibGljUm9vdCA9IHJlc29sdmVGcm9tUm9vdChcInB1YmxpY1wiKTtcclxuICAgIGNvbnN0IGFydHdvcmtQYXRoID0gcGF0aC5yZXNvbHZlKHB1YmxpY1Jvb3QsIHJlc29sdmVkUGF0aC5yZXBsYWNlKC9eXFwvLywgXCJcIikpO1xyXG4gICAgY29uc3QgcmVsYXRpdmUgPSBwYXRoLnJlbGF0aXZlKHB1YmxpY1Jvb3QsIGFydHdvcmtQYXRoKTtcclxuICAgIGlmIChyZWxhdGl2ZS5zdGFydHNXaXRoKFwiLi5cIikgfHwgcGF0aC5pc0Fic29sdXRlKHJlbGF0aXZlKSkge1xyXG4gICAgICBjb25zb2xlLndhcm4oXCJSZWZ1c2luZyB0byBsb2FkIGFydHdvcmsgb3V0c2lkZSB0aGUgcHVibGljIGRpcmVjdG9yeTpcIiwgcmVzb2x2ZWRQYXRoKTtcclxuICAgICAgcmV0dXJuIG51bGw7XHJcbiAgICB9XHJcbiAgICByZXR1cm4gYXdhaXQgZnMucmVhZEZpbGUoYXJ0d29ya1BhdGgpO1xyXG4gIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICBjb25zb2xlLndhcm4oXHJcbiAgICAgIFwiQ291bGQgbm90IGxvYWQgYXJ0d29yazpcIixcclxuICAgICAgZXJyb3IgaW5zdGFuY2VvZiBFcnJvciA/IGVycm9yLm1lc3NhZ2UgOiBTdHJpbmcoZXJyb3IpLFxyXG4gICAgKTtcclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxufVxyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXGNhdGVnb3J5LXRodW1ibmFpbC5qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvd29ya2VyL2NhdGVnb3J5LXRodW1ibmFpbC5qc1wiOy8qKiBLZWVwIGluIHN5bmMgd2l0aCBzcmMvbGliL2NvbnN0YW50cy50cyBDQVRFR09SWV9USFVNQk5BSUxfTUFQICovXHJcbmNvbnN0IENBVEVHT1JZX1RIVU1CTkFJTF9NQVAgPSB7XHJcbiAganVtdWFoOiBcIjAxaUhpbGFsSnVtdWFoLndlYnBcIixcclxuICBcIm1vcm5pbmcgcHJvZ3JhbVwiOiBcIjAyaUhpbGFsTW9ybmluZy53ZWJwXCIsXHJcbiAgbW9ybmluZzogXCIwMmlIaWxhbE1vcm5pbmcud2VicFwiLFxyXG4gIFwic3BlY2lhbCBwcm9ncmFtXCI6IFwiMDNpSGlsYWxTcGVjaWFsLndlYnBcIixcclxuICBzcGVjaWFsOiBcIjAzaUhpbGFsU3BlY2lhbC53ZWJwXCIsXHJcbiAgXCJuaWthaCBjb2xsZWN0aW9uXCI6IFwiMDRpSGlsYWxOaWthaC53ZWJwXCIsXHJcbiAgbmlrYWg6IFwiMDRpSGlsYWxOaWthaC53ZWJwXCIsXHJcbiAgc2h1Ymd1emFyaTogXCIwNWlIaWxhbFNodWJndXphcmkud2VicFwiLFxyXG4gIHJhbWFkYWFuOiBcIjA2aUhpbGFsUmFtYWRhYW4ud2VicFwiLFxyXG4gIHJhbWFkYW46IFwiMDZpSGlsYWxSYW1hZGFhbi53ZWJwXCIsXHJcbiAgdGFyYXdlZWg6IFwiMDdpSGlsYWxUYXJhd2VlaC53ZWJwXCIsXHJcbiAgXCJqYWxzYSBjb2xsZWN0aW9uXCI6IFwiMDhpSGlsYWxKYWxzYS53ZWJwXCIsXHJcbiAgamFsc2E6IFwiMDhpSGlsYWxKYWxzYS53ZWJwXCIsXHJcbiAgbWlzY2VsbGFuZW91czogXCIwOWlIaWxhbE1pc2NlbGxhbmVvdXMud2VicFwiLFxyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IHJlc29sdmVDYXRlZ29yeVRodW1ibmFpbFBhdGggPSAodmFsdWUpID0+IHtcclxuICBpZiAoIXZhbHVlIHx8IHR5cGVvZiB2YWx1ZSAhPT0gXCJzdHJpbmdcIikge1xyXG4gICAgcmV0dXJuIFwiL2F1ZGlvL2lIaWxhbF93ZWJwLzA5aUhpbGFsTWlzY2VsbGFuZW91cy53ZWJwXCI7XHJcbiAgfVxyXG5cclxuICBjb25zdCBub3JtYWxpemVkID0gdmFsdWUudG9Mb3dlckNhc2UoKS50cmltKCk7XHJcblxyXG4gIGlmIChDQVRFR09SWV9USFVNQk5BSUxfTUFQW25vcm1hbGl6ZWRdKSB7XHJcbiAgICByZXR1cm4gYC9hdWRpby9pSGlsYWxfd2VicC8ke0NBVEVHT1JZX1RIVU1CTkFJTF9NQVBbbm9ybWFsaXplZF19YDtcclxuICB9XHJcblxyXG4gIGZvciAoY29uc3QgW2tleSwgZmlsZV0gb2YgT2JqZWN0LmVudHJpZXMoQ0FURUdPUllfVEhVTUJOQUlMX01BUCkpIHtcclxuICAgIGlmIChub3JtYWxpemVkLmluY2x1ZGVzKGtleSkpIHtcclxuICAgICAgcmV0dXJuIGAvYXVkaW8vaUhpbGFsX3dlYnAvJHtmaWxlfWA7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICByZXR1cm4gXCIvYXVkaW8vaUhpbGFsX3dlYnAvMDlpSGlsYWxNaXNjZWxsYW5lb3VzLndlYnBcIjtcclxufTtcclxuIiwgImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclxcXFxmZXRjaC1yZW1vdGUtYXVkaW8uanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9mZXRjaC1yZW1vdGUtYXVkaW8uanNcIjtpbXBvcnQgeyBBVURJT19GRVRDSF9USU1FT1VUX01TLCBmZXRjaFdpdGhUaW1lb3V0IH0gZnJvbSBcIi4vaHR0cC5qc1wiO1xyXG5pbXBvcnQge1xyXG4gIGZldGNoTWVnYUF1ZGlvQnVmZmVyLFxyXG4gIGZldGNoTWVnYUZyb21QdWJsaWNMaW5rLFxyXG4gIGlzTWVnYVB1YmxpY0ZpbGVVcmwsXHJcbiAgcGFyc2VNZWdhRmlsZVVybCxcclxufSBmcm9tIFwiLi9tZWdhLXNoYXJlZC11dGlscy5qc1wiO1xyXG5pbXBvcnQgeyB0cnlSZXBhaXJNZWdhRnJvbVVybCB9IGZyb20gXCIuL21lZ2EtcmVwYWlyLXNlcnZpY2UuanNcIjtcclxuXHJcbmNvbnN0IGlzTGlrZWx5TXAzQnVmZmVyID0gKGJ1ZmZlcikgPT4ge1xyXG4gIGlmICghYnVmZmVyIHx8IGJ1ZmZlci5sZW5ndGggPCAyNTYpIHtcclxuICAgIHJldHVybiBmYWxzZTtcclxuICB9XHJcblxyXG4gIGlmIChidWZmZXJbMF0gPT09IDB4NDkgJiYgYnVmZmVyWzFdID09PSAweDQ0ICYmIGJ1ZmZlclsyXSA9PT0gMHgzMykge1xyXG4gICAgcmV0dXJuIHRydWU7XHJcbiAgfVxyXG5cclxuICByZXR1cm4gYnVmZmVyWzBdID09PSAweGZmICYmIChidWZmZXJbMV0gJiAweGUwKSA9PT0gMHhlMDtcclxufTtcclxuXHJcbmNvbnN0IGRlc2NyaWJlVW5leHBlY3RlZERvd25sb2FkID0gKGJ1ZmZlciwgY29udGVudFR5cGUpID0+IHtcclxuICBjb25zdCB0cmltbWVkID0gYnVmZmVyLnNsaWNlKDAsIDY0KS50b1N0cmluZyhcInV0ZjhcIikucmVwbGFjZSgvXFxzKy9nLCBcIiBcIikudHJpbSgpO1xyXG5cclxuICBpZiAodHJpbW1lZC5zdGFydHNXaXRoKFwiPCFcIikgfHwgdHJpbW1lZC50b0xvd2VyQ2FzZSgpLnN0YXJ0c1dpdGgoXCI8aHRtbFwiKSkge1xyXG4gICAgcmV0dXJuIFwiU2VydmVyIHJldHVybmVkIGFuIEhUTUwgcGFnZSBpbnN0ZWFkIG9mIGF1ZGlvIChsaW5rIG1heSBiZSBibG9ja2VkIG9yIGV4cGlyZWQpLlwiO1xyXG4gIH1cclxuXHJcbiAgaWYgKGNvbnRlbnRUeXBlICYmICFjb250ZW50VHlwZS5pbmNsdWRlcyhcImF1ZGlvXCIpICYmICFjb250ZW50VHlwZS5pbmNsdWRlcyhcIm9jdGV0LXN0cmVhbVwiKSkge1xyXG4gICAgcmV0dXJuIGBTZXJ2ZXIgcmV0dXJuZWQgJHtjb250ZW50VHlwZX0gaW5zdGVhZCBvZiBhdWRpby5gO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIFwiRG93bmxvYWRlZCBmaWxlIGRvZXMgbm90IGxvb2sgbGlrZSBhIHZhbGlkIE1QMy5cIjtcclxufTtcclxuXHJcbmNvbnN0IGJ1aWxkSHR0cEZldGNoSGVhZGVycyA9ICh1cmwpID0+IHtcclxuICBjb25zdCBoZWFkZXJzID0ge1xyXG4gICAgXCJVc2VyLUFnZW50XCI6IFwiaGlsYWwtdXBkYXRlcy1hdWRpby1mZXRjaC8xLjBcIixcclxuICAgIEFjY2VwdDogXCJhdWRpby9tcGVnLGF1ZGlvLyosKi8qXCIsXHJcbiAgfTtcclxuXHJcbiAgaWYgKC9hbGhpbGFsXFwuY29cXC56YS9pLnRlc3QodXJsKSkge1xyXG4gICAgaGVhZGVycy5SZWZlcmVyID0gXCJodHRwczovL2FsaGlsYWwuY28uemEvXCI7XHJcbiAgfVxyXG5cclxuICBpZiAoL2xpdmVtYXNqaWRcXC5jb218Y2RuXFwubGl2ZW1hc2ppZFxcLmNvbS9pLnRlc3QodXJsKSkge1xyXG4gICAgaGVhZGVycy5SZWZlcmVyID0gXCJodHRwczovL3d3dy5saXZlbWFzamlkLmNvbS9cIjtcclxuICB9XHJcblxyXG4gIHJldHVybiBoZWFkZXJzO1xyXG59O1xyXG5cclxuY29uc3QgZmV0Y2hIdHRwQXVkaW9CdWZmZXIgPSBhc3luYyAodXJsLCB7IG9uUHJvZ3Jlc3MgfSA9IHt9KSA9PiB7XHJcbiAgb25Qcm9ncmVzcz8uKHtcclxuICAgIHN0ZXA6IFwiZXh0cmFjdFwiLFxyXG4gICAgc3RhdHVzOiBcImFjdGl2ZVwiLFxyXG4gICAgbWVzc2FnZTogXCJEb3dubG9hZGluZyBzb3VyY2UgYXVkaW9cdTIwMjZcIixcclxuICAgIHBlcmNlbnQ6IDE4LFxyXG4gIH0pO1xyXG5cclxuICBjb25zdCByZXNwb25zZSA9IGF3YWl0IGZldGNoV2l0aFRpbWVvdXQoXHJcbiAgICB1cmwsXHJcbiAgICB7XHJcbiAgICAgIGhlYWRlcnM6IGJ1aWxkSHR0cEZldGNoSGVhZGVycyh1cmwpLFxyXG4gICAgICByZWRpcmVjdDogXCJmb2xsb3dcIixcclxuICAgIH0sXHJcbiAgICBBVURJT19GRVRDSF9USU1FT1VUX01TLFxyXG4gICk7XHJcblxyXG4gIGlmICghcmVzcG9uc2Uub2spIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihgRmFpbGVkIHRvIGRvd25sb2FkIGF1ZGlvIChIVFRQICR7cmVzcG9uc2Uuc3RhdHVzfSkuYCk7XHJcbiAgfVxyXG5cclxuICBjb25zdCBjb250ZW50VHlwZSA9IHJlc3BvbnNlLmhlYWRlcnMuZ2V0KFwiY29udGVudC10eXBlXCIpID8/IFwiXCI7XHJcbiAgY29uc3QgYnVmZmVyID0gQnVmZmVyLmZyb20oYXdhaXQgcmVzcG9uc2UuYXJyYXlCdWZmZXIoKSk7XHJcblxyXG4gIGlmICghaXNMaWtlbHlNcDNCdWZmZXIoYnVmZmVyKSkge1xyXG4gICAgdGhyb3cgbmV3IEVycm9yKGRlc2NyaWJlVW5leHBlY3RlZERvd25sb2FkKGJ1ZmZlciwgY29udGVudFR5cGUpKTtcclxuICB9XHJcblxyXG4gIG9uUHJvZ3Jlc3M/Lih7XHJcbiAgICBzdGVwOiBcImV4dHJhY3RcIixcclxuICAgIHN0YXR1czogXCJkb25lXCIsXHJcbiAgICBtZXNzYWdlOiBgRG93bmxvYWRlZCAke01hdGgucm91bmQoYnVmZmVyLmxlbmd0aCAvIDEwMjQgLyAxMDI0KX0gTUIgc291cmNlIGF1ZGlvLmAsXHJcbiAgICBwZXJjZW50OiA0MCxcclxuICB9KTtcclxuXHJcbiAgcmV0dXJuIGJ1ZmZlcjtcclxufTtcclxuXHJcbmV4cG9ydCBjb25zdCBmZXRjaFJlbW90ZUF1ZGlvQnVmZmVyID0gYXN5bmMgKHVybCwgeyBvblByb2dyZXNzLCBhbGxvd01lZ2FSZXBhaXIgPSB0cnVlIH0gPSB7fSkgPT4ge1xyXG4gIGlmICghdXJsIHx8ICEvXmh0dHBzPzpcXC9cXC8vaS50ZXN0KHVybCkpIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihcIkEgdmFsaWQgaHR0cChzKSBhdWRpbyBVUkwgaXMgcmVxdWlyZWQuXCIpO1xyXG4gIH1cclxuXHJcbiAgY29uc3QgZmV0Y2hNZWdhV2l0aFJlcGFpciA9IGFzeW5jICh0YXJnZXRVcmwpID0+IHtcclxuICAgIHRyeSB7XHJcbiAgICAgIHJldHVybiBhd2FpdCBmZXRjaE1lZ2FBdWRpb0J1ZmZlcih0YXJnZXRVcmwsIHsgb25Qcm9ncmVzcyB9KTtcclxuICAgIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICAgIGlmICghYWxsb3dNZWdhUmVwYWlyIHx8ICFwYXJzZU1lZ2FGaWxlVXJsKHRhcmdldFVybCkpIHtcclxuICAgICAgICB0aHJvdyBlcnJvcjtcclxuICAgICAgfVxyXG5cclxuICAgICAgb25Qcm9ncmVzcz8uKHtcclxuICAgICAgICBzdGVwOiBcImV4dHJhY3RcIixcclxuICAgICAgICBzdGF0dXM6IFwiYWN0aXZlXCIsXHJcbiAgICAgICAgbWVzc2FnZTogXCJNRUdBIGRvd25sb2FkIGZhaWxlZCBcdTIwMTQgYXR0ZW1wdGluZyBsb2dpbiByZXBhaXJcdTIwMjZcIixcclxuICAgICAgICBwZXJjZW50OiAyMCxcclxuICAgICAgfSk7XHJcblxyXG4gICAgICBjb25zdCByZXBhaXJlZCA9IGF3YWl0IHRyeVJlcGFpck1lZ2FGcm9tVXJsKHRhcmdldFVybCwgeyBvblByb2dyZXNzIH0pO1xyXG4gICAgICBpZiAoIXJlcGFpcmVkPy5hdWRpb1VybCkge1xyXG4gICAgICAgIHRocm93IGVycm9yO1xyXG4gICAgICB9XHJcblxyXG4gICAgICBvblByb2dyZXNzPy4oe1xyXG4gICAgICAgIHN0ZXA6IFwiZXh0cmFjdFwiLFxyXG4gICAgICAgIHN0YXR1czogXCJhY3RpdmVcIixcclxuICAgICAgICBtZXNzYWdlOiBcIlJldHJ5aW5nIGRvd25sb2FkIGFmdGVyIE1FR0EgcmVwYWlyXHUyMDI2XCIsXHJcbiAgICAgICAgcGVyY2VudDogMjgsXHJcbiAgICAgIH0pO1xyXG5cclxuICAgICAgcmV0dXJuIGZldGNoTWVnYUF1ZGlvQnVmZmVyKHJlcGFpcmVkLmF1ZGlvVXJsLCB7IG9uUHJvZ3Jlc3MgfSk7XHJcbiAgICB9XHJcbiAgfTtcclxuXHJcbiAgaWYgKHBhcnNlTWVnYUZpbGVVcmwodXJsKSkge1xyXG4gICAgcmV0dXJuIGZldGNoTWVnYVdpdGhSZXBhaXIodXJsKTtcclxuICB9XHJcblxyXG4gIGlmIChpc01lZ2FQdWJsaWNGaWxlVXJsKHVybCkpIHtcclxuICAgIHRyeSB7XHJcbiAgICAgIHJldHVybiBhd2FpdCBmZXRjaE1lZ2FGcm9tUHVibGljTGluayh1cmwsIHsgb25Qcm9ncmVzcyB9KTtcclxuICAgIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICAgIGlmICghYWxsb3dNZWdhUmVwYWlyKSB7XHJcbiAgICAgICAgdGhyb3cgZXJyb3I7XHJcbiAgICAgIH1cclxuXHJcbiAgICAgIGNvbnN0IHJlcGFpcmVkID0gYXdhaXQgdHJ5UmVwYWlyTWVnYUZyb21VcmwodXJsLCB7IG9uUHJvZ3Jlc3MgfSk7XHJcbiAgICAgIGlmIChyZXBhaXJlZD8uYXVkaW9VcmwpIHtcclxuICAgICAgICByZXR1cm4gZmV0Y2hNZWdhRnJvbVB1YmxpY0xpbmsocmVwYWlyZWQuYXVkaW9VcmwsIHsgb25Qcm9ncmVzcyB9KTtcclxuICAgICAgfVxyXG5cclxuICAgICAgdGhyb3cgZXJyb3I7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICByZXR1cm4gZmV0Y2hIdHRwQXVkaW9CdWZmZXIodXJsLCB7IG9uUHJvZ3Jlc3MgfSk7XHJcbn07XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcbWVnYS1zaGFyZWQtdXRpbHMuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9tZWdhLXNoYXJlZC11dGlscy5qc1wiO2ltcG9ydCB7IEZpbGUgfSBmcm9tIFwibWVnYWpzXCI7XHJcbmltcG9ydCB7IGdldEF1dGhlbnRpY2F0ZWRTdG9yYWdlIH0gZnJvbSBcIi4vbWVnYS1hdXRoLmpzXCI7XHJcblxyXG4vKiogS2VlcCBpbiBzeW5jIHdpdGggc3JjL2xpYi9hdWRpby1zb3VyY2VzL2NvbmZpZy50cyBNRUdBX0ZPTERFUl9MSU5LUyAqL1xyXG5leHBvcnQgY29uc3QgTUVHQV9GT0xERVJfU0hBUkVfVVJMUyA9IFtcclxuICBcImh0dHBzOi8vbWVnYS5uei9mb2xkZXIvSjROV3liTFMjblc1LV83YjRqa0VYWGlyZVVkV2NLUVwiLFxyXG4gIFwiaHR0cHM6Ly9tZWdhLm56L2ZvbGRlci9JZ01paFpETCNUd2tFekppejZ5ZC1xeFB5SG4yakpnXCIsXHJcbiAgXCJodHRwczovL21lZ2EubnovZm9sZGVyL1k0RUhDRDZCI05GVHlDT3RIMHN5eVkxb0lTTDdHR0FcIixcclxuICBcImh0dHBzOi8vbWVnYS5uei9mb2xkZXIvSTBOSGdhaksjSkhHb2lWTVc2M2VnRlNRMmk5dXd6QVwiLFxyXG4gIFwiaHR0cHM6Ly9tZWdhLm56L2ZvbGRlci9kdGxuR2FwWSNHZDRFbld4b1YzWFROMzJ3YW9NcDZ3XCIsXHJcbl07XHJcblxyXG5jb25zdCBGT0xERVJfQ0FDSEVfVFRMX01TID0gNSAqIDYwICogMTAwMDtcclxuY29uc3QgZm9sZGVyQ2FjaGUgPSBuZXcgTWFwKCk7XHJcblxyXG5leHBvcnQgY29uc3QgcGF0Y2hNZWdhRm9sZGVyUm9vdCA9IChmb2xkZXIpID0+IHtcclxuICBjb25zdCBvcmlnaW5hbFJlcXVlc3QgPSBmb2xkZXIuYXBpLnJlcXVlc3QuYmluZChmb2xkZXIuYXBpKTtcclxuXHJcbiAgZm9sZGVyLmFwaS5yZXF1ZXN0ID0gKHJlcSwgY2IpID0+XHJcbiAgICBvcmlnaW5hbFJlcXVlc3QocmVxLCAoZXJyb3IsIHJlc3BvbnNlKSA9PiB7XHJcbiAgICAgIGlmIChyZXNwb25zZSAmJiBBcnJheS5pc0FycmF5KHJlc3BvbnNlLmYpKSB7XHJcbiAgICAgICAgY29uc3QgaGFuZGxlcyA9IG5ldyBTZXQocmVzcG9uc2UuZi5tYXAoKG5vZGUpID0+IG5vZGUuaCkpO1xyXG4gICAgICAgIGNvbnN0IHJvb3ROb2RlID0gcmVzcG9uc2UuZi5maW5kKChub2RlKSA9PiBub2RlLnQgPT09IDEgJiYgbm9kZS5wICYmICFoYW5kbGVzLmhhcyhub2RlLnApKTtcclxuXHJcbiAgICAgICAgaWYgKHJvb3ROb2RlPy5rICYmIHJvb3ROb2RlLmsuc3BsaXQoXCI6XCIpWzBdICE9PSByb290Tm9kZS5oKSB7XHJcbiAgICAgICAgICByb290Tm9kZS5rID0gYCR7cm9vdE5vZGUuaH06JHtyb290Tm9kZS5rfWA7XHJcbiAgICAgICAgfVxyXG4gICAgICB9XHJcblxyXG4gICAgICBjYihlcnJvciwgcmVzcG9uc2UpO1xyXG4gICAgfSk7XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgcGFyc2VNZWdhRmlsZVVybCA9ICh1cmwpID0+IHtcclxuICBpZiAoIXVybCB8fCB0eXBlb2YgdXJsICE9PSBcInN0cmluZ1wiKSB7XHJcbiAgICByZXR1cm4gbnVsbDtcclxuICB9XHJcblxyXG4gIGNvbnN0IGNvbW1hRm9ybWF0ID0gdXJsLm1hdGNoKC9tZWdhXFwubnpcXC9maWxlXFwvKFteLCNdKyksKFteIy8/XSspIyhbXi8/I10rKS9pKTtcclxuICBpZiAoY29tbWFGb3JtYXQpIHtcclxuICAgIHJldHVybiB7XHJcbiAgICAgIGZvbGRlcklkOiBjb21tYUZvcm1hdFsxXSxcclxuICAgICAgZmlsZUlkOiBjb21tYUZvcm1hdFsyXSxcclxuICAgICAgZmlsZUtleTogY29tbWFGb3JtYXRbM10sXHJcbiAgICB9O1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIG51bGw7XHJcbn07XHJcblxyXG4vKiogUHVibGljIE1FR0EgZmlsZSBsaW5rcyBmcm9tIG1lZ2FqcyBmaWxlLmxpbmsoKSBcdTIwMTQgL2ZpbGUvSUQjS0VZIG9yICMhSUQhS0VZICovXHJcbmV4cG9ydCBjb25zdCBpc01lZ2FQdWJsaWNGaWxlVXJsID0gKHVybCkgPT4ge1xyXG4gIGlmICghdXJsIHx8IHR5cGVvZiB1cmwgIT09IFwic3RyaW5nXCIpIHtcclxuICAgIHJldHVybiBmYWxzZTtcclxuICB9XHJcblxyXG4gIGlmIChwYXJzZU1lZ2FGaWxlVXJsKHVybCkpIHtcclxuICAgIHJldHVybiB0cnVlO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIC9tZWdhXFwubnpcXC9maWxlXFwvW14jLz9dKyMvaS50ZXN0KHVybCkgfHwgL21lZ2FcXC5uelxcLyMhL2kudGVzdCh1cmwpO1xyXG59O1xyXG5cclxuY29uc3QgZmluZEZvbGRlclNoYXJlVXJsID0gKGZvbGRlcklkKSA9PlxyXG4gIE1FR0FfRk9MREVSX1NIQVJFX1VSTFMuZmluZCgoc2hhcmVVcmwpID0+IHNoYXJlVXJsLmluY2x1ZGVzKGAvZm9sZGVyLyR7Zm9sZGVySWR9I2ApKTtcclxuXHJcbmNvbnN0IHBhcnNlRm9sZGVySWRGcm9tU2hhcmVVcmwgPSAoc2hhcmVVcmwpID0+IHtcclxuICBjb25zdCBtYXRjaCA9IHNoYXJlVXJsLm1hdGNoKC9tZWdhXFwubnpcXC9mb2xkZXJcXC8oW14jLz9dKykvaSk7XHJcbiAgcmV0dXJuIG1hdGNoPy5bMV0gPz8gbnVsbDtcclxufTtcclxuXHJcbmNvbnN0IGxvYWRNZWdhRm9sZGVyID0gYXN5bmMgKHNoYXJlVXJsKSA9PiB7XHJcbiAgY29uc3QgY2FjaGVkID0gZm9sZGVyQ2FjaGUuZ2V0KHNoYXJlVXJsKTtcclxuICBpZiAoY2FjaGVkICYmIERhdGUubm93KCkgLSBjYWNoZWQubG9hZGVkQXQgPCBGT0xERVJfQ0FDSEVfVFRMX01TKSB7XHJcbiAgICByZXR1cm4gY2FjaGVkLmZvbGRlcjtcclxuICB9XHJcblxyXG4gIGxldCBmb2xkZXI7XHJcblxyXG4gIHRyeSB7XHJcbiAgICBjb25zdCBzdG9yYWdlID0gYXdhaXQgZ2V0QXV0aGVudGljYXRlZFN0b3JhZ2UoKTtcclxuICAgIGlmIChzdG9yYWdlKSB7XHJcbiAgICAgIGNvbnN0IGZvbGRlcklkID0gcGFyc2VGb2xkZXJJZEZyb21TaGFyZVVybChzaGFyZVVybCk7XHJcbiAgICAgIGNvbnN0IG5vZGUgPSBmb2xkZXJJZCA/IHN0b3JhZ2UuZmlsZXM/Lltmb2xkZXJJZF0gOiBudWxsO1xyXG5cclxuICAgICAgaWYgKG5vZGUpIHtcclxuICAgICAgICBpZiAoIW5vZGUuY2hpbGRyZW4pIHtcclxuICAgICAgICAgIHRyeSB7IGF3YWl0IG5vZGUubG9hZEF0dHJpYnV0ZXMoKTsgfSBjYXRjaCB7IC8qIGlnbm9yZSAqLyB9XHJcbiAgICAgICAgfVxyXG4gICAgICAgIGZvbGRlciA9IG5vZGU7XHJcbiAgICAgIH0gZWxzZSB7XHJcbiAgICAgICAgLy8gSXRlcmF0ZSBhbGwgZGlycyBhbmQgbWF0Y2ggYnkgZG93bmxvYWRJZFxyXG4gICAgICAgIGNvbnN0IGZhbGxiYWNrID0gT2JqZWN0LnZhbHVlcyhzdG9yYWdlLmZpbGVzID8/IHt9KS5maW5kKFxyXG4gICAgICAgICAgKGYpID0+IGYgJiYgKGYuZGlyZWN0b3J5IHx8IGYudCA9PT0gMSkgJiYgZi5kb3dubG9hZElkID09PSBmb2xkZXJJZCxcclxuICAgICAgICApO1xyXG4gICAgICAgIGlmIChmYWxsYmFjaykge1xyXG4gICAgICAgICAgaWYgKCFmYWxsYmFjay5jaGlsZHJlbikge1xyXG4gICAgICAgICAgICB0cnkgeyBhd2FpdCBmYWxsYmFjay5sb2FkQXR0cmlidXRlcygpOyB9IGNhdGNoIHsgLyogaWdub3JlICovIH1cclxuICAgICAgICAgIH1cclxuICAgICAgICAgIGZvbGRlciA9IGZhbGxiYWNrO1xyXG4gICAgICAgIH0gZWxzZSB7XHJcbiAgICAgICAgICAvLyBFeHRlcm5hbCBzaGFyZSBcdTIwMTQgYW5vbnltb3VzIG9ubHk7IG5ldmVyIGF0dGFjaCBzdG9yYWdlLmFwaVxyXG4gICAgICAgICAgZm9sZGVyID0gRmlsZS5mcm9tVVJMKHNoYXJlVXJsKTtcclxuICAgICAgICAgIHBhdGNoTWVnYUZvbGRlclJvb3QoZm9sZGVyKTtcclxuICAgICAgICAgIGF3YWl0IGZvbGRlci5sb2FkQXR0cmlidXRlcygpO1xyXG4gICAgICAgIH1cclxuICAgICAgfVxyXG4gICAgfSBlbHNlIHtcclxuICAgICAgZm9sZGVyID0gRmlsZS5mcm9tVVJMKHNoYXJlVXJsKTtcclxuICAgICAgcGF0Y2hNZWdhRm9sZGVyUm9vdChmb2xkZXIpO1xyXG4gICAgICBhd2FpdCBmb2xkZXIubG9hZEF0dHJpYnV0ZXMoKTtcclxuICAgIH1cclxuICB9IGNhdGNoIHtcclxuICAgIC8vIEZhbGwgYmFjayB0byBhbm9ueW1vdXMgc2hhcmUgbGlua1xyXG4gICAgZm9sZGVyID0gRmlsZS5mcm9tVVJMKHNoYXJlVXJsKTtcclxuICAgIHBhdGNoTWVnYUZvbGRlclJvb3QoZm9sZGVyKTtcclxuICAgIGF3YWl0IGZvbGRlci5sb2FkQXR0cmlidXRlcygpO1xyXG4gIH1cclxuXHJcbiAgZm9sZGVyQ2FjaGUuc2V0KHNoYXJlVXJsLCB7IGZvbGRlciwgbG9hZGVkQXQ6IERhdGUubm93KCkgfSk7XHJcbiAgcmV0dXJuIGZvbGRlcjtcclxufTtcclxuXHJcbmNvbnN0IGZpbmRNZWdhRmlsZU5vZGUgPSAobm9kZSwgZmlsZUlkKSA9PiB7XHJcbiAgaWYgKCFub2RlKSB7XHJcbiAgICByZXR1cm4gbnVsbDtcclxuICB9XHJcblxyXG4gIGlmICghbm9kZS5jaGlsZHJlbikge1xyXG4gICAgY29uc3QgZG93bmxvYWRJZCA9IG5vZGUuZG93bmxvYWRJZCA/PyBbXTtcclxuICAgIHJldHVybiBkb3dubG9hZElkLmluY2x1ZGVzKGZpbGVJZCkgPyBub2RlIDogbnVsbDtcclxuICB9XHJcblxyXG4gIGZvciAoY29uc3QgY2hpbGQgb2Ygbm9kZS5jaGlsZHJlbikge1xyXG4gICAgY29uc3QgbWF0Y2ggPSBmaW5kTWVnYUZpbGVOb2RlKGNoaWxkLCBmaWxlSWQpO1xyXG4gICAgaWYgKG1hdGNoKSB7XHJcbiAgICAgIHJldHVybiBtYXRjaDtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHJldHVybiBudWxsO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGZldGNoTWVnYUF1ZGlvQnVmZmVyID0gYXN5bmMgKHVybCwgeyBvblByb2dyZXNzIH0gPSB7fSkgPT4ge1xyXG4gIGNvbnN0IHBhcnNlZCA9IHBhcnNlTWVnYUZpbGVVcmwodXJsKTtcclxuICBpZiAoIXBhcnNlZCkge1xyXG4gICAgdGhyb3cgbmV3IEVycm9yKFwiSW52YWxpZCBNRUdBIGZpbGUgVVJMLlwiKTtcclxuICB9XHJcblxyXG4gIG9uUHJvZ3Jlc3M/Lih7XHJcbiAgICBzdGVwOiBcImV4dHJhY3RcIixcclxuICAgIHN0YXR1czogXCJhY3RpdmVcIixcclxuICAgIG1lc3NhZ2U6IFwiT3BlbmluZyBNRUdBIHNoYXJlZCBmb2xkZXJcdTIwMjZcIixcclxuICAgIHBlcmNlbnQ6IDE0LFxyXG4gIH0pO1xyXG5cclxuICBjb25zdCBzaGFyZVVybCA9IGZpbmRGb2xkZXJTaGFyZVVybChwYXJzZWQuZm9sZGVySWQpO1xyXG4gIGlmICghc2hhcmVVcmwpIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihgTm8gY29uZmlndXJlZCBNRUdBIGZvbGRlciBsaW5rIGZvciBmb2xkZXIgaWQgXCIke3BhcnNlZC5mb2xkZXJJZH1cIi5gKTtcclxuICB9XHJcblxyXG4gIGNvbnN0IGZvbGRlciA9IGF3YWl0IGxvYWRNZWdhRm9sZGVyKHNoYXJlVXJsKTtcclxuXHJcbiAgb25Qcm9ncmVzcz8uKHtcclxuICAgIHN0ZXA6IFwiZXh0cmFjdFwiLFxyXG4gICAgc3RhdHVzOiBcImFjdGl2ZVwiLFxyXG4gICAgbWVzc2FnZTogXCJMb2NhdGluZyBhdWRpbyBmaWxlIGluIE1FR0EgZm9sZGVyXHUyMDI2XCIsXHJcbiAgICBwZXJjZW50OiAyMixcclxuICB9KTtcclxuXHJcbiAgY29uc3QgZmlsZU5vZGUgPSBmaW5kTWVnYUZpbGVOb2RlKGZvbGRlciwgcGFyc2VkLmZpbGVJZCk7XHJcblxyXG4gIGlmICghZmlsZU5vZGUpIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihcIk1FR0EgZmlsZSB3YXMgbm90IGZvdW5kIGluIHRoZSBjb25maWd1cmVkIHNoYXJlZCBmb2xkZXIuXCIpO1xyXG4gIH1cclxuXHJcbiAgb25Qcm9ncmVzcz8uKHtcclxuICAgIHN0ZXA6IFwiZXh0cmFjdFwiLFxyXG4gICAgc3RhdHVzOiBcImFjdGl2ZVwiLFxyXG4gICAgbWVzc2FnZTogYERvd25sb2FkaW5nICR7ZmlsZU5vZGUubmFtZSA/PyBcImF1ZGlvXCJ9IGZyb20gTUVHQVx1MjAyNmAsXHJcbiAgICBwZXJjZW50OiAyOCxcclxuICB9KTtcclxuXHJcbiAgY29uc3QgYnVmZmVyID0gYXdhaXQgZmlsZU5vZGUuZG93bmxvYWRCdWZmZXIoKTtcclxuXHJcbiAgaWYgKCFidWZmZXIgfHwgYnVmZmVyLmxlbmd0aCA8IDI1Nikge1xyXG4gICAgdGhyb3cgbmV3IEVycm9yKFwiTUVHQSBkb3dubG9hZCByZXR1cm5lZCBhbiBlbXB0eSBhdWRpbyBmaWxlLlwiKTtcclxuICB9XHJcblxyXG4gIG9uUHJvZ3Jlc3M/Lih7XHJcbiAgICBzdGVwOiBcImV4dHJhY3RcIixcclxuICAgIHN0YXR1czogXCJkb25lXCIsXHJcbiAgICBtZXNzYWdlOiBgRXh0cmFjdGVkICR7TWF0aC5yb3VuZChidWZmZXIubGVuZ3RoIC8gMTAyNCAvIDEwMjQpfSBNQiBmcm9tIE1FR0EuYCxcclxuICAgIHBlcmNlbnQ6IDQwLFxyXG4gIH0pO1xyXG5cclxuICByZXR1cm4gYnVmZmVyO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGZldGNoTWVnYUZyb21QdWJsaWNMaW5rID0gYXN5bmMgKHVybCwgeyBvblByb2dyZXNzIH0gPSB7fSkgPT4ge1xyXG4gIG9uUHJvZ3Jlc3M/Lih7XHJcbiAgICBzdGVwOiBcImV4dHJhY3RcIixcclxuICAgIHN0YXR1czogXCJhY3RpdmVcIixcclxuICAgIG1lc3NhZ2U6IFwiRG93bmxvYWRpbmcgYXVkaW8gZnJvbSBNRUdBIGxpbmtcdTIwMjZcIixcclxuICAgIHBlcmNlbnQ6IDE4LFxyXG4gIH0pO1xyXG5cclxuICBjb25zdCBmaWxlID0gRmlsZS5mcm9tVVJMKHVybCk7XHJcbiAgYXdhaXQgZmlsZS5sb2FkQXR0cmlidXRlcygpO1xyXG4gIGNvbnN0IGJ1ZmZlciA9IGF3YWl0IGZpbGUuZG93bmxvYWRCdWZmZXIoKTtcclxuXHJcbiAgaWYgKCFidWZmZXIgfHwgYnVmZmVyLmxlbmd0aCA8IDI1Nikge1xyXG4gICAgdGhyb3cgbmV3IEVycm9yKFwiTUVHQSBkb3dubG9hZCByZXR1cm5lZCBhbiBlbXB0eSBhdWRpbyBmaWxlLlwiKTtcclxuICB9XHJcblxyXG4gIG9uUHJvZ3Jlc3M/Lih7XHJcbiAgICBzdGVwOiBcImV4dHJhY3RcIixcclxuICAgIHN0YXR1czogXCJkb25lXCIsXHJcbiAgICBtZXNzYWdlOiBgRXh0cmFjdGVkICR7TWF0aC5yb3VuZChidWZmZXIubGVuZ3RoIC8gMTAyNCAvIDEwMjQpfSBNQiBmcm9tIE1FR0EuYCxcclxuICAgIHBlcmNlbnQ6IDQwLFxyXG4gIH0pO1xyXG5cclxuICByZXR1cm4gYnVmZmVyO1xyXG59O1xyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXG1lZ2EtYXV0aC5qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvd29ya2VyL21lZ2EtYXV0aC5qc1wiO2ltcG9ydCB7IFN0b3JhZ2UgfSBmcm9tIFwibWVnYWpzXCI7XHJcbmltcG9ydCB7IGdldE1lZ2FSdW50aW1lQ29uZmlnIH0gZnJvbSBcIi4vbWVnYS1ydW50aW1lLmpzXCI7XHJcblxyXG4vLyBPbmUgU3RvcmFnZSBzZXNzaW9uIHBlciBkZXYtc2VydmVyIHByb2Nlc3MgbGlmZXRpbWVcclxubGV0IF9zZXNzaW9uID0gbnVsbDtcclxubGV0IF9zZXNzaW9uUHJvbWlzZSA9IG51bGw7XHJcblxyXG4vKipcclxuICogUmV0dXJucyBhIGNhY2hlZCBhdXRoZW50aWNhdGVkIG1lZ2FqcyBTdG9yYWdlIGluc3RhbmNlLCBvciBudWxsIGlmIG5vXHJcbiAqIE1FR0EgY3JlZGVudGlhbHMgYXJlIGNvbmZpZ3VyZWQgaW4gLmVudi5cclxuICpcclxuICogQSBzaW5nbGUgcHJvbWlzZSBpcyBrZXB0IHNvIGNvbmN1cnJlbnQgY2FsbGVycyBzaGFyZSB0aGUgc2FtZSBsb2dpbiByb3VuZC10cmlwLlxyXG4gKi9cclxuZXhwb3J0IGNvbnN0IGdldEF1dGhlbnRpY2F0ZWRTdG9yYWdlID0gYXN5bmMgKCkgPT4ge1xyXG4gIGNvbnN0IGNvbmZpZyA9IGdldE1lZ2FSdW50aW1lQ29uZmlnKCk7XHJcbiAgaWYgKCFjb25maWcuZW1haWwgfHwgIWNvbmZpZy5wYXNzd29yZCkgcmV0dXJuIG51bGw7XHJcblxyXG4gIGlmIChfc2Vzc2lvbikgcmV0dXJuIF9zZXNzaW9uO1xyXG5cclxuICBpZiAoIV9zZXNzaW9uUHJvbWlzZSkge1xyXG4gICAgX3Nlc3Npb25Qcm9taXNlID0gbmV3IFN0b3JhZ2Uoe1xyXG4gICAgICBlbWFpbDogY29uZmlnLmVtYWlsLFxyXG4gICAgICBwYXNzd29yZDogY29uZmlnLnBhc3N3b3JkLFxyXG4gICAgfSkucmVhZHlcclxuICAgICAgLnRoZW4oKHN0b3JhZ2UpID0+IHtcclxuICAgICAgICBfc2Vzc2lvbiA9IHN0b3JhZ2U7XHJcbiAgICAgICAgY29uc29sZS5sb2coYFtNRUdBXSBBdXRoZW50aWNhdGVkIHNlc3Npb24gb3BlbmVkIGZvciAke2NvbmZpZy5lbWFpbH1gKTtcclxuICAgICAgICByZXR1cm4gc3RvcmFnZTtcclxuICAgICAgfSlcclxuICAgICAgLmNhdGNoKChlcnIpID0+IHtcclxuICAgICAgICBfc2Vzc2lvblByb21pc2UgPSBudWxsOyAvLyBhbGxvdyByZXRyeSBvbiBuZXh0IGNhbGxcclxuICAgICAgICBjb25zb2xlLndhcm4oXCJbTUVHQV0gQXV0aGVudGljYXRlZCBsb2dpbiBmYWlsZWQ6XCIsIGVyci5tZXNzYWdlKTtcclxuICAgICAgICB0aHJvdyBlcnI7XHJcbiAgICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIF9zZXNzaW9uUHJvbWlzZTtcclxufTtcclxuIiwgImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclxcXFxtZWdhLXJ1bnRpbWUuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9tZWdhLXJ1bnRpbWUuanNcIjsvKipcclxuICogTUVHQSBSdW50aW1lIENvbmZpZ3VyYXRpb25cclxuICogUmVhZHMgTUVHQSBjcmVkZW50aWFscyBmcm9tIGVudmlyb25tZW50IHZhcmlhYmxlc1xyXG4gKi9cclxuXHJcbmltcG9ydCBkb3RlbnYgZnJvbSAnZG90ZW52JztcclxuaW1wb3J0IHBhdGggZnJvbSAncGF0aCc7XHJcbmltcG9ydCB7IGZpbGVVUkxUb1BhdGggfSBmcm9tICd1cmwnO1xyXG5cclxuY29uc3QgX19maWxlbmFtZSA9IGZpbGVVUkxUb1BhdGgoaW1wb3J0Lm1ldGEudXJsKTtcclxuY29uc3QgX19kaXJuYW1lID0gcGF0aC5kaXJuYW1lKF9fZmlsZW5hbWUpO1xyXG5cclxuLy8gTG9hZCBlbnZpcm9ubWVudCB2YXJpYWJsZXMgKC5lbnYubG9jYWwgb3ZlcnJpZGVzIC5lbnYpXHJcbmRvdGVudi5jb25maWcoeyBwYXRoOiBwYXRoLnJlc29sdmUoX19kaXJuYW1lLCAnLi4vLmVudicpIH0pO1xyXG5kb3RlbnYuY29uZmlnKHsgcGF0aDogcGF0aC5yZXNvbHZlKF9fZGlybmFtZSwgJy4uLy5lbnYubG9jYWwnKSB9KTtcclxuXHJcbi8qKlxyXG4gKiBHZXQgTUVHQSBjb25maWd1cmF0aW9uIGZyb20gZW52aXJvbm1lbnQgdmFyaWFibGVzXHJcbiAqIEByZXR1cm5zIHtPYmplY3R9IE1FR0EgY29uZmlndXJhdGlvblxyXG4gKi9cclxuZXhwb3J0IGZ1bmN0aW9uIGdldE1lZ2FSdW50aW1lQ29uZmlnKCkge1xyXG4gIHJldHVybiB7XHJcbiAgICBlbWFpbDogcHJvY2Vzcy5lbnYuTUVHQV9FTUFJTCB8fCAnJyxcclxuICAgIHBhc3N3b3JkOiBwcm9jZXNzLmVudi5NRUdBX1BBU1NXT1JEIHx8ICcnLFxyXG4gICAgdXBsb2FkRm9sZGVyOiBwcm9jZXNzLmVudi5NRUdBX1VQTE9BRF9GT0xERVIgfHwgJy9NYXNqaWQgQXVkaW8gQXJjaGl2ZScsXHJcbiAgICBzaGFyZVVybDogcHJvY2Vzcy5lbnYuTUVHQV9TSEFSRV9VUkwgfHwgJycsXHJcbiAgICBjb25maWd1cmVkOiBCb29sZWFuKHByb2Nlc3MuZW52Lk1FR0FfRU1BSUwgJiYgcHJvY2Vzcy5lbnYuTUVHQV9QQVNTV09SRCksXHJcbiAgfTtcclxufVxyXG5cclxuLyoqXHJcbiAqIFZhbGlkYXRlIE1FR0EgcnVudGltZSBjb25maWd1cmF0aW9uXHJcbiAqIEByZXR1cm5zIHtPYmplY3R9IFZhbGlkYXRpb24gcmVzdWx0XHJcbiAqL1xyXG5leHBvcnQgZnVuY3Rpb24gdmFsaWRhdGVNZWdhUnVudGltZSgpIHtcclxuICBjb25zdCBjb25maWcgPSBnZXRNZWdhUnVudGltZUNvbmZpZygpO1xyXG4gIFxyXG4gIGlmICghY29uZmlnLmNvbmZpZ3VyZWQpIHtcclxuICAgIHJldHVybiB7XHJcbiAgICAgIGNvbmZpZ3VyZWQ6IGZhbHNlLFxyXG4gICAgICB2YWxpZDogZmFsc2UsXHJcbiAgICAgIG1lc3NhZ2U6ICdNRUdBIGNyZWRlbnRpYWxzIG5vdCBmb3VuZCBpbiAuZW52IG9yIC5lbnYubG9jYWwnLFxyXG4gICAgfTtcclxuICB9XHJcblxyXG4gIHJldHVybiB7XHJcbiAgICBjb25maWd1cmVkOiB0cnVlLFxyXG4gICAgdmFsaWQ6IHRydWUsXHJcbiAgICBlbWFpbDogY29uZmlnLmVtYWlsLFxyXG4gICAgdXBsb2FkRm9sZGVyOiBjb25maWcudXBsb2FkRm9sZGVyLFxyXG4gICAgc2hhcmVVcmw6IGNvbmZpZy5zaGFyZVVybCxcclxuICAgIG1lc3NhZ2U6ICdNRUdBIGNyZWRlbnRpYWxzIGxvYWRlZCBmcm9tIGVudmlyb25tZW50JyxcclxuICB9O1xyXG59XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcbWVnYS1yZXBhaXItc2VydmljZS5qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvd29ya2VyL21lZ2EtcmVwYWlyLXNlcnZpY2UuanNcIjtpbXBvcnQgeyBGaWxlIH0gZnJvbSBcIm1lZ2Fqc1wiO1xyXG5pbXBvcnQgZnMgZnJvbSBcIm5vZGU6ZnMvcHJvbWlzZXNcIjtcclxuaW1wb3J0IG9zIGZyb20gXCJub2RlOm9zXCI7XHJcbmltcG9ydCBwYXRoIGZyb20gXCJub2RlOnBhdGhcIjtcclxuaW1wb3J0IHsgZ2V0QXV0aGVudGljYXRlZFN0b3JhZ2UgfSBmcm9tIFwiLi9tZWdhLWF1dGguanNcIjtcclxuaW1wb3J0IHsgbWVnYVF1ZXVlIH0gZnJvbSBcIi4vbWVnYS1xdWV1ZS5qc1wiO1xyXG5pbXBvcnQge1xyXG4gIE1FR0FfRk9MREVSX1NIQVJFX1VSTFMsXHJcbiAgcGFyc2VNZWdhRmlsZVVybCxcclxuICBwYXRjaE1lZ2FGb2xkZXJSb290LFxyXG59IGZyb20gXCIuL21lZ2Etc2hhcmVkLXV0aWxzLmpzXCI7XHJcblxyXG5jb25zdCBBVURJT19GSUxFX1BBVFRFUk4gPSAvXFwuKG1wM3xtNGF8YWFjfHdhdnxvZ2cpJC9pO1xyXG5jb25zdCBVTkRJU0NMT1NFRF9USVRMRV9QQVRURVJOID0gL151bmRlY3J5cHRlZCBtZWdhIGF1ZGlvL2k7XHJcblxyXG5leHBvcnQgY29uc3QgaXNNZWdhSXRlbU5lZWRzUmVwYWlyID0gKGl0ZW0pID0+XHJcbiAgQm9vbGVhbihcclxuICAgIGl0ZW0/Lm5lZWRzUmVwYWlyIHx8XHJcbiAgICAgICFpdGVtPy50aXRsZSB8fFxyXG4gICAgICBVTkRJU0NMT1NFRF9USVRMRV9QQVRURVJOLnRlc3QoU3RyaW5nKGl0ZW0udGl0bGUgPz8gXCJcIikpLFxyXG4gICk7XHJcblxyXG5jb25zdCBwYXJzZUZvbGRlcklkRnJvbVNoYXJlVXJsID0gKHNoYXJlVXJsKSA9PiB7XHJcbiAgY29uc3QgbWF0Y2ggPSBzaGFyZVVybD8ubWF0Y2goL21lZ2FcXC5uelxcL2ZvbGRlclxcLyhbXiMvP10rKS9pKTtcclxuICByZXR1cm4gbWF0Y2g/LlsxXSA/PyBudWxsO1xyXG59O1xyXG5cclxuY29uc3QgZW5zdXJlQ2hpbGRyZW4gPSBhc3luYyAobm9kZSkgPT4ge1xyXG4gIGlmIChub2RlPy5jaGlsZHJlbj8ubGVuZ3RoID4gMCkge1xyXG4gICAgcmV0dXJuIG5vZGU7XHJcbiAgfVxyXG5cclxuICB0cnkge1xyXG4gICAgYXdhaXQgbm9kZT8ubG9hZEF0dHJpYnV0ZXMoKTtcclxuICB9IGNhdGNoIHtcclxuICAgIC8qIGlnbm9yZSAqL1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIG5vZGU7XHJcbn07XHJcblxyXG5jb25zdCBmaW5kWWVhckZvbGRlciA9IGFzeW5jIChzdG9yYWdlLCB5ZWFyID0gbmV3IERhdGUoKS5nZXRGdWxsWWVhcigpKSA9PiB7XHJcbiAgY29uc3Qgcm9vdCA9IHN0b3JhZ2Uucm9vdDtcclxuICBhd2FpdCBlbnN1cmVDaGlsZHJlbihyb290KTtcclxuXHJcbiAgY29uc3QgdXBsb2Fkc0ZvbGRlciA9IHJvb3QuY2hpbGRyZW4/LmZpbmQoXHJcbiAgICAoY2hpbGQpID0+IGNoaWxkLm5hbWUgJiYgL21lZ2FzeW5jLnswLDR9dXBsb2Fkcz8vaS50ZXN0KGNoaWxkLm5hbWUpLFxyXG4gICk7XHJcbiAgaWYgKCF1cGxvYWRzRm9sZGVyKSB7XHJcbiAgICByZXR1cm4gbnVsbDtcclxuICB9XHJcblxyXG4gIGF3YWl0IGVuc3VyZUNoaWxkcmVuKHVwbG9hZHNGb2xkZXIpO1xyXG5cclxuICBjb25zdCB5ZWFyRm9sZGVyID0gdXBsb2Fkc0ZvbGRlci5jaGlsZHJlbj8uZmluZCgoY2hpbGQpID0+IGNoaWxkLm5hbWUgPT09IFN0cmluZyh5ZWFyKSk7XHJcbiAgaWYgKCF5ZWFyRm9sZGVyKSB7XHJcbiAgICByZXR1cm4gbnVsbDtcclxuICB9XHJcblxyXG4gIGF3YWl0IGVuc3VyZUNoaWxkcmVuKHllYXJGb2xkZXIpO1xyXG4gIHJldHVybiB5ZWFyRm9sZGVyO1xyXG59O1xyXG5cclxuY29uc3QgZmluZFByb2dyYW1tZUZvbGRlciA9IGFzeW5jIChzdG9yYWdlLCBzZWN0aW9uLCB5ZWFyID0gbmV3IERhdGUoKS5nZXRGdWxsWWVhcigpKSA9PiB7XHJcbiAgY29uc3QgeWVhckZvbGRlciA9IGF3YWl0IGZpbmRZZWFyRm9sZGVyKHN0b3JhZ2UsIHllYXIpO1xyXG4gIGlmICgheWVhckZvbGRlcikge1xyXG4gICAgcmV0dXJuIG51bGw7XHJcbiAgfVxyXG5cclxuICBjb25zdCBub3JtYWxpemVkU2VjdGlvbiA9IFN0cmluZyhzZWN0aW9uID8/IFwiXCIpLnRyaW0oKS50b0xvd2VyQ2FzZSgpO1xyXG4gIGNvbnN0IHByb2dyYW1tZUZvbGRlciA9ICh5ZWFyRm9sZGVyLmNoaWxkcmVuID8/IFtdKS5maW5kKChjaGlsZCkgPT4ge1xyXG4gICAgY29uc3QgbmFtZSA9IFN0cmluZyhjaGlsZC5uYW1lID8/IFwiXCIpLnRvTG93ZXJDYXNlKCk7XHJcbiAgICByZXR1cm4gbmFtZSA9PT0gbm9ybWFsaXplZFNlY3Rpb24gfHwgbmFtZS5pbmNsdWRlcyhub3JtYWxpemVkU2VjdGlvbik7XHJcbiAgfSk7XHJcblxyXG4gIGlmICghcHJvZ3JhbW1lRm9sZGVyKSB7XHJcbiAgICByZXR1cm4gbnVsbDtcclxuICB9XHJcblxyXG4gIGF3YWl0IGVuc3VyZUNoaWxkcmVuKHByb2dyYW1tZUZvbGRlcik7XHJcbiAgcmV0dXJuIHByb2dyYW1tZUZvbGRlcjtcclxufTtcclxuXHJcbmNvbnN0IGZpbmRNZWdhRmlsZU5vZGUgPSAobm9kZSwgZmlsZUlkKSA9PiB7XHJcbiAgaWYgKCFub2RlIHx8ICFmaWxlSWQpIHtcclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxuXHJcbiAgaWYgKCFub2RlLmNoaWxkcmVuKSB7XHJcbiAgICBjb25zdCBkb3dubG9hZElkID0gbm9kZS5kb3dubG9hZElkID8/IFtdO1xyXG4gICAgcmV0dXJuIGRvd25sb2FkSWQuaW5jbHVkZXMoZmlsZUlkKSA/IG5vZGUgOiBudWxsO1xyXG4gIH1cclxuXHJcbiAgZm9yIChjb25zdCBjaGlsZCBvZiBub2RlLmNoaWxkcmVuKSB7XHJcbiAgICBjb25zdCBtYXRjaCA9IGZpbmRNZWdhRmlsZU5vZGUoY2hpbGQsIGZpbGVJZCk7XHJcbiAgICBpZiAobWF0Y2gpIHtcclxuICAgICAgcmV0dXJuIG1hdGNoO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcmV0dXJuIG51bGw7XHJcbn07XHJcblxyXG5jb25zdCBjb2xsZWN0QXVkaW9Ob2RlcyA9IChub2RlLCBmb2xkZXJOYW1lcyA9IFtdKSA9PiB7XHJcbiAgaWYgKCFub2RlKSB7XHJcbiAgICByZXR1cm4gW107XHJcbiAgfVxyXG5cclxuICBpZiAoIW5vZGUuY2hpbGRyZW4pIHtcclxuICAgIGNvbnN0IGhhc0F1ZGlvID0gQVVESU9fRklMRV9QQVRURVJOLnRlc3Qobm9kZS5uYW1lID8/IFwiXCIpO1xyXG4gICAgY29uc3QgdW5kaXNjbG9zZWQgPSAhbm9kZS5uYW1lO1xyXG4gICAgcmV0dXJuIGhhc0F1ZGlvIHx8IHVuZGlzY2xvc2VkID8gW3sgZmlsZTogbm9kZSwgZm9sZGVyTmFtZXMgfV0gOiBbXTtcclxuICB9XHJcblxyXG4gIGNvbnN0IG5leHROYW1lcyA9IG5vZGUubmFtZSA/IFsuLi5mb2xkZXJOYW1lcywgbm9kZS5uYW1lXSA6IGZvbGRlck5hbWVzO1xyXG4gIHJldHVybiBub2RlLmNoaWxkcmVuLmZsYXRNYXAoKGNoaWxkKSA9PiBjb2xsZWN0QXVkaW9Ob2RlcyhjaGlsZCwgbmV4dE5hbWVzKSk7XHJcbn07XHJcblxyXG5jb25zdCBpbmZlckZpbGVOYW1lID0gKHsgZmlsZU5vZGUsIGZvbGRlck5hbWVzLCB0aW1lc3RhbXAgfSkgPT4ge1xyXG4gIGlmIChmaWxlTm9kZT8ubmFtZSkge1xyXG4gICAgcmV0dXJuIGZpbGVOb2RlLm5hbWU7XHJcbiAgfVxyXG5cclxuICBjb25zdCBmb2xkZXJEYXRlID0gZm9sZGVyTmFtZXNcclxuICAgIC5zbGljZSgpXHJcbiAgICAucmV2ZXJzZSgpXHJcbiAgICAuZmluZCgocGFydCkgPT4gL1xcZHsxLDJ9Wy1cXHNdW0EtWmEtel17Myw5fVstXFxzXVxcZHsyLDR9Ly50ZXN0KHBhcnQpKTtcclxuXHJcbiAgaWYgKGZvbGRlckRhdGUpIHtcclxuICAgIHJldHVybiBgJHtmb2xkZXJEYXRlLnJlcGxhY2UoL1xccysvZywgXCItXCIpfS5tcDNgO1xyXG4gIH1cclxuXHJcbiAgaWYgKHRpbWVzdGFtcCkge1xyXG4gICAgY29uc3QgZGF0ZSA9IG5ldyBEYXRlKHRpbWVzdGFtcCAqIDEwMDApLnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgMTApO1xyXG4gICAgcmV0dXJuIGBtZWdhLXJlcGFpcmVkLSR7ZGF0ZX0ubXAzYDtcclxuICB9XHJcblxyXG4gIHJldHVybiBgbWVnYS1yZXBhaXJlZC0ke0RhdGUubm93KCl9Lm1wM2A7XHJcbn07XHJcblxyXG5jb25zdCBsb2FkU2hhcmVkRm9sZGVyID0gYXN5bmMgKHNoYXJlVXJsKSA9PiB7XHJcbiAgY29uc3Qgc3RvcmFnZSA9IGF3YWl0IGdldEF1dGhlbnRpY2F0ZWRTdG9yYWdlKCkuY2F0Y2goKCkgPT4gbnVsbCk7XHJcbiAgY29uc3QgZm9sZGVySWQgPSBwYXJzZUZvbGRlcklkRnJvbVNoYXJlVXJsKHNoYXJlVXJsKTtcclxuXHJcbiAgaWYgKHN0b3JhZ2UgJiYgZm9sZGVySWQpIHtcclxuICAgIGNvbnN0IGFjY291bnROb2RlID0gc3RvcmFnZS5maWxlcz8uW2ZvbGRlcklkXTtcclxuICAgIGlmIChhY2NvdW50Tm9kZSkge1xyXG4gICAgICBhd2FpdCBlbnN1cmVDaGlsZHJlbihhY2NvdW50Tm9kZSk7XHJcbiAgICAgIHJldHVybiBhY2NvdW50Tm9kZTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIGNvbnN0IGZvbGRlciA9IEZpbGUuZnJvbVVSTChzaGFyZVVybCk7XHJcbiAgcGF0Y2hNZWdhRm9sZGVyUm9vdChmb2xkZXIpO1xyXG4gIGF3YWl0IGZvbGRlci5sb2FkQXR0cmlidXRlcygpO1xyXG4gIHJldHVybiBmb2xkZXI7XHJcbn07XHJcblxyXG5jb25zdCBsb2NhdGVSZXBhaXJUYXJnZXQgPSBhc3luYyAoeyBzaGFyZVVybCwgc2VjdGlvbiwgYXVkaW9VcmwsIG1lZ2FGaWxlSWQsIHRpbWVzdGFtcCB9KSA9PiB7XHJcbiAgY29uc3QgcGFyc2VkID0gYXVkaW9VcmwgPyBwYXJzZU1lZ2FGaWxlVXJsKGF1ZGlvVXJsKSA6IG51bGw7XHJcbiAgY29uc3QgZmlsZUlkID0gbWVnYUZpbGVJZCA/PyBwYXJzZWQ/LmZpbGVJZCA/PyBudWxsO1xyXG4gIGNvbnN0IHN0b3JhZ2UgPSBhd2FpdCBnZXRBdXRoZW50aWNhdGVkU3RvcmFnZSgpLmNhdGNoKCgpID0+IG51bGwpO1xyXG5cclxuICBpZiAoc3RvcmFnZSAmJiBzZWN0aW9uKSB7XHJcbiAgICBjb25zdCBwcm9ncmFtbWVGb2xkZXIgPSBhd2FpdCBmaW5kUHJvZ3JhbW1lRm9sZGVyKHN0b3JhZ2UsIHNlY3Rpb24pO1xyXG4gICAgaWYgKHByb2dyYW1tZUZvbGRlcikge1xyXG4gICAgICBpZiAoZmlsZUlkKSB7XHJcbiAgICAgICAgY29uc3QgbWF0Y2ggPSBmaW5kTWVnYUZpbGVOb2RlKHByb2dyYW1tZUZvbGRlciwgZmlsZUlkKTtcclxuICAgICAgICBpZiAobWF0Y2gpIHtcclxuICAgICAgICAgIHJldHVybiB7IGZpbGVOb2RlOiBtYXRjaCwgcGFyZW50Rm9sZGVyOiBtYXRjaC5wYXJlbnQgPz8gcHJvZ3JhbW1lRm9sZGVyLCBzdG9yYWdlIH07XHJcbiAgICAgICAgfVxyXG4gICAgICB9XHJcblxyXG4gICAgICBjb25zdCBjYW5kaWRhdGVzID0gY29sbGVjdEF1ZGlvTm9kZXMocHJvZ3JhbW1lRm9sZGVyKTtcclxuICAgICAgY29uc3QgdGltZXN0YW1wTWF0Y2ggPSBjYW5kaWRhdGVzLmZpbmQoXHJcbiAgICAgICAgKGVudHJ5KSA9PlxyXG4gICAgICAgICAgdGltZXN0YW1wICE9IG51bGwgJiYgTnVtYmVyKGVudHJ5LmZpbGUudGltZXN0YW1wKSA9PT0gTnVtYmVyKHRpbWVzdGFtcCksXHJcbiAgICAgICk7XHJcbiAgICAgIGlmICh0aW1lc3RhbXBNYXRjaCkge1xyXG4gICAgICAgIHJldHVybiB7XHJcbiAgICAgICAgICBmaWxlTm9kZTogdGltZXN0YW1wTWF0Y2guZmlsZSxcclxuICAgICAgICAgIHBhcmVudEZvbGRlcjogdGltZXN0YW1wTWF0Y2guZmlsZS5wYXJlbnQgPz8gcHJvZ3JhbW1lRm9sZGVyLFxyXG4gICAgICAgICAgc3RvcmFnZSxcclxuICAgICAgICAgIGZvbGRlck5hbWVzOiB0aW1lc3RhbXBNYXRjaC5mb2xkZXJOYW1lcyxcclxuICAgICAgICB9O1xyXG4gICAgICB9XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBjb25zdCBzaGFyZWRGb2xkZXIgPSBhd2FpdCBsb2FkU2hhcmVkRm9sZGVyKHNoYXJlVXJsKTtcclxuICBpZiAoZmlsZUlkKSB7XHJcbiAgICBjb25zdCBtYXRjaCA9IGZpbmRNZWdhRmlsZU5vZGUoc2hhcmVkRm9sZGVyLCBmaWxlSWQpO1xyXG4gICAgaWYgKG1hdGNoKSB7XHJcbiAgICAgIHJldHVybiB7IGZpbGVOb2RlOiBtYXRjaCwgcGFyZW50Rm9sZGVyOiBtYXRjaC5wYXJlbnQgPz8gc2hhcmVkRm9sZGVyLCBzdG9yYWdlIH07XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBjb25zdCBzaGFyZWRDYW5kaWRhdGVzID0gY29sbGVjdEF1ZGlvTm9kZXMoc2hhcmVkRm9sZGVyKTtcclxuICBjb25zdCB0aW1lc3RhbXBNYXRjaCA9XHJcbiAgICB0aW1lc3RhbXAgIT0gbnVsbFxyXG4gICAgICA/IHNoYXJlZENhbmRpZGF0ZXMuZmluZChcclxuICAgICAgICAgIChlbnRyeSkgPT4gTnVtYmVyKGVudHJ5LmZpbGUudGltZXN0YW1wKSA9PT0gTnVtYmVyKHRpbWVzdGFtcCksXHJcbiAgICAgICAgKVxyXG4gICAgICA6IG51bGw7XHJcblxyXG4gIGlmICh0aW1lc3RhbXBNYXRjaCkge1xyXG4gICAgcmV0dXJuIHtcclxuICAgICAgZmlsZU5vZGU6IHRpbWVzdGFtcE1hdGNoLmZpbGUsXHJcbiAgICAgIHBhcmVudEZvbGRlcjogdGltZXN0YW1wTWF0Y2guZmlsZS5wYXJlbnQgPz8gc2hhcmVkRm9sZGVyLFxyXG4gICAgICBzdG9yYWdlLFxyXG4gICAgICBmb2xkZXJOYW1lczogdGltZXN0YW1wTWF0Y2guZm9sZGVyTmFtZXMsXHJcbiAgICB9O1xyXG4gIH1cclxuXHJcbiAgY29uc3QgdW5kaXNjbG9zZWQgPSBzaGFyZWRDYW5kaWRhdGVzLmZpbmQoXHJcbiAgICAoZW50cnkpID0+XHJcbiAgICAgICFlbnRyeS5maWxlLm5hbWUgJiZcclxuICAgICAgKHRpbWVzdGFtcCA9PSBudWxsIHx8IE51bWJlcihlbnRyeS5maWxlLnRpbWVzdGFtcCkgPT09IE51bWJlcih0aW1lc3RhbXApKSxcclxuICApO1xyXG5cclxuICBpZiAodW5kaXNjbG9zZWQpIHtcclxuICAgIHJldHVybiB7XHJcbiAgICAgIGZpbGVOb2RlOiB1bmRpc2Nsb3NlZC5maWxlLFxyXG4gICAgICBwYXJlbnRGb2xkZXI6IHVuZGlzY2xvc2VkLmZpbGUucGFyZW50ID8/IHNoYXJlZEZvbGRlcixcclxuICAgICAgc3RvcmFnZSxcclxuICAgICAgZm9sZGVyTmFtZXM6IHVuZGlzY2xvc2VkLmZvbGRlck5hbWVzLFxyXG4gICAgfTtcclxuICB9XHJcblxyXG4gIHRocm93IG5ldyBFcnJvcihcIkNvdWxkIG5vdCBsb2NhdGUgdGhlIE1FR0EgZmlsZSB0byByZXBhaXIuXCIpO1xyXG59O1xyXG5cclxuLyoqXHJcbiAqIERvd25sb2FkIHZpYSBhdXRoLCByZS11cGxvYWQgd2l0aCBhIHByb3BlciBmaWxlbmFtZSwgYW5kIHJlbW92ZSB0aGUgYnJva2VuIG5vZGUuXHJcbiAqL1xyXG5leHBvcnQgY29uc3QgcmVwYWlyTWVnYUZpbGUgPSBhc3luYyAoe1xyXG4gIHNoYXJlVXJsLFxyXG4gIHNlY3Rpb24sXHJcbiAgYXVkaW9VcmwsXHJcbiAgbWVnYUZpbGVJZCxcclxuICB0aW1lc3RhbXAsXHJcbiAgZHJ5UnVuID0gZmFsc2UsXHJcbn0pID0+IHtcclxuICByZXR1cm4gbWVnYVF1ZXVlLmFkZChhc3luYyAoKSA9PiB7XHJcbiAgICBpZiAoIXNoYXJlVXJsKSB7XHJcbiAgICB0aHJvdyBuZXcgRXJyb3IoXCJzaGFyZVVybCBpcyByZXF1aXJlZCB0byByZXBhaXIgYSBNRUdBIGZpbGUuXCIpO1xyXG4gIH1cclxuXHJcbiAgY29uc3Qgc3RvcmFnZSA9IGF3YWl0IGdldEF1dGhlbnRpY2F0ZWRTdG9yYWdlKCk7XHJcbiAgaWYgKCFzdG9yYWdlKSB7XHJcbiAgICB0aHJvdyBuZXcgRXJyb3IoXCJNRUdBIGxvZ2luIGlzIG5vdCBjb25maWd1cmVkLiBBZGQgTUVHQV9FTUFJTCBhbmQgTUVHQV9QQVNTV09SRCB0byAuZW52LlwiKTtcclxuICB9XHJcblxyXG4gIGNvbnN0IHRhcmdldCA9IGF3YWl0IGxvY2F0ZVJlcGFpclRhcmdldCh7IHNoYXJlVXJsLCBzZWN0aW9uLCBhdWRpb1VybCwgbWVnYUZpbGVJZCwgdGltZXN0YW1wIH0pO1xyXG4gIGNvbnN0IHsgZmlsZU5vZGUsIHBhcmVudEZvbGRlciwgZm9sZGVyTmFtZXMgPSBbXSB9ID0gdGFyZ2V0O1xyXG4gIGNvbnN0IGZpbGVOYW1lID0gaW5mZXJGaWxlTmFtZSh7IGZpbGVOb2RlLCBmb2xkZXJOYW1lcywgdGltZXN0YW1wOiBmaWxlTm9kZS50aW1lc3RhbXAgfSk7XHJcblxyXG4gIGlmIChkcnlSdW4pIHtcclxuICAgIHJldHVybiB7XHJcbiAgICAgIG9rOiB0cnVlLFxyXG4gICAgICBkcnlSdW46IHRydWUsXHJcbiAgICAgIHRpdGxlOiBmaWxlTmFtZSxcclxuICAgICAgbWVzc2FnZTogYFJlYWR5IHRvIHJlcGFpciBhcyBcIiR7ZmlsZU5hbWV9XCIgaW4gJHtzZWN0aW9uID8/IFwiTUVHQSBmb2xkZXJcIn0uYCxcclxuICAgIH07XHJcbiAgfVxyXG5cclxuICBjb25zb2xlLmxvZyhgW01FR0EgUmVwYWlyXSBEb3dubG9hZGluZyB1bmRpc2Nsb3NlZCBmaWxlIGZvciByZS11cGxvYWQgYXMgJHtmaWxlTmFtZX1gKTtcclxuXHJcbiAgY29uc3QgYnVmZmVyID0gYXdhaXQgZmlsZU5vZGUuZG93bmxvYWRCdWZmZXIoKTtcclxuICBpZiAoIWJ1ZmZlciB8fCBidWZmZXIubGVuZ3RoIDwgMjU2KSB7XHJcbiAgICB0aHJvdyBuZXcgRXJyb3IoXCJNRUdBIHJlcGFpciBkb3dubG9hZCByZXR1cm5lZCBhbiBlbXB0eSBmaWxlLlwiKTtcclxuICB9XHJcblxyXG4gIGNvbnN0IHRlbXBEaXIgPSBhd2FpdCBmcy5ta2R0ZW1wKHBhdGguam9pbihvcy50bXBkaXIoKSwgXCJtZWdhLXJlcGFpci1cIikpO1xyXG4gIGNvbnN0IHRlbXBQYXRoID0gcGF0aC5qb2luKHRlbXBEaXIsIGZpbGVOYW1lKTtcclxuXHJcbiAgdHJ5IHtcclxuICAgIGF3YWl0IGZzLndyaXRlRmlsZSh0ZW1wUGF0aCwgYnVmZmVyKTtcclxuXHJcbiAgICBjb25zdCB1cGxvYWRlZEZpbGUgPSBhd2FpdCBwYXJlbnRGb2xkZXJcclxuICAgICAgLnVwbG9hZChcclxuICAgICAgICB7XHJcbiAgICAgICAgICBuYW1lOiBmaWxlTmFtZSxcclxuICAgICAgICAgIHNpemU6IGJ1ZmZlci5sZW5ndGgsXHJcbiAgICAgICAgfSxcclxuICAgICAgICBidWZmZXIsXHJcbiAgICAgIClcclxuICAgICAgLmNvbXBsZXRlO1xyXG5cclxuICAgIHRyeSB7XHJcbiAgICAgIGF3YWl0IGZpbGVOb2RlLmRlbGV0ZSh0cnVlKTtcclxuICAgIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICAgIGNvbnNvbGUud2FybihcIltNRUdBIFJlcGFpcl0gQ291bGQgbm90IGRlbGV0ZSBvbGQgbm9kZTpcIiwgZXJyb3IgaW5zdGFuY2VvZiBFcnJvciA/IGVycm9yLm1lc3NhZ2UgOiBlcnJvcik7XHJcbiAgICB9XHJcblxyXG4gICAgY29uc3QgcmVwYWlyZWRBdWRpb1VybCA9IGF3YWl0IHVwbG9hZGVkRmlsZS5saW5rKCk7XHJcblxyXG4gICAgcmV0dXJuIHtcclxuICAgICAgb2s6IHRydWUsXHJcbiAgICAgIHRpdGxlOiB1cGxvYWRlZEZpbGUubmFtZSA/PyBmaWxlTmFtZSxcclxuICAgICAgYXVkaW9Vcmw6IHJlcGFpcmVkQXVkaW9VcmwsXHJcbiAgICAgIHNpemU6IGJ1ZmZlci5sZW5ndGgsXHJcbiAgICAgIHNlY3Rpb24sXHJcbiAgICAgIG1lc3NhZ2U6IGBSZXBhaXJlZCBhbmQgcmUtdXBsb2FkZWQgXCIke3VwbG9hZGVkRmlsZS5uYW1lID8/IGZpbGVOYW1lfVwiIHRvIE1FR0EuYCxcclxuICAgIH07XHJcbiAgfSBmaW5hbGx5IHtcclxuICAgICAgYXdhaXQgZnMucm0odGVtcERpciwgeyByZWN1cnNpdmU6IHRydWUsIGZvcmNlOiB0cnVlIH0pLmNhdGNoKCgpID0+IHVuZGVmaW5lZCk7XHJcbiAgICB9XHJcbiAgfSk7XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgdHJ5UmVwYWlyTWVnYUZyb21VcmwgPSBhc3luYyAoYXVkaW9VcmwsIG9wdGlvbnMgPSB7fSkgPT4ge1xyXG4gIGNvbnN0IHBhcnNlZCA9IHBhcnNlTWVnYUZpbGVVcmwoYXVkaW9VcmwpO1xyXG4gIGlmICghcGFyc2VkKSB7XHJcbiAgICByZXR1cm4gbnVsbDtcclxuICB9XHJcblxyXG4gIGNvbnN0IHNoYXJlVXJsID0gTUVHQV9GT0xERVJfU0hBUkVfVVJMUy5maW5kKCh1cmwpID0+IHVybC5pbmNsdWRlcyhgL2ZvbGRlci8ke3BhcnNlZC5mb2xkZXJJZH0jYCkpO1xyXG4gIGlmICghc2hhcmVVcmwpIHtcclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxuXHJcbiAgdHJ5IHtcclxuICAgIHJldHVybiBhd2FpdCByZXBhaXJNZWdhRmlsZSh7XHJcbiAgICAgIHNoYXJlVXJsLFxyXG4gICAgICBhdWRpb1VybCxcclxuICAgICAgbWVnYUZpbGVJZDogcGFyc2VkLmZpbGVJZCxcclxuICAgICAgLi4ub3B0aW9ucyxcclxuICAgIH0pO1xyXG4gIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICBjb25zb2xlLndhcm4oXCJbTUVHQSBSZXBhaXJdIEF1dG8tcmVwYWlyIGZhaWxlZDpcIiwgZXJyb3IgaW5zdGFuY2VvZiBFcnJvciA/IGVycm9yLm1lc3NhZ2UgOiBlcnJvcik7XHJcbiAgICByZXR1cm4gbnVsbDtcclxuICB9XHJcbn07XHJcblxyXG5jb25zdCBjb3VudFNoYXJlZEZvbGRlciA9IGFzeW5jIChzaGFyZVVybCwgbGltaXQgPSAxMDApID0+IHtcclxuICBjb25zdCBmb2xkZXIgPSBhd2FpdCBsb2FkU2hhcmVkRm9sZGVyKHNoYXJlVXJsKTtcclxuICBjb25zdCBlbnRyaWVzID0gY29sbGVjdEF1ZGlvTm9kZXMoZm9sZGVyKTtcclxuICBjb25zdCBuZWVkc1JlcGFpciA9IGVudHJpZXMuZmlsdGVyKChlbnRyeSkgPT4gIWVudHJ5LmZpbGUubmFtZSkubGVuZ3RoO1xyXG4gIHJldHVybiB7XHJcbiAgICB0b3RhbDogTWF0aC5taW4oZW50cmllcy5sZW5ndGgsIGxpbWl0KSxcclxuICAgIG5lZWRzUmVwYWlyLFxyXG4gIH07XHJcbn07XHJcblxyXG5jb25zdCBjb3VudEFjY291bnRTZWN0aW9uID0gYXN5bmMgKHN0b3JhZ2UsIHNlY3Rpb24sIGxpbWl0ID0gMTAwKSA9PiB7XHJcbiAgY29uc3QgcHJvZ3JhbW1lRm9sZGVyID0gYXdhaXQgZmluZFByb2dyYW1tZUZvbGRlcihzdG9yYWdlLCBzZWN0aW9uKTtcclxuICBpZiAoIXByb2dyYW1tZUZvbGRlcikge1xyXG4gICAgcmV0dXJuIHsgdG90YWw6IDAsIG5lZWRzUmVwYWlyOiAwIH07XHJcbiAgfVxyXG5cclxuICBjb25zdCBlbnRyaWVzID0gY29sbGVjdEF1ZGlvTm9kZXMocHJvZ3JhbW1lRm9sZGVyKTtcclxuICBjb25zdCBuZWVkc1JlcGFpciA9IGVudHJpZXMuZmlsdGVyKChlbnRyeSkgPT4gIWVudHJ5LmZpbGUubmFtZSkubGVuZ3RoO1xyXG4gIHJldHVybiB7XHJcbiAgICB0b3RhbDogTWF0aC5taW4oZW50cmllcy5sZW5ndGgsIGxpbWl0KSxcclxuICAgIG5lZWRzUmVwYWlyLFxyXG4gIH07XHJcbn07XHJcblxyXG4vKipcclxuICogUmVhZC1vbmx5IGNvbXBhcmUgb2Ygc2hhcmVkLWZvbGRlciBsaXN0aW5ncyB2cyBhdXRoZW50aWNhdGVkIGFjY291bnQgZm9sZGVycy5cclxuICovXHJcbmV4cG9ydCBjb25zdCB2ZXJpZnlNZWdhU2hhcmVkRm9sZGVycyA9IGFzeW5jICh7XHJcbiAgZm9sZGVyTGlua3MgPSBNRUdBX0ZPTERFUl9TSEFSRV9VUkxTLm1hcCgoc2hhcmVVcmwsIGluZGV4KSA9PiAoe1xyXG4gICAgc2VjdGlvbjogW1wiTW9ybmluZ1wiLCBcIkp1bXVhaFwiLCBcIlNodWJndXphcmlcIiwgXCJTcGVjaWFsXCIsIFwiSmFsc2FcIl1baW5kZXhdID8/IGBGb2xkZXIgJHtpbmRleCArIDF9YCxcclxuICAgIHNoYXJlVXJsLFxyXG4gIH0pKSxcclxuICBsaW1pdCA9IDEwMCxcclxufSA9IHt9KSA9PiB7XHJcbiAgY29uc3Qgc3RvcmFnZSA9IGF3YWl0IGdldEF1dGhlbnRpY2F0ZWRTdG9yYWdlKCkuY2F0Y2goKCkgPT4gbnVsbCk7XHJcblxyXG4gIGNvbnN0IHNlY3Rpb25zID0gYXdhaXQgUHJvbWlzZS5hbGwoXHJcbiAgICBmb2xkZXJMaW5rcy5tYXAoYXN5bmMgKHsgc2VjdGlvbiwgc2hhcmVVcmwgfSkgPT4ge1xyXG4gICAgICBjb25zdCBzaGFyZWQgPSBhd2FpdCBjb3VudFNoYXJlZEZvbGRlcihzaGFyZVVybCwgbGltaXQpLmNhdGNoKChlcnJvcikgPT4gKHtcclxuICAgICAgICB0b3RhbDogMCxcclxuICAgICAgICBuZWVkc1JlcGFpcjogMCxcclxuICAgICAgICBlcnJvcjogZXJyb3IgaW5zdGFuY2VvZiBFcnJvciA/IGVycm9yLm1lc3NhZ2UgOiBTdHJpbmcoZXJyb3IpLFxyXG4gICAgICB9KSk7XHJcblxyXG4gICAgICBjb25zdCBhY2NvdW50ID0gc3RvcmFnZVxyXG4gICAgICAgID8gYXdhaXQgY291bnRBY2NvdW50U2VjdGlvbihzdG9yYWdlLCBzZWN0aW9uLCBsaW1pdCkuY2F0Y2goKCkgPT4gKHsgdG90YWw6IDAsIG5lZWRzUmVwYWlyOiAwIH0pKVxyXG4gICAgICAgIDogeyB0b3RhbDogMCwgbmVlZHNSZXBhaXI6IDAgfTtcclxuXHJcbiAgICAgIGNvbnN0IHNoYXJlZFRvdGFsID0gc2hhcmVkLnRvdGFsID8/IDA7XHJcbiAgICAgIGNvbnN0IGFjY291bnRUb3RhbCA9IGFjY291bnQudG90YWwgPz8gMDtcclxuICAgICAgY29uc3Qgc2hhcmVkTmVlZHNSZXBhaXIgPSBzaGFyZWQubmVlZHNSZXBhaXIgPz8gMDtcclxuICAgICAgY29uc3QgYWNjb3VudE5lZWRzUmVwYWlyID0gYWNjb3VudC5uZWVkc1JlcGFpciA/PyAwO1xyXG5cclxuICAgICAgbGV0IHN0YXR1cyA9IFwib2tcIjtcclxuICAgICAgaWYgKHNoYXJlZC5lcnJvcikge1xyXG4gICAgICAgIHN0YXR1cyA9IFwiZXJyb3JcIjtcclxuICAgICAgfSBlbHNlIGlmIChzaGFyZWROZWVkc1JlcGFpciA+IDAgfHwgYWNjb3VudE5lZWRzUmVwYWlyID4gMCkge1xyXG4gICAgICAgIHN0YXR1cyA9IFwibmVlZHNfcmVwYWlyXCI7XHJcbiAgICAgIH0gZWxzZSBpZiAoc3RvcmFnZSAmJiBNYXRoLmFicyhzaGFyZWRUb3RhbCAtIGFjY291bnRUb3RhbCkgPiAyKSB7XHJcbiAgICAgICAgc3RhdHVzID0gXCJtaXNtYXRjaFwiO1xyXG4gICAgICB9XHJcblxyXG4gICAgICByZXR1cm4ge1xyXG4gICAgICAgIHNlY3Rpb24sXHJcbiAgICAgICAgc2hhcmVVcmwsXHJcbiAgICAgICAgc2hhcmVkQ291bnQ6IHNoYXJlZFRvdGFsLFxyXG4gICAgICAgIGFjY291bnRDb3VudDogYWNjb3VudFRvdGFsLFxyXG4gICAgICAgIHNoYXJlZE5lZWRzUmVwYWlyLFxyXG4gICAgICAgIGFjY291bnROZWVkc1JlcGFpcixcclxuICAgICAgICBzdGF0dXMsXHJcbiAgICAgICAgZXJyb3I6IHNoYXJlZC5lcnJvcixcclxuICAgICAgICBtZXNzYWdlOlxyXG4gICAgICAgICAgc3RhdHVzID09PSBcIm9rXCJcclxuICAgICAgICAgICAgPyBgU2hhcmVkIGxpbmsgbWF0Y2hlcyBhY2NvdW50ICgke3NoYXJlZFRvdGFsfSBmaWxlcykuYFxyXG4gICAgICAgICAgICA6IHN0YXR1cyA9PT0gXCJuZWVkc19yZXBhaXJcIlxyXG4gICAgICAgICAgICAgID8gYCR7TWF0aC5tYXgoc2hhcmVkTmVlZHNSZXBhaXIsIGFjY291bnROZWVkc1JlcGFpcil9IHVuZGlzY2xvc2VkIGZpbGUocykgbmVlZCByZXBhaXIuYFxyXG4gICAgICAgICAgICAgIDogc3RhdHVzID09PSBcIm1pc21hdGNoXCJcclxuICAgICAgICAgICAgICAgID8gYFNoYXJlZCAoJHtzaGFyZWRUb3RhbH0pIHZzIGFjY291bnQgKCR7YWNjb3VudFRvdGFsfSkgY291bnRzIGRpZmZlci5gXHJcbiAgICAgICAgICAgICAgICA6IHNoYXJlZC5lcnJvciA/PyBcIlNoYXJlIGZvbGRlciBjb3VsZCBub3QgYmUgcmVhZC5cIixcclxuICAgICAgfTtcclxuICAgIH0pLFxyXG4gICk7XHJcblxyXG4gIGNvbnN0IG5lZWRzUmVwYWlyQ291bnQgPSBzZWN0aW9ucy5yZWR1Y2UoXHJcbiAgICAodG90YWwsIGVudHJ5KSA9PiB0b3RhbCArIE1hdGgubWF4KGVudHJ5LnNoYXJlZE5lZWRzUmVwYWlyLCBlbnRyeS5hY2NvdW50TmVlZHNSZXBhaXIpLFxyXG4gICAgMCxcclxuICApO1xyXG4gIGNvbnN0IG1pc21hdGNoQ291bnQgPSBzZWN0aW9ucy5maWx0ZXIoKGVudHJ5KSA9PiBlbnRyeS5zdGF0dXMgPT09IFwibWlzbWF0Y2hcIikubGVuZ3RoO1xyXG4gIGNvbnN0IGVycm9yQ291bnQgPSBzZWN0aW9ucy5maWx0ZXIoKGVudHJ5KSA9PiBlbnRyeS5zdGF0dXMgPT09IFwiZXJyb3JcIikubGVuZ3RoO1xyXG5cclxuICByZXR1cm4ge1xyXG4gICAgb2s6IGVycm9yQ291bnQgPT09IDAsXHJcbiAgICBhdXRoZW50aWNhdGVkOiBCb29sZWFuKHN0b3JhZ2UpLFxyXG4gICAgbmVlZHNSZXBhaXJDb3VudCxcclxuICAgIG1pc21hdGNoQ291bnQsXHJcbiAgICBlcnJvckNvdW50LFxyXG4gICAgc2VjdGlvbnMsXHJcbiAgICBtZXNzYWdlOlxyXG4gICAgICBlcnJvckNvdW50ID4gMFxyXG4gICAgICAgID8gYCR7ZXJyb3JDb3VudH0gZm9sZGVyKHMpIGNvdWxkIG5vdCBiZSB2ZXJpZmllZC5gXHJcbiAgICAgICAgOiBuZWVkc1JlcGFpckNvdW50ID4gMFxyXG4gICAgICAgICAgPyBgJHtuZWVkc1JlcGFpckNvdW50fSB1bmRpc2Nsb3NlZCBmaWxlKHMpIGZsYWdnZWQgZm9yIHJlcGFpci5gXHJcbiAgICAgICAgICA6IG1pc21hdGNoQ291bnQgPiAwXHJcbiAgICAgICAgICAgID8gYCR7bWlzbWF0Y2hDb3VudH0gZm9sZGVyKHMpIGhhdmUgY291bnQgbWlzbWF0Y2hlcy5gXHJcbiAgICAgICAgICAgIDogXCJBbGwgc2hhcmVkIE1FR0EgZm9sZGVycyBsb29rIGluIHN5bmMgd2l0aCB0aGUgYWNjb3VudC5cIixcclxuICB9O1xyXG59O1xyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXG1lZ2EtcXVldWUuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9tZWdhLXF1ZXVlLmpzXCI7LyoqXG4gKiBtZWdhLXF1ZXVlLmpzXG4gKiBcbiAqIFByb3ZpZGVzIGEgc2VxdWVudGlhbCBxdWV1ZSB3aXRoIGEgbWFuZGF0b3J5IGRlbGF5IGJldHdlZW4gdGFzayBleGVjdXRpb25zLlxuICogVGhpcyBlbnN1cmVzIHdlIGRvbid0IGhpdCBNRUdBJ3MgcmF0ZSBsaW1pdHMgd2hlbiBwcm9jZXNzaW5nIGJ1bGsgdXBsb2FkcyBvciByZXBhaXJzLlxuICovXG5cbmNvbnN0IFFVRVVFX0RFTEFZX01TID0gMTAwMDA7IC8vIDEwIHNlY29uZHNcblxuY2xhc3MgTWVnYVF1ZXVlIHtcbiAgY29uc3RydWN0b3IoZGVsYXlNcyA9IFFVRVVFX0RFTEFZX01TKSB7XG4gICAgdGhpcy5kZWxheU1zID0gZGVsYXlNcztcbiAgICB0aGlzLnF1ZXVlID0gW107XG4gICAgdGhpcy5pc1Byb2Nlc3NpbmcgPSBmYWxzZTtcbiAgfVxuXG4gIC8qKlxuICAgKiBBZGRzIGEgdGFzayB0byB0aGUgcXVldWUgYW5kIHJldHVybnMgYSBwcm9taXNlIHRoYXQgcmVzb2x2ZXNcbiAgICogd2hlbiB0aGUgdGFzayBjb21wbGV0ZXMuXG4gICAqIFxuICAgKiBAcGFyYW0ge0Z1bmN0aW9ufSB0YXNrRm4gQW4gYXN5bmMgZnVuY3Rpb24gdG8gZXhlY3V0ZVxuICAgKi9cbiAgYWRkKHRhc2tGbikge1xuICAgIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgICB0aGlzLnF1ZXVlLnB1c2goe1xuICAgICAgICB0YXNrRm4sXG4gICAgICAgIHJlc29sdmUsXG4gICAgICAgIHJlamVjdFxuICAgICAgfSk7XG4gICAgICBcbiAgICAgIHRoaXMuX3Byb2Nlc3NOZXh0KCk7XG4gICAgfSk7XG4gIH1cblxuICBhc3luYyBfcHJvY2Vzc05leHQoKSB7XG4gICAgaWYgKHRoaXMuaXNQcm9jZXNzaW5nIHx8IHRoaXMucXVldWUubGVuZ3RoID09PSAwKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgdGhpcy5pc1Byb2Nlc3NpbmcgPSB0cnVlO1xuICAgIGNvbnN0IHsgdGFza0ZuLCByZXNvbHZlLCByZWplY3QgfSA9IHRoaXMucXVldWUuc2hpZnQoKTtcblxuICAgIHRyeSB7XG4gICAgICBjb25zdCByZXN1bHQgPSBhd2FpdCB0YXNrRm4oKTtcbiAgICAgIHJlc29sdmUocmVzdWx0KTtcbiAgICB9IGNhdGNoIChlcnIpIHtcbiAgICAgIHJlamVjdChlcnIpO1xuICAgIH0gZmluYWxseSB7XG4gICAgICAvLyBXYWl0IGZvciB0aGUgbWFuZGF0b3J5IGRlbGF5IGJlZm9yZSBwcm9jZXNzaW5nIHRoZSBuZXh0IGl0ZW1cbiAgICAgIGlmICh0aGlzLnF1ZXVlLmxlbmd0aCA+IDApIHtcbiAgICAgICAgY29uc29sZS5sb2coYFtNZWdhUXVldWVdIFdhaXRpbmcgJHt0aGlzLmRlbGF5TXMgLyAxMDAwfSBzZWNvbmRzIGJlZm9yZSBuZXh0IHRhc2suLi5gKTtcbiAgICAgICAgYXdhaXQgbmV3IFByb21pc2UociA9PiBzZXRUaW1lb3V0KHIsIHRoaXMuZGVsYXlNcykpO1xuICAgICAgfVxuICAgICAgdGhpcy5pc1Byb2Nlc3NpbmcgPSBmYWxzZTtcbiAgICAgIHRoaXMuX3Byb2Nlc3NOZXh0KCk7XG4gICAgfVxuICB9XG59XG5cbi8vIEV4cG9ydCBhIHNpbmdsZXRvbiBxdWV1ZSBpbnN0YW5jZVxuZXhwb3J0IGNvbnN0IG1lZ2FRdWV1ZSA9IG5ldyBNZWdhUXVldWUoKTtcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxccHJlcGFyZWQtYXVkaW8tc3RvcmUuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9wcmVwYXJlZC1hdWRpby1zdG9yZS5qc1wiO2ltcG9ydCBwYXRoIGZyb20gXCJub2RlOnBhdGhcIjtcclxuaW1wb3J0IGZzIGZyb20gXCJub2RlOmZzL3Byb21pc2VzXCI7XHJcbmltcG9ydCB7IHJlc29sdmVGcm9tUm9vdCB9IGZyb20gXCIuL2NhcHRpdmF0ZS9zaGFyZWQuanNcIjtcclxuXHJcbmNvbnN0IHNhbml0aXplS2V5ID0gKGtleSkgPT4gU3RyaW5nKGtleSA/PyBcImF1ZGlvXCIpLnJlcGxhY2UoL1teYS16QS1aMC05Xy1dL2csIFwiX1wiKSB8fCBcImF1ZGlvXCI7XHJcblxyXG5jb25zdCBnZXRQcmVwYXJlZERpciA9ICgpID0+IHJlc29sdmVGcm9tUm9vdChcImRhdGFcIiwgXCJ0ZW1wXCIsIFwicHJlcGFyZWRcIik7XHJcblxyXG5leHBvcnQgY29uc3QgZ2V0UHJlcGFyZWRBdWRpb1BhdGggPSAoa2V5KSA9PiBwYXRoLmpvaW4oZ2V0UHJlcGFyZWREaXIoKSwgYCR7c2FuaXRpemVLZXkoa2V5KX0ubXAzYCk7XHJcblxyXG5leHBvcnQgY29uc3Qgc2F2ZVByZXBhcmVkQXVkaW8gPSBhc3luYyAoa2V5LCBidWZmZXIpID0+IHtcclxuICBjb25zdCBzYWZlS2V5ID0gc2FuaXRpemVLZXkoa2V5KTtcclxuICBjb25zdCBkaXIgPSBnZXRQcmVwYXJlZERpcigpO1xyXG4gIGF3YWl0IGZzLm1rZGlyKGRpciwgeyByZWN1cnNpdmU6IHRydWUgfSk7XHJcbiAgY29uc3QgZmlsZVBhdGggPSBwYXRoLmpvaW4oZGlyLCBgJHtzYWZlS2V5fS5tcDNgKTtcclxuICBhd2FpdCBmcy53cml0ZUZpbGUoZmlsZVBhdGgsIGJ1ZmZlcik7XHJcbiAgcmV0dXJuIHNhZmVLZXk7XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgcmVhZFByZXBhcmVkQXVkaW8gPSBhc3luYyAoa2V5KSA9PiBmcy5yZWFkRmlsZShnZXRQcmVwYXJlZEF1ZGlvUGF0aChrZXkpKTtcclxuXHJcbmV4cG9ydCBjb25zdCBwcmVwYXJlZEF1ZGlvRXhpc3RzID0gYXN5bmMgKGtleSkgPT4ge1xyXG4gIHRyeSB7XHJcbiAgICBhd2FpdCBmcy5hY2Nlc3MoZ2V0UHJlcGFyZWRBdWRpb1BhdGgoa2V5KSk7XHJcbiAgICByZXR1cm4gdHJ1ZTtcclxuICB9IGNhdGNoIHtcclxuICAgIHJldHVybiBmYWxzZTtcclxuICB9XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3QgZGVsZXRlUHJlcGFyZWRBdWRpbyA9IGFzeW5jIChrZXkpID0+IHtcclxuICB0cnkge1xyXG4gICAgYXdhaXQgZnMudW5saW5rKGdldFByZXBhcmVkQXVkaW9QYXRoKGtleSkpO1xyXG4gIH0gY2F0Y2gge1xyXG4gICAgLy8gaWdub3JlIG1pc3NpbmcgZmlsZXNcclxuICB9XHJcbn07XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxccHVibGlzaC1icmlkZ2UuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9wdWJsaXNoLWJyaWRnZS5qc1wiO2ltcG9ydCB7IGdldENhcHRpdmF0ZVJ1bnRpbWVTdGF0dXMgfSBmcm9tIFwiLi9jYXB0aXZhdGUvcnVudGltZS5qc1wiO1xyXG5pbXBvcnQgeyBleGVjdXRlTG9jYWxQdWJsaXNoIH0gZnJvbSBcIi4vbG9jYWwtcHVibGlzaC1zZXJ2aWNlLmpzXCI7XHJcblxyXG5leHBvcnQgY29uc3QgcnVuUHVibGlzaEJyaWRnZSA9IGFzeW5jIChwYXlsb2FkKSA9PlxyXG4gIGV4ZWN1dGVMb2NhbFB1Ymxpc2goe1xyXG4gICAgcmV2aWV3SXRlbUlkOiBwYXlsb2FkLnJldmlld0l0ZW1JZCxcclxuICAgIG1ldGFkYXRhOiBwYXlsb2FkLm1ldGFkYXRhLFxyXG4gICAgYXVkaW9Vcmw6IHBheWxvYWQuYXVkaW9VcmwsXHJcbiAgICBwcmVwYXJlZEF1ZGlvS2V5OiBwYXlsb2FkLnByZXBhcmVkQXVkaW9LZXksXHJcbiAgICBkZXN0aW5hdGlvbnM6IHBheWxvYWQuZGVzdGluYXRpb25zLFxyXG4gICAgY2xvdWREcml2ZUNvbmZpZzogcGF5bG9hZC5jbG91ZERyaXZlQ29uZmlnLFxyXG4gICAgcG9kY2FzdEZlZWRDb25maWc6IHBheWxvYWQucG9kY2FzdEZlZWRDb25maWcsXHJcbiAgfSk7XHJcblxyXG5leHBvcnQgY29uc3QgcmVhZFB1Ymxpc2hCcmlkZ2VSdW50aW1lID0gYXN5bmMgKCkgPT4gKHtcclxuICBjYXB0aXZhdGU6IGF3YWl0IGdldENhcHRpdmF0ZVJ1bnRpbWVTdGF0dXMoKSxcclxufSk7XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcYXVkaW8tcGlwZWxpbmUtcHJvZ3Jlc3MuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9hdWRpby1waXBlbGluZS1wcm9ncmVzcy5qc1wiO2V4cG9ydCBjb25zdCBQSVBFTElORV9TVEVQUyA9IFtcclxuICB7IGlkOiBcImFydHdvcmtcIiwgbGFiZWw6IFwiTG9hZGluZyBhcnR3b3JrXCIgfSxcclxuICB7IGlkOiBcImV4dHJhY3RcIiwgbGFiZWw6IFwiRXh0cmFjdGluZyBzb3VyY2UgYXVkaW9cIiB9LFxyXG4gIHsgaWQ6IFwidHJhbnNjb2RlXCIsIGxhYmVsOiBcIlRyYW5zY29kaW5nIHRvIDY0a2JwcyBzdGVyZW9cIiB9LFxyXG4gIHsgaWQ6IFwibWV0YWRhdGFcIiwgbGFiZWw6IFwiRW1iZWRkaW5nIElEMyBtZXRhZGF0YVwiIH0sXHJcbiAgeyBpZDogXCJkb3dubG9hZFwiLCBsYWJlbDogXCJQcmVwYXJpbmcgZG93bmxvYWRcIiB9LFxyXG5dO1xyXG5cclxuLyoqXHJcbiAqIEBwYXJhbSB7aW1wb3J0KFwiaHR0cFwiKS5TZXJ2ZXJSZXNwb25zZX0gcmVzXHJcbiAqIEBwYXJhbSB7eyBzdGVwOiBzdHJpbmc7IHN0YXR1cz86IHN0cmluZzsgbWVzc2FnZT86IHN0cmluZzsgcGVyY2VudD86IG51bWJlciB9fSBldmVudFxyXG4gKi9cclxuZXhwb3J0IGNvbnN0IHdyaXRlUGlwZWxpbmVQcm9ncmVzcyA9IChyZXMsIGV2ZW50KSA9PiB7XHJcbiAgaWYgKHJlcy53cml0YWJsZUVuZGVkKSB7XHJcbiAgICByZXR1cm47XHJcbiAgfVxyXG5cclxuICByZXMud3JpdGUoYFBST0dSRVNTOiR7SlNPTi5zdHJpbmdpZnkoZXZlbnQpfVxcbmApO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGJlZ2luUHJvZ3Jlc3NTdHJlYW0gPSAocmVzKSA9PiB7XHJcbiAgcmVzLnN0YXR1c0NvZGUgPSAyMDA7XHJcbiAgcmVzLnNldEhlYWRlcihcIkNvbnRlbnQtVHlwZVwiLCBcImFwcGxpY2F0aW9uL3ZuZC5oaWxhbC5hdWRpby1wcm9ncmVzc1wiKTtcclxuICByZXMuc2V0SGVhZGVyKFwiQ2FjaGUtQ29udHJvbFwiLCBcIm5vLXN0b3JlXCIpO1xyXG4gIHJlcy5zZXRIZWFkZXIoXCJDb25uZWN0aW9uXCIsIFwia2VlcC1hbGl2ZVwiKTtcclxufTtcclxuXHJcbmV4cG9ydCBjb25zdCBlbmRQcm9ncmVzc1N0cmVhbVdpdGhBdWRpbyA9IChyZXMsIGF1ZGlvQnVmZmVyKSA9PiB7XHJcbiAgcmVzLndyaXRlKFwiQklOQVJZOlxcblwiKTtcclxuICByZXMuZW5kKGF1ZGlvQnVmZmVyKTtcclxufTtcclxuXHJcbmV4cG9ydCBjb25zdCBlbmRQcm9ncmVzc1N0cmVhbVdpdGhFcnJvciA9IChyZXMsIGVycm9yKSA9PiB7XHJcbiAgaWYgKCFyZXMuaGVhZGVyc1NlbnQpIHtcclxuICAgIHJlcy5zdGF0dXNDb2RlID0gNTAwO1xyXG4gICAgcmVzLnNldEhlYWRlcihcIkNvbnRlbnQtVHlwZVwiLCBcImFwcGxpY2F0aW9uL2pzb25cIik7XHJcbiAgICByZXMuZW5kKFxyXG4gICAgICBKU09OLnN0cmluZ2lmeSh7XHJcbiAgICAgICAgb2s6IGZhbHNlLFxyXG4gICAgICAgIGVycm9yOiBlcnJvciBpbnN0YW5jZW9mIEVycm9yID8gZXJyb3IubWVzc2FnZSA6IFN0cmluZyhlcnJvciksXHJcbiAgICAgIH0pLFxyXG4gICAgKTtcclxuICAgIHJldHVybjtcclxuICB9XHJcblxyXG4gIHJlcy53cml0ZShcclxuICAgIGBQUk9HUkVTUzoke0pTT04uc3RyaW5naWZ5KHtcclxuICAgICAgc3RlcDogXCJlcnJvclwiLFxyXG4gICAgICBzdGF0dXM6IFwiZXJyb3JcIixcclxuICAgICAgbWVzc2FnZTogZXJyb3IgaW5zdGFuY2VvZiBFcnJvciA/IGVycm9yLm1lc3NhZ2UgOiBTdHJpbmcoZXJyb3IpLFxyXG4gICAgICBwZXJjZW50OiAwLFxyXG4gICAgfSl9XFxuYCxcclxuICApO1xyXG4gIHJlcy5lbmQoKTtcclxufTtcclxuIiwgImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclxcXFxtZWdhLXNjYW4tc2VydmljZS5qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvd29ya2VyL21lZ2Etc2Nhbi1zZXJ2aWNlLmpzXCI7aW1wb3J0IHsgRmlsZSB9IGZyb20gXCJtZWdhanNcIjtcclxuaW1wb3J0IHsgcGF0Y2hNZWdhRm9sZGVyUm9vdCB9IGZyb20gXCIuL21lZ2Etc2hhcmVkLXV0aWxzLmpzXCI7XHJcbmltcG9ydCB7IGdldEF1dGhlbnRpY2F0ZWRTdG9yYWdlIH0gZnJvbSBcIi4vbWVnYS1hdXRoLmpzXCI7XHJcblxyXG5jb25zdCBBVURJT19GSUxFX1BBVFRFUk4gPSAvXFwuKG1wM3xtNGF8YWFjfHdhdnxvZ2cpJC9pO1xyXG5cclxuY29uc3QgTU9OVEhfSU5ERVggPSB7XHJcbiAgamFuOiAwLCBqYW51YXJ5OiAwLFxyXG4gIGZlYjogMSwgZmVicnVhcnk6IDEsXHJcbiAgbWFyOiAyLCBtYXJjaDogMixcclxuICBhcHI6IDMsIGFwcmlsOiAzLFxyXG4gIG1heTogNCxcclxuICBqdW46IDUsIGp1bmU6IDUsXHJcbiAganVsOiA2LCBqdWx5OiA2LFxyXG4gIGF1ZzogNywgYXVndXN0OiA3LFxyXG4gIHNlcDogOCwgc2VwdDogOCwgc2VwdGVtYmVyOiA4LFxyXG4gIG9jdDogOSwgb2N0b2JlcjogOSxcclxuICBub3Y6IDEwLCBub3ZlbWJlcjogMTAsXHJcbiAgZGVjOiAxMSwgZGVjZW1iZXI6IDExLFxyXG59O1xyXG5cclxuLy8gXHUyNTAwXHUyNTAwXHUyNTAwIERhdGUgaGVscGVycyBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcclxuXHJcbmNvbnN0IHBhcnNlUmVjb3JkZWREYXRlRnJvbVRpdGxlID0gKHRpdGxlKSA9PiB7XHJcbiAgaWYgKCF0aXRsZSkgcmV0dXJuIHVuZGVmaW5lZDtcclxuXHJcbiAgY29uc3Qgc3BhY2VkTWF0Y2ggPSB0aXRsZS5tYXRjaCgvXFxiKFxcZHsxLDJ9KVxccysoW0EtWmEtel17Myw5fSlcXHMrKFxcZHs0fSlcXGIvKTtcclxuICBpZiAoc3BhY2VkTWF0Y2gpIHtcclxuICAgIGNvbnN0IFssIGRheSwgbW9udGgsIHllYXJdID0gc3BhY2VkTWF0Y2g7XHJcbiAgICBjb25zdCBpZHggPSBNT05USF9JTkRFWFttb250aC50b0xvd2VyQ2FzZSgpXTtcclxuICAgIGlmIChpZHggIT09IHVuZGVmaW5lZClcclxuICAgICAgcmV0dXJuIGAke3llYXJ9LSR7U3RyaW5nKGlkeCArIDEpLnBhZFN0YXJ0KDIsIFwiMFwiKX0tJHtTdHJpbmcoTnVtYmVyKGRheSkpLnBhZFN0YXJ0KDIsIFwiMFwiKX1gO1xyXG4gIH1cclxuXHJcbiAgY29uc3QgZGFzaGVkTWF0Y2ggPSB0aXRsZS5tYXRjaCgvXFxiKFxcZHsxLDJ9KS0oW0EtWmEtel17M30pLShcXGR7Miw0fSlcXGIvKTtcclxuICBpZiAoZGFzaGVkTWF0Y2gpIHtcclxuICAgIGNvbnN0IFssIGRheSwgbW9udGgsIHllYXJdID0gZGFzaGVkTWF0Y2g7XHJcbiAgICBjb25zdCBpZHggPSBNT05USF9JTkRFWFttb250aC50b0xvd2VyQ2FzZSgpXTtcclxuICAgIGlmIChpZHggIT09IHVuZGVmaW5lZCkge1xyXG4gICAgICBjb25zdCB5ciA9IHllYXIubGVuZ3RoID09PSAyID8gYDIwJHt5ZWFyfWAgOiB5ZWFyO1xyXG4gICAgICByZXR1cm4gYCR7eXJ9LSR7U3RyaW5nKGlkeCArIDEpLnBhZFN0YXJ0KDIsIFwiMFwiKX0tJHtTdHJpbmcoTnVtYmVyKGRheSkpLnBhZFN0YXJ0KDIsIFwiMFwiKX1gO1xyXG4gICAgfVxyXG4gIH1cclxuXHJcbiAgcmV0dXJuIHVuZGVmaW5lZDtcclxufTtcclxuXHJcbmNvbnN0IHBhcnNlUmVjb3JkZWREYXRlRnJvbUZvbGRlck5hbWVzID0gKGZvbGRlck5hbWVzKSA9PiB7XHJcbiAgZm9yIChsZXQgaSA9IGZvbGRlck5hbWVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XHJcbiAgICBjb25zdCBkID0gcGFyc2VSZWNvcmRlZERhdGVGcm9tVGl0bGUoZm9sZGVyTmFtZXNbaV0pO1xyXG4gICAgaWYgKGQpIHJldHVybiBkO1xyXG4gIH1cclxuICByZXR1cm4gdW5kZWZpbmVkO1xyXG59O1xyXG5cclxuY29uc3QgZm9ybWF0RGF0ZUZyb21UaW1lc3RhbXAgPSAodHMpID0+IHtcclxuICBpZiAoIXRzKSByZXR1cm4gdW5kZWZpbmVkO1xyXG4gIGNvbnN0IGQgPSBuZXcgRGF0ZSh0cyAqIDEwMDApO1xyXG4gIHJldHVybiBOdW1iZXIuaXNOYU4oZC5nZXRUaW1lKCkpID8gdW5kZWZpbmVkIDogZC50b0lTT1N0cmluZygpLnNsaWNlKDAsIDEwKTtcclxufTtcclxuXHJcbmNvbnN0IHJlc29sdmVSZWNvcmRlZERhdGUgPSAoeyB0aXRsZSwgZm9sZGVyTmFtZXMsIGZpbGVUaW1lc3RhbXAgfSkgPT5cclxuICBwYXJzZVJlY29yZGVkRGF0ZUZyb21UaXRsZSh0aXRsZSkgPz9cclxuICBwYXJzZVJlY29yZGVkRGF0ZUZyb21Gb2xkZXJOYW1lcyhmb2xkZXJOYW1lcykgPz9cclxuICBmb3JtYXREYXRlRnJvbVRpbWVzdGFtcChmaWxlVGltZXN0YW1wKTtcclxuXHJcbmNvbnN0IGdldFJlY29yZGVkU29ydFRpbWVzdGFtcCA9ICh7IHRpdGxlLCBmb2xkZXJOYW1lcywgZmlsZVRpbWVzdGFtcCB9KSA9PiB7XHJcbiAgY29uc3QgcGFyc2VkID0gcGFyc2VSZWNvcmRlZERhdGVGcm9tVGl0bGUodGl0bGUpID8/IHBhcnNlUmVjb3JkZWREYXRlRnJvbUZvbGRlck5hbWVzKGZvbGRlck5hbWVzKTtcclxuICBpZiAocGFyc2VkKSB7XHJcbiAgICBjb25zdCB0cyA9IERhdGUucGFyc2UoYCR7cGFyc2VkfVQwMDowMDowMFpgKTtcclxuICAgIGlmICghTnVtYmVyLmlzTmFOKHRzKSkgcmV0dXJuIHRzO1xyXG4gIH1cclxuICByZXR1cm4gZmlsZVRpbWVzdGFtcCA/IGZpbGVUaW1lc3RhbXAgKiAxMDAwIDogMDtcclxufTtcclxuXHJcbmNvbnN0IGZvcm1hdEJ5dGVzID0gKHZhbHVlKSA9PiB7XHJcbiAgaWYgKCFOdW1iZXIuaXNGaW5pdGUodmFsdWUpIHx8IHZhbHVlIDw9IDApIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgY29uc3QgdW5pdHMgPSBbXCJCXCIsIFwiS0JcIiwgXCJNQlwiLCBcIkdCXCIsIFwiVEJcIl07XHJcbiAgbGV0IHNpemUgPSB2YWx1ZTtcclxuICBsZXQgdWkgPSAwO1xyXG4gIHdoaWxlIChzaXplID49IDEwMjQgJiYgdWkgPCB1bml0cy5sZW5ndGggLSAxKSB7IHNpemUgLz0gMTAyNDsgdWkrKzsgfVxyXG4gIHJldHVybiBgJHtzaXplLnRvRml4ZWQoc2l6ZSA+PSAxMCB8fCB1aSA9PT0gMCA/IDAgOiAxKX0gJHt1bml0c1t1aV19YDtcclxufTtcclxuXHJcbi8vIFx1MjUwMFx1MjUwMFx1MjUwMCBGaWxlIGNvbGxlY3Rpb24gXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHJcblxyXG5jb25zdCBjb2xsZWN0QXVkaW9GaWxlcyA9IChub2RlLCBmb2xkZXJOYW1lcyA9IFtdKSA9PiB7XHJcbiAgaWYgKCFub2RlKSByZXR1cm4gW107XHJcbiAgaWYgKCFub2RlLmNoaWxkcmVuKSB7XHJcbiAgICBjb25zdCBoYXNBdWRpbyA9IEFVRElPX0ZJTEVfUEFUVEVSTi50ZXN0KG5vZGUubmFtZSA/PyBcIlwiKTtcclxuICAgIGNvbnN0IHVuZGVjcnlwdGVkID0gIW5vZGUubmFtZTtcclxuICAgIHJldHVybiBoYXNBdWRpbyB8fCB1bmRlY3J5cHRlZCA/IFt7IGZpbGU6IG5vZGUsIGZvbGRlck5hbWVzIH1dIDogW107XHJcbiAgfVxyXG4gIGNvbnN0IG5leHQgPSBub2RlLm5hbWUgPyBbLi4uZm9sZGVyTmFtZXMsIG5vZGUubmFtZV0gOiBmb2xkZXJOYW1lcztcclxuICByZXR1cm4gbm9kZS5jaGlsZHJlbi5mbGF0TWFwKChjaGlsZCkgPT4gY29sbGVjdEF1ZGlvRmlsZXMoY2hpbGQsIG5leHQpKTtcclxufTtcclxuXHJcbmNvbnN0IGluZmVyTWVnYVNlY3Rpb24gPSAoeyBmb2xkZXJOYW1lcywgdGl0bGUgfSkgPT4ge1xyXG4gIGNvbnN0IHZhbHVlID0gWy4uLmZvbGRlck5hbWVzLCB0aXRsZV0uam9pbihcIiBcIikudG9Mb3dlckNhc2UoKTtcclxuICBpZiAodmFsdWUuaW5jbHVkZXMoXCJtb3JuaW5nXCIpKSByZXR1cm4gXCJNb3JuaW5nXCI7XHJcbiAgaWYgKC9qdW11fGp1bXVhaHxqdW1tdWFoLy50ZXN0KHZhbHVlKSkgcmV0dXJuIFwiSnVtdWFoXCI7XHJcbiAgaWYgKC9zaHViZy8udGVzdCh2YWx1ZSkpIHJldHVybiBcIlNodWJndXphcmlcIjtcclxuICBpZiAodmFsdWUuaW5jbHVkZXMoXCJzcGVjaWFsXCIpKSByZXR1cm4gXCJTcGVjaWFsXCI7XHJcbiAgaWYgKHZhbHVlLmluY2x1ZGVzKFwiamFsc2FcIikgfHwgdmFsdWUuaW5jbHVkZXMoXCJoaWZ6XCIpKSByZXR1cm4gXCJKYWxzYVwiO1xyXG4gIGlmICh2YWx1ZS5pbmNsdWRlcyhcInJhbWFkYWFuXCIpIHx8IHZhbHVlLmluY2x1ZGVzKFwicmFtYWRhblwiKSkgcmV0dXJuIFwiUmFtYWRhYW5cIjtcclxuICByZXR1cm4gZm9sZGVyTmFtZXMuYXQoLTEpIHx8IFwiT3RoZXJcIjtcclxufTtcclxuXHJcbi8vIFx1MjUwMFx1MjUwMFx1MjUwMCBBY2NvdW50IHRyZWUgbmF2aWdhdGlvbiBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcclxuXHJcbi8qKlxyXG4gKiBFbnN1cmUgYSBub2RlJ3MgY2hpbGRyZW4gYXJlIGxvYWRlZC4gbWVnYWpzIG9ubHkgbG9hZHMgY2hpbGRyZW4gb24gZGVtYW5kXHJcbiAqIGZvciBhY2NvdW50IGZvbGRlcnMgd2hlbiBgbG9hZEF0dHJpYnV0ZXMoKWAgaXMgY2FsbGVkLlxyXG4gKi9cclxuY29uc3QgZW5zdXJlQ2hpbGRyZW4gPSBhc3luYyAobm9kZSkgPT4ge1xyXG4gIGlmIChub2RlPy5jaGlsZHJlbj8ubGVuZ3RoID4gMCkgcmV0dXJuIG5vZGU7XHJcbiAgdHJ5IHsgYXdhaXQgbm9kZT8ubG9hZEF0dHJpYnV0ZXMoKTsgfSBjYXRjaCB7IC8qIGlnbm9yZSAqLyB9XHJcbiAgcmV0dXJuIG5vZGU7XHJcbn07XHJcblxyXG4vKipcclxuICogTmF2aWdhdGU6IHN0b3JhZ2Uucm9vdCBcdTIxOTIgXCJNRUdBc3luYyBVcGxvYWRzXCIgXHUyMTkyIFwiW3llYXJdXCIgZm9sZGVyLlxyXG4gKiBSZXR1cm5zIHRoZSB5ZWFyIGZvbGRlciAod2l0aCBpdHMgY2hpbGRyZW4gbG9hZGVkKSBvciBudWxsIGlmIG5vdCBmb3VuZC5cclxuICovXHJcbmNvbnN0IGZpbmRZZWFyRm9sZGVyID0gYXN5bmMgKHN0b3JhZ2UsIHllYXIpID0+IHtcclxuICBjb25zdCByb290ID0gc3RvcmFnZS5yb290O1xyXG4gIGF3YWl0IGVuc3VyZUNoaWxkcmVuKHJvb3QpO1xyXG5cclxuICBjb25zdCB1cGxvYWRzRm9sZGVyID0gcm9vdC5jaGlsZHJlbj8uZmluZCgoYykgPT5cclxuICAgIGMubmFtZSAmJiAvbWVnYXN5bmMuezAsNH11cGxvYWRzPy9pLnRlc3QoYy5uYW1lKSxcclxuICApO1xyXG4gIGlmICghdXBsb2Fkc0ZvbGRlcikge1xyXG4gICAgY29uc29sZS53YXJuKFwiW01FR0FdIENvdWxkIG5vdCBmaW5kICdNRUdBc3luYyBVcGxvYWRzJyBmb2xkZXIgaW4gYWNjb3VudCByb290LlwiKTtcclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxuXHJcbiAgYXdhaXQgZW5zdXJlQ2hpbGRyZW4odXBsb2Fkc0ZvbGRlcik7XHJcblxyXG4gIGNvbnN0IHllYXJGb2xkZXIgPSB1cGxvYWRzRm9sZGVyLmNoaWxkcmVuPy5maW5kKChjKSA9PiBjLm5hbWUgPT09IFN0cmluZyh5ZWFyKSk7XHJcbiAgaWYgKCF5ZWFyRm9sZGVyKSB7XHJcbiAgICBjb25zb2xlLndhcm4oYFtNRUdBXSBZZWFyIGZvbGRlciBcIiR7eWVhcn1cIiBub3QgZm91bmQgaW5zaWRlICR7dXBsb2Fkc0ZvbGRlci5uYW1lfS5gKTtcclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxuXHJcbiAgYXdhaXQgZW5zdXJlQ2hpbGRyZW4oeWVhckZvbGRlcik7XHJcbiAgcmV0dXJuIHllYXJGb2xkZXI7XHJcbn07XHJcblxyXG4vLyBcdTI1MDBcdTI1MDBcdTI1MDAgSXRlbSBidWlsZGVyIFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFx1MjUwMFxyXG5cclxuY29uc3QgYnVpbGRJdGVtcyA9IGFzeW5jIChmaWxlcywgbGltaXQsIHsgc2hhcmVVcmwgfSA9IHt9KSA9PiB7XHJcbiAgY29uc3Qgc29ydGVkID0gZmlsZXMuc29ydChcclxuICAgIChsLCByKSA9PlxyXG4gICAgICBnZXRSZWNvcmRlZFNvcnRUaW1lc3RhbXAoeyB0aXRsZTogci5maWxlLm5hbWUsIGZvbGRlck5hbWVzOiByLmZvbGRlck5hbWVzLCBmaWxlVGltZXN0YW1wOiByLmZpbGUudGltZXN0YW1wIH0pIC1cclxuICAgICAgZ2V0UmVjb3JkZWRTb3J0VGltZXN0YW1wKHsgdGl0bGU6IGwuZmlsZS5uYW1lLCBmb2xkZXJOYW1lczogbC5mb2xkZXJOYW1lcywgZmlsZVRpbWVzdGFtcDogbC5maWxlLnRpbWVzdGFtcCB9KSxcclxuICApO1xyXG5cclxuICBjb25zdCBzZWVuVGl0bGVzID0gbmV3IFNldCgpO1xyXG4gIGNvbnN0IGl0ZW1zID0gW107XHJcblxyXG4gIGZvciAoY29uc3QgZW50cnkgb2Ygc29ydGVkKSB7XHJcbiAgICBpZiAoaXRlbXMubGVuZ3RoID49IGxpbWl0KSBicmVhaztcclxuXHJcbiAgICBjb25zdCBmaWxlID0gZW50cnkuZmlsZTtcclxuICAgIGNvbnN0IGZhbGxiYWNrRGF0ZSA9IGZvcm1hdERhdGVGcm9tVGltZXN0YW1wKGZpbGUudGltZXN0YW1wKTtcclxuICAgIGNvbnN0IHRpdGxlID0gZmlsZS5uYW1lID8/IChmYWxsYmFja0RhdGUgPyBgVW5kZWNyeXB0ZWQgTUVHQSBhdWRpbyAoJHtmYWxsYmFja0RhdGV9KWAgOiBcIlVuZGVjcnlwdGVkIE1FR0EgYXVkaW9cIik7XHJcbiAgICBjb25zdCBkZWR1cGVLZXkgPSBmaWxlLm5hbWVcclxuICAgICAgPyB0aXRsZS50cmltKCkudG9Mb3dlckNhc2UoKVxyXG4gICAgICA6IGAke2ZpbGUuZG93bmxvYWRJZCA/PyBcInVua25vd25cIn0tJHtmaWxlLnRpbWVzdGFtcCA/PyAwfWA7XHJcbiAgICBjb25zdCBzZWN0aW9uID0gaW5mZXJNZWdhU2VjdGlvbih7IGZvbGRlck5hbWVzOiBlbnRyeS5mb2xkZXJOYW1lcywgdGl0bGUgfSk7XHJcblxyXG4gICAgaWYgKHNlZW5UaXRsZXMuaGFzKGRlZHVwZUtleSkpIGNvbnRpbnVlO1xyXG4gICAgc2VlblRpdGxlcy5hZGQoZGVkdXBlS2V5KTtcclxuXHJcbiAgICBsZXQgYXVkaW9Vcmw7XHJcbiAgICB0cnkgeyBhdWRpb1VybCA9IGF3YWl0IGZpbGUubGluayh7fSk7IH0gY2F0Y2ggeyBhdWRpb1VybCA9IHVuZGVmaW5lZDsgfVxyXG5cclxuICAgIGNvbnN0IHJlY29yZGVkRGF0ZSA9IHJlc29sdmVSZWNvcmRlZERhdGUoe1xyXG4gICAgICB0aXRsZSxcclxuICAgICAgZm9sZGVyTmFtZXM6IGVudHJ5LmZvbGRlck5hbWVzLFxyXG4gICAgICBmaWxlVGltZXN0YW1wOiBmaWxlLnRpbWVzdGFtcCxcclxuICAgIH0pO1xyXG5cclxuICAgIGNvbnN0IG5lZWRzUmVwYWlyID0gIWZpbGUubmFtZTtcclxuICAgIGNvbnN0IG1lZ2FGaWxlSWQgPSBBcnJheS5pc0FycmF5KGZpbGUuZG93bmxvYWRJZCkgPyBmaWxlLmRvd25sb2FkSWRbMF0gOiB1bmRlZmluZWQ7XHJcblxyXG4gICAgaXRlbXMucHVzaCh7XHJcbiAgICAgIGlkOiBhdWRpb1VybCA/PyBgJHtmaWxlLmRvd25sb2FkSWQgPz8gXCJ1bmtub3duXCJ9LSR7ZGVkdXBlS2V5fWAsXHJcbiAgICAgIHRpdGxlLFxyXG4gICAgICByZWNvcmRlZEF0OiByZWNvcmRlZERhdGUgPyBgJHtyZWNvcmRlZERhdGV9VDAwOjAwOjAwLjAwMFpgIDogdW5kZWZpbmVkLFxyXG4gICAgICBzaXplOiBmb3JtYXRCeXRlcyhmaWxlLnNpemUpLFxyXG4gICAgICBhdWRpb1VybCxcclxuICAgICAgc2VjdGlvbixcclxuICAgICAgbmVlZHNSZXBhaXIsXHJcbiAgICAgIG1lZ2FTaGFyZVVybDogc2hhcmVVcmwsXHJcbiAgICAgIG1lZ2FGaWxlSWQsXHJcbiAgICAgIG1lZ2FUaW1lc3RhbXA6IGZpbGUudGltZXN0YW1wID8/IHVuZGVmaW5lZCxcclxuICAgIH0pO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIGl0ZW1zO1xyXG59O1xyXG5cclxuLy8gXHUyNTAwXHUyNTAwXHUyNTAwIEZvbGRlciBsb2FkaW5nIChhbm9ueW1vdXMgLyBzaGFyZS1saW5rIGZhbGxiYWNrKSBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcdTI1MDBcclxuXHJcbmNvbnN0IHBhcnNlRm9sZGVySWRGcm9tU2hhcmVVcmwgPSAoc2hhcmVVcmwpID0+IHtcclxuICBjb25zdCBtYXRjaCA9IHNoYXJlVXJsLm1hdGNoKC9tZWdhXFwubnpcXC9mb2xkZXJcXC8oW14jLz9dKykvaSk7XHJcbiAgcmV0dXJuIG1hdGNoPy5bMV0gPz8gbnVsbDtcclxufTtcclxuXHJcbmNvbnN0IGxvYWRGb2xkZXJBbm9ueW1vdXMgPSBhc3luYyAoc2hhcmVVcmwpID0+IHtcclxuICBjb25zdCBmb2xkZXIgPSBGaWxlLmZyb21VUkwoc2hhcmVVcmwpO1xyXG4gIHBhdGNoTWVnYUZvbGRlclJvb3QoZm9sZGVyKTtcclxuICBhd2FpdCBmb2xkZXIubG9hZEF0dHJpYnV0ZXMoKTtcclxuICByZXR1cm4gZm9sZGVyO1xyXG59O1xyXG5cclxuLy8gXHUyNTAwXHUyNTAwXHUyNTAwIFB1YmxpYyBBUEkgXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHUyNTAwXHJcblxyXG4vKipcclxuICogU2NhbiBBTEwgcHJvZ3JhbW1lIGZvbGRlcnMgdW5kZXIgTUVHQXN5bmMgVXBsb2Fkcy9beWVhcl0gdXNpbmcgYW5cclxuICogYXV0aGVudGljYXRlZCBTdG9yYWdlIHNlc3Npb24uICBSZXR1cm5zIGFsbCBhdWRpbyBpdGVtcyB3aXRoIHNlY3Rpb25zXHJcbiAqIGluZmVycmVkIGZyb20gZm9sZGVyIG5hbWVzLCBvciBudWxsIGlmIHRoZSB5ZWFyIGZvbGRlciBjYW5ub3QgYmUgZm91bmQuXHJcbiAqL1xyXG5leHBvcnQgY29uc3Qgc2Nhbk1lZ2FBY2NvdW50Rm9sZGVycyA9IGFzeW5jICh7IHllYXIgPSBuZXcgRGF0ZSgpLmdldEZ1bGxZZWFyKCksIGxpbWl0ID0gMTAwIH0gPSB7fSkgPT4ge1xyXG4gIGNvbnN0IHN0b3JhZ2UgPSBhd2FpdCBnZXRBdXRoZW50aWNhdGVkU3RvcmFnZSgpLmNhdGNoKCgpID0+IG51bGwpO1xyXG4gIGlmICghc3RvcmFnZSkgcmV0dXJuIG51bGw7XHJcblxyXG4gIGNvbnN0IHllYXJGb2xkZXIgPSBhd2FpdCBmaW5kWWVhckZvbGRlcihzdG9yYWdlLCB5ZWFyKTtcclxuICBpZiAoIXllYXJGb2xkZXIpIHJldHVybiBudWxsO1xyXG5cclxuICAvLyBMb2FkIGFsbCBwcm9ncmFtbWUgc3ViZm9sZGVyIGNoaWxkcmVuXHJcbiAgY29uc3QgcHJvZ3JhbW1lRm9sZGVycyA9ICh5ZWFyRm9sZGVyLmNoaWxkcmVuID8/IFtdKS5maWx0ZXIoXHJcbiAgICAoYykgPT4gYyAmJiAoYy5kaXJlY3RvcnkgfHwgYy50ID09PSAxKSxcclxuICApO1xyXG5cclxuICBjb25zb2xlLmxvZyhgW01FR0FdIEF1dGhlbnRpY2F0ZWQgc2NhbjogZm91bmQgJHtwcm9ncmFtbWVGb2xkZXJzLmxlbmd0aH0gcHJvZ3JhbW1lIGZvbGRlcihzKSBpbiAke3llYXJ9LmApO1xyXG5cclxuICBhd2FpdCBQcm9taXNlLmFsbChwcm9ncmFtbWVGb2xkZXJzLm1hcChlbnN1cmVDaGlsZHJlbikpO1xyXG5cclxuICBjb25zdCBhbGxGaWxlcyA9IHByb2dyYW1tZUZvbGRlcnMuZmxhdE1hcCgoZm9sZGVyKSA9PiBjb2xsZWN0QXVkaW9GaWxlcyhmb2xkZXIpKTtcclxuICBjb25zdCBpdGVtcyA9IGF3YWl0IGJ1aWxkSXRlbXMoYWxsRmlsZXMsIGxpbWl0KTtcclxuXHJcbiAgcmV0dXJuIHtcclxuICAgIHNvdXJjZU5hbWU6IFwiTWVnYSBEcml2ZVwiLFxyXG4gICAgcHJvdmlkZXI6IFwibWVnYS1kcml2ZVwiLFxyXG4gICAgc2NhblVybDogeWVhckZvbGRlci5uYW1lID8/IFN0cmluZyh5ZWFyKSxcclxuICAgIHNjYW5uZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpLFxyXG4gICAgdHJhbnNwb3J0OiBcImxpdmVcIixcclxuICAgIHN0YXR1czogaXRlbXMubGVuZ3RoID4gMCA/IFwic3VjY2Vzc1wiIDogXCJlbXB0eVwiLFxyXG4gICAgbWVzc2FnZTpcclxuICAgICAgaXRlbXMubGVuZ3RoID4gMFxyXG4gICAgICAgID8gYExvYWRlZCAke2l0ZW1zLmxlbmd0aH0gYXVkaW8gZmlsZSR7aXRlbXMubGVuZ3RoID09PSAxID8gXCJcIiA6IFwic1wifSBmcm9tICR7cHJvZ3JhbW1lRm9sZGVycy5sZW5ndGh9IE1FR0EgZm9sZGVyJHtwcm9ncmFtbWVGb2xkZXJzLmxlbmd0aCA9PT0gMSA/IFwiXCIgOiBcInNcIn0gKGF1dGhlbnRpY2F0ZWQpLmBcclxuICAgICAgICA6IFwiTm8gYXVkaW8gZmlsZXMgZm91bmQgaW4gTUVHQSBhY2NvdW50IGZvbGRlcnMuXCIsXHJcbiAgICBpdGVtcyxcclxuICB9O1xyXG59O1xyXG5cclxuLyoqXHJcbiAqIFNjYW4gYSBzaW5nbGUgTUVHQSBzaGFyZWQgZm9sZGVyIGJ5IHNoYXJlIFVSTC5cclxuICogVXNlZCBhcyBmYWxsYmFjayB3aGVuIGF1dGhlbnRpY2F0ZWQgYWNjb3VudCBzY2FuIGlzIG5vdCBhdmFpbGFibGUuXHJcbiAqL1xyXG5leHBvcnQgY29uc3Qgc2Nhbk1lZ2FTaGFyZWRGb2xkZXIgPSBhc3luYyAoeyBzaGFyZVVybCwgbGltaXQgPSAyMCB9KSA9PiB7XHJcbiAgbGV0IGZvbGRlcjtcclxuXHJcbiAgdHJ5IHtcclxuICAgIGZvbGRlciA9IGF3YWl0IGxvYWRGb2xkZXJBbm9ueW1vdXMoc2hhcmVVcmwpO1xyXG4gIH0gY2F0Y2ggKGVycikge1xyXG4gICAgcmV0dXJuIHtcclxuICAgICAgc291cmNlTmFtZTogXCJNZWdhIERyaXZlXCIsXHJcbiAgICAgIHByb3ZpZGVyOiBcIm1lZ2EtZHJpdmVcIixcclxuICAgICAgc2NhblVybDogc2hhcmVVcmwsXHJcbiAgICAgIHNjYW5uZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpLFxyXG4gICAgICB0cmFuc3BvcnQ6IFwibGl2ZVwiLFxyXG4gICAgICBzdGF0dXM6IFwiZXJyb3JcIixcclxuICAgICAgbWVzc2FnZTogYE1FR0Egc2NhbiBmYWlsZWQ6ICR7ZXJyLm1lc3NhZ2V9YCxcclxuICAgICAgaXRlbXM6IFtdLFxyXG4gICAgfTtcclxuICB9XHJcblxyXG4gIGNvbnN0IGZpbGVzID0gY29sbGVjdEF1ZGlvRmlsZXMoZm9sZGVyKTtcclxuICBjb25zdCBpdGVtcyA9IGF3YWl0IGJ1aWxkSXRlbXMoZmlsZXMsIGxpbWl0LCB7IHNoYXJlVXJsIH0pO1xyXG5cclxuICByZXR1cm4ge1xyXG4gICAgc291cmNlTmFtZTogXCJNZWdhIERyaXZlXCIsXHJcbiAgICBwcm92aWRlcjogXCJtZWdhLWRyaXZlXCIsXHJcbiAgICBzY2FuVXJsOiBzaGFyZVVybCxcclxuICAgIHNjYW5uZWRBdDogbmV3IERhdGUoKS50b0lTT1N0cmluZygpLFxyXG4gICAgdHJhbnNwb3J0OiBcImxpdmVcIixcclxuICAgIHN0YXR1czogaXRlbXMubGVuZ3RoID4gMCA/IFwic3VjY2Vzc1wiIDogXCJlbXB0eVwiLFxyXG4gICAgbWVzc2FnZTpcclxuICAgICAgaXRlbXMubGVuZ3RoID4gMFxyXG4gICAgICAgID8gYExvYWRlZCAke2l0ZW1zLmxlbmd0aH0gYXVkaW8gZmlsZSR7aXRlbXMubGVuZ3RoID09PSAxID8gXCJcIiA6IFwic1wifSBmcm9tIE1FR0EgZm9sZGVyLmBcclxuICAgICAgICA6IFwiVGhlIE1FR0EgZm9sZGVyIHJlc3BvbmRlZCBidXQgbm8gYXVkaW8gZmlsZXMgd2VyZSBkZXRlY3RlZC5cIixcclxuICAgIGl0ZW1zLFxyXG4gIH07XHJcbn07XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcbWVnYS1lbnJpY2gtc2VydmljZS5qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvd29ya2VyL21lZ2EtZW5yaWNoLXNlcnZpY2UuanNcIjtpbXBvcnQgeyBnZXRBdXRoZW50aWNhdGVkU3RvcmFnZSB9IGZyb20gXCIuL21lZ2EtYXV0aC5qc1wiO1xyXG5cclxuY29uc3QgQVVESU9fRklMRV9QQVRURVJOID0gL1xcLihtcDN8bTRhfGFhY3x3YXZ8b2dnKSQvaTtcclxuY29uc3QgVU5ESVNDTE9TRURfVElUTEVfUEFUVEVSTiA9IC9edW5kZWNyeXB0ZWQgbWVnYSBhdWRpby9pO1xyXG5cclxuY29uc3QgTU9OVEhfSU5ERVggPSB7XHJcbiAgamFuOiAwLCBqYW51YXJ5OiAwLFxyXG4gIGZlYjogMSwgZmVicnVhcnk6IDEsXHJcbiAgbWFyOiAyLCBtYXJjaDogMixcclxuICBhcHI6IDMsIGFwcmlsOiAzLFxyXG4gIG1heTogNCxcclxuICBqdW46IDUsIGp1bmU6IDUsXHJcbiAganVsOiA2LCBqdWx5OiA2LFxyXG4gIGF1ZzogNywgYXVndXN0OiA3LFxyXG4gIHNlcDogOCwgc2VwdDogOCwgc2VwdGVtYmVyOiA4LFxyXG4gIG9jdDogOSwgb2N0b2JlcjogOSxcclxuICBub3Y6IDEwLCBub3ZlbWJlcjogMTAsXHJcbiAgZGVjOiAxMSwgZGVjZW1iZXI6IDExLFxyXG59O1xyXG5cclxuY29uc3QgcGFyc2VSZWNvcmRlZERhdGVGcm9tVGl0bGUgPSAodGl0bGUpID0+IHtcclxuICBpZiAoIXRpdGxlKSByZXR1cm4gdW5kZWZpbmVkO1xyXG5cclxuICBjb25zdCBzcGFjZWRNYXRjaCA9IHRpdGxlLm1hdGNoKC9cXGIoXFxkezEsMn0pXFxzKyhbQS1aYS16XXszLDl9KVxccysoXFxkezR9KVxcYi8pO1xyXG4gIGlmIChzcGFjZWRNYXRjaCkge1xyXG4gICAgY29uc3QgWywgZGF5LCBtb250aCwgeWVhcl0gPSBzcGFjZWRNYXRjaDtcclxuICAgIGNvbnN0IGlkeCA9IE1PTlRIX0lOREVYW21vbnRoLnRvTG93ZXJDYXNlKCldO1xyXG4gICAgaWYgKGlkeCAhPT0gdW5kZWZpbmVkKSB7XHJcbiAgICAgIHJldHVybiBgJHt5ZWFyfS0ke1N0cmluZyhpZHggKyAxKS5wYWRTdGFydCgyLCBcIjBcIil9LSR7U3RyaW5nKE51bWJlcihkYXkpKS5wYWRTdGFydCgyLCBcIjBcIil9YDtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIGNvbnN0IGRhc2hlZE1hdGNoID0gdGl0bGUubWF0Y2goL1xcYihcXGR7MSwyfSktKFtBLVphLXpdezN9KS0oXFxkezIsNH0pXFxiLyk7XHJcbiAgaWYgKGRhc2hlZE1hdGNoKSB7XHJcbiAgICBjb25zdCBbLCBkYXksIG1vbnRoLCB5ZWFyXSA9IGRhc2hlZE1hdGNoO1xyXG4gICAgY29uc3QgaWR4ID0gTU9OVEhfSU5ERVhbbW9udGgudG9Mb3dlckNhc2UoKV07XHJcbiAgICBpZiAoaWR4ICE9PSB1bmRlZmluZWQpIHtcclxuICAgICAgY29uc3QgeXIgPSB5ZWFyLmxlbmd0aCA9PT0gMiA/IGAyMCR7eWVhcn1gIDogeWVhcjtcclxuICAgICAgcmV0dXJuIGAke3lyfS0ke1N0cmluZyhpZHggKyAxKS5wYWRTdGFydCgyLCBcIjBcIil9LSR7U3RyaW5nKE51bWJlcihkYXkpKS5wYWRTdGFydCgyLCBcIjBcIil9YDtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHJldHVybiB1bmRlZmluZWQ7XHJcbn07XHJcblxyXG5jb25zdCBmb3JtYXREYXRlRnJvbVRpbWVzdGFtcCA9ICh0cykgPT4ge1xyXG4gIGlmICghdHMpIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgY29uc3QgZCA9IG5ldyBEYXRlKHRzICogMTAwMCk7XHJcbiAgcmV0dXJuIE51bWJlci5pc05hTihkLmdldFRpbWUoKSkgPyB1bmRlZmluZWQgOiBkLnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwgMTApO1xyXG59O1xyXG5cclxuY29uc3QgcmVzb2x2ZVJlY29yZGVkRGF0ZSA9ICh7IHRpdGxlLCBmb2xkZXJOYW1lcywgZmlsZVRpbWVzdGFtcCB9KSA9PiB7XHJcbiAgZm9yIChsZXQgaSA9IGZvbGRlck5hbWVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XHJcbiAgICBjb25zdCBmcm9tRm9sZGVyID0gcGFyc2VSZWNvcmRlZERhdGVGcm9tVGl0bGUoZm9sZGVyTmFtZXNbaV0pO1xyXG4gICAgaWYgKGZyb21Gb2xkZXIpIHJldHVybiBmcm9tRm9sZGVyO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIHBhcnNlUmVjb3JkZWREYXRlRnJvbVRpdGxlKHRpdGxlKSA/PyBmb3JtYXREYXRlRnJvbVRpbWVzdGFtcChmaWxlVGltZXN0YW1wKTtcclxufTtcclxuXHJcbmNvbnN0IGZvcm1hdEJ5dGVzID0gKHZhbHVlKSA9PiB7XHJcbiAgaWYgKCFOdW1iZXIuaXNGaW5pdGUodmFsdWUpIHx8IHZhbHVlIDw9IDApIHJldHVybiB1bmRlZmluZWQ7XHJcbiAgY29uc3QgdW5pdHMgPSBbXCJCXCIsIFwiS0JcIiwgXCJNQlwiLCBcIkdCXCIsIFwiVEJcIl07XHJcbiAgbGV0IHNpemUgPSB2YWx1ZTtcclxuICBsZXQgdWkgPSAwO1xyXG4gIHdoaWxlIChzaXplID49IDEwMjQgJiYgdWkgPCB1bml0cy5sZW5ndGggLSAxKSB7XHJcbiAgICBzaXplIC89IDEwMjQ7XHJcbiAgICB1aSsrO1xyXG4gIH1cclxuICByZXR1cm4gYCR7c2l6ZS50b0ZpeGVkKHNpemUgPj0gMTAgfHwgdWkgPT09IDAgPyAwIDogMSl9ICR7dW5pdHNbdWldfWA7XHJcbn07XHJcblxyXG5jb25zdCBlbnN1cmVDaGlsZHJlbiA9IGFzeW5jIChub2RlKSA9PiB7XHJcbiAgaWYgKG5vZGU/LmNoaWxkcmVuPy5sZW5ndGggPiAwKSByZXR1cm4gbm9kZTtcclxuICB0cnkge1xyXG4gICAgYXdhaXQgbm9kZT8ubG9hZEF0dHJpYnV0ZXMoKTtcclxuICB9IGNhdGNoIHtcclxuICAgIC8qIGlnbm9yZSAqL1xyXG4gIH1cclxuICByZXR1cm4gbm9kZTtcclxufTtcclxuXHJcbmNvbnN0IGZpbmRZZWFyRm9sZGVyID0gYXN5bmMgKHN0b3JhZ2UsIHllYXIpID0+IHtcclxuICBjb25zdCByb290ID0gc3RvcmFnZS5yb290O1xyXG4gIGF3YWl0IGVuc3VyZUNoaWxkcmVuKHJvb3QpO1xyXG5cclxuICBjb25zdCB1cGxvYWRzRm9sZGVyID0gcm9vdC5jaGlsZHJlbj8uZmluZChcclxuICAgIChjaGlsZCkgPT4gY2hpbGQubmFtZSAmJiAvbWVnYXN5bmMuezAsNH11cGxvYWRzPy9pLnRlc3QoY2hpbGQubmFtZSksXHJcbiAgKTtcclxuICBpZiAoIXVwbG9hZHNGb2xkZXIpIHJldHVybiBudWxsO1xyXG5cclxuICBhd2FpdCBlbnN1cmVDaGlsZHJlbih1cGxvYWRzRm9sZGVyKTtcclxuXHJcbiAgY29uc3QgeWVhckZvbGRlciA9IHVwbG9hZHNGb2xkZXIuY2hpbGRyZW4/LmZpbmQoKGNoaWxkKSA9PiBjaGlsZC5uYW1lID09PSBTdHJpbmcoeWVhcikpO1xyXG4gIGlmICgheWVhckZvbGRlcikgcmV0dXJuIG51bGw7XHJcblxyXG4gIGF3YWl0IGVuc3VyZUNoaWxkcmVuKHllYXJGb2xkZXIpO1xyXG4gIHJldHVybiB5ZWFyRm9sZGVyO1xyXG59O1xyXG5cclxuY29uc3QgZmluZFByb2dyYW1tZUZvbGRlciA9IGFzeW5jIChzdG9yYWdlLCBzZWN0aW9uLCB5ZWFyKSA9PiB7XHJcbiAgY29uc3QgeWVhckZvbGRlciA9IGF3YWl0IGZpbmRZZWFyRm9sZGVyKHN0b3JhZ2UsIHllYXIpO1xyXG4gIGlmICgheWVhckZvbGRlcikgcmV0dXJuIG51bGw7XHJcblxyXG4gIGNvbnN0IG5vcm1hbGl6ZWRTZWN0aW9uID0gU3RyaW5nKHNlY3Rpb24gPz8gXCJcIikudHJpbSgpLnRvTG93ZXJDYXNlKCk7XHJcbiAgY29uc3QgcHJvZ3JhbW1lRm9sZGVyID0gKHllYXJGb2xkZXIuY2hpbGRyZW4gPz8gW10pLmZpbmQoKGNoaWxkKSA9PiB7XHJcbiAgICBjb25zdCBuYW1lID0gU3RyaW5nKGNoaWxkLm5hbWUgPz8gXCJcIikudG9Mb3dlckNhc2UoKTtcclxuICAgIHJldHVybiBuYW1lID09PSBub3JtYWxpemVkU2VjdGlvbiB8fCBuYW1lLmluY2x1ZGVzKG5vcm1hbGl6ZWRTZWN0aW9uKTtcclxuICB9KTtcclxuXHJcbiAgaWYgKCFwcm9ncmFtbWVGb2xkZXIpIHJldHVybiBudWxsO1xyXG5cclxuICBhd2FpdCBlbnN1cmVDaGlsZHJlbihwcm9ncmFtbWVGb2xkZXIpO1xyXG4gIHJldHVybiBwcm9ncmFtbWVGb2xkZXI7XHJcbn07XHJcblxyXG5jb25zdCBjb2xsZWN0QXVkaW9FbnRyaWVzID0gKG5vZGUsIGZvbGRlck5hbWVzID0gW10pID0+IHtcclxuICBpZiAoIW5vZGUpIHJldHVybiBbXTtcclxuXHJcbiAgaWYgKCFub2RlLmNoaWxkcmVuKSB7XHJcbiAgICBjb25zdCBoYXNBdWRpbyA9IEFVRElPX0ZJTEVfUEFUVEVSTi50ZXN0KG5vZGUubmFtZSA/PyBcIlwiKTtcclxuICAgIGNvbnN0IHVuZGlzY2xvc2VkID0gIW5vZGUubmFtZTtcclxuICAgIHJldHVybiBoYXNBdWRpbyB8fCB1bmRpc2Nsb3NlZCA/IFt7IGZpbGU6IG5vZGUsIGZvbGRlck5hbWVzIH1dIDogW107XHJcbiAgfVxyXG5cclxuICBjb25zdCBuZXh0TmFtZXMgPSBub2RlLm5hbWUgPyBbLi4uZm9sZGVyTmFtZXMsIG5vZGUubmFtZV0gOiBmb2xkZXJOYW1lcztcclxuICByZXR1cm4gbm9kZS5jaGlsZHJlbi5mbGF0TWFwKChjaGlsZCkgPT4gY29sbGVjdEF1ZGlvRW50cmllcyhjaGlsZCwgbmV4dE5hbWVzKSk7XHJcbn07XHJcblxyXG5jb25zdCBmaWxlTWF0Y2hlc0lkID0gKGZpbGUsIGZpbGVJZCkgPT4ge1xyXG4gIGlmICghZmlsZUlkKSByZXR1cm4gZmFsc2U7XHJcbiAgY29uc3QgZG93bmxvYWRJZCA9IGZpbGUuZG93bmxvYWRJZCA/PyBbXTtcclxuICByZXR1cm4gZG93bmxvYWRJZC5pbmNsdWRlcyhmaWxlSWQpIHx8IGRvd25sb2FkSWRbMF0gPT09IGZpbGVJZDtcclxufTtcclxuXHJcbmNvbnN0IGlzVW5kaXNjbG9zZWRJdGVtID0gKGl0ZW0pID0+XHJcbiAgQm9vbGVhbihpdGVtPy5uZWVkc1JlcGFpciB8fCBVTkRJU0NMT1NFRF9USVRMRV9QQVRURVJOLnRlc3QoU3RyaW5nKGl0ZW0/LnRpdGxlID8/IFwiXCIpKSk7XHJcblxyXG5jb25zdCByZXNvbHZlSXRlbVllYXIgPSAoaXRlbSkgPT4ge1xyXG4gIGlmIChpdGVtLnJlY29yZGVkQXQpIHtcclxuICAgIGNvbnN0IHllYXIgPSBuZXcgRGF0ZShpdGVtLnJlY29yZGVkQXQpLmdldEZ1bGxZZWFyKCk7XHJcbiAgICBpZiAoIU51bWJlci5pc05hTih5ZWFyKSkgcmV0dXJuIHllYXI7XHJcbiAgfVxyXG4gIGlmIChpdGVtLm1lZ2FUaW1lc3RhbXApIHtcclxuICAgIHJldHVybiBuZXcgRGF0ZShpdGVtLm1lZ2FUaW1lc3RhbXAgKiAxMDAwKS5nZXRGdWxsWWVhcigpO1xyXG4gIH1cclxuICByZXR1cm4gbmV3IERhdGUoKS5nZXRGdWxsWWVhcigpO1xyXG59O1xyXG5cclxuY29uc3QgbG9jYXRlQWNjb3VudEVudHJ5Rm9ySXRlbSA9IChjYW5kaWRhdGVzLCBpdGVtKSA9PiB7XHJcbiAgaWYgKGl0ZW0ubWVnYUZpbGVJZCkge1xyXG4gICAgY29uc3QgYnlJZCA9IGNhbmRpZGF0ZXMuZmluZCgoZW50cnkpID0+IGZpbGVNYXRjaGVzSWQoZW50cnkuZmlsZSwgaXRlbS5tZWdhRmlsZUlkKSk7XHJcbiAgICBpZiAoYnlJZD8uZmlsZT8ubmFtZSkgcmV0dXJuIGJ5SWQ7XHJcbiAgfVxyXG5cclxuICBpZiAoaXRlbS5tZWdhVGltZXN0YW1wID09IG51bGwpIHtcclxuICAgIHJldHVybiBudWxsO1xyXG4gIH1cclxuXHJcbiAgY29uc3QgdGFyZ2V0VHMgPSBOdW1iZXIoaXRlbS5tZWdhVGltZXN0YW1wKTtcclxuICBjb25zdCBuYW1lZE1hdGNoZXMgPSBjYW5kaWRhdGVzLmZpbHRlcihcclxuICAgIChlbnRyeSkgPT4gZW50cnkuZmlsZS5uYW1lICYmIE51bWJlcihlbnRyeS5maWxlLnRpbWVzdGFtcCkgPT09IHRhcmdldFRzLFxyXG4gICk7XHJcbiAgaWYgKG5hbWVkTWF0Y2hlcy5sZW5ndGggPT09IDEpIHtcclxuICAgIHJldHVybiBuYW1lZE1hdGNoZXNbMF07XHJcbiAgfVxyXG5cclxuICByZXR1cm4gbnVsbDtcclxufTtcclxuXHJcbmNvbnN0IGJ1aWxkRW5yaWNoZWRJdGVtID0gYXN5bmMgKGl0ZW0sIGVudHJ5KSA9PiB7XHJcbiAgY29uc3QgZmlsZSA9IGVudHJ5LmZpbGU7XHJcbiAgY29uc3QgdGl0bGUgPSBmaWxlLm5hbWU7XHJcbiAgaWYgKCF0aXRsZSkgcmV0dXJuIGl0ZW07XHJcblxyXG4gIGNvbnN0IHJlY29yZGVkRGF0ZSA9IHJlc29sdmVSZWNvcmRlZERhdGUoe1xyXG4gICAgdGl0bGUsXHJcbiAgICBmb2xkZXJOYW1lczogZW50cnkuZm9sZGVyTmFtZXMsXHJcbiAgICBmaWxlVGltZXN0YW1wOiBmaWxlLnRpbWVzdGFtcCxcclxuICB9KTtcclxuXHJcbiAgbGV0IGF1ZGlvVXJsID0gaXRlbS5hdWRpb1VybDtcclxuICB0cnkge1xyXG4gICAgYXVkaW9VcmwgPSBhd2FpdCBmaWxlLmxpbmsoe30pO1xyXG4gIH0gY2F0Y2gge1xyXG4gICAgLyoga2VlcCBleGlzdGluZyB1cmwgKi9cclxuICB9XHJcblxyXG4gIGNvbnN0IG1lZ2FGaWxlSWQgPSBBcnJheS5pc0FycmF5KGZpbGUuZG93bmxvYWRJZCkgPyBmaWxlLmRvd25sb2FkSWRbMF0gOiBpdGVtLm1lZ2FGaWxlSWQ7XHJcblxyXG4gIHJldHVybiB7XHJcbiAgICAuLi5pdGVtLFxyXG4gICAgaWQ6IGF1ZGlvVXJsID8/IGl0ZW0uaWQsXHJcbiAgICB0aXRsZSxcclxuICAgIGF1ZGlvVXJsLFxyXG4gICAgcmVjb3JkZWRBdDogcmVjb3JkZWREYXRlID8gYCR7cmVjb3JkZWREYXRlfVQwMDowMDowMC4wMDBaYCA6IGl0ZW0ucmVjb3JkZWRBdCxcclxuICAgIHNpemU6IGZvcm1hdEJ5dGVzKGZpbGUuc2l6ZSkgPz8gaXRlbS5zaXplLFxyXG4gICAgbmVlZHNSZXBhaXI6IGZhbHNlLFxyXG4gICAgbWVnYUZpbGVJZCxcclxuICAgIG1lZ2FUaW1lc3RhbXA6IGZpbGUudGltZXN0YW1wID8/IGl0ZW0ubWVnYVRpbWVzdGFtcCxcclxuICB9O1xyXG59O1xyXG5cclxuLyoqXHJcbiAqIEFmdGVyIGEgZmFzdCBzaGFyZWQtbGluayBzY2FuLCByZXNvbHZlIHVuZGlzY2xvc2VkIGl0ZW1zIHZpYSBvbmUgTUVHQSBsb2dpbi5cclxuICogTG9va3MgdXAgcmVhbCBmaWxlbmFtZXMgaW4gdGhlIGF1dGhlbnRpY2F0ZWQgYWNjb3VudCB0cmVlIChzZWN0aW9uICsgdGltZXN0YW1wL2lkKS5cclxuICogTm9uLWZhdGFsOiByZXR1cm5zIG9yaWdpbmFsIGl0ZW1zIHdoZW4gbG9naW4gaXMgdW5hdmFpbGFibGUgb3IgbG9va3VwIGZhaWxzLlxyXG4gKi9cclxuZXhwb3J0IGNvbnN0IGVucmljaE1lZ2FTY2FuSXRlbXMgPSBhc3luYyAoaXRlbXMpID0+IHtcclxuICBpZiAoIUFycmF5LmlzQXJyYXkoaXRlbXMpIHx8IGl0ZW1zLmxlbmd0aCA9PT0gMCkge1xyXG4gICAgcmV0dXJuIHsgaXRlbXM6IFtdLCBlbnJpY2hlZENvdW50OiAwIH07XHJcbiAgfVxyXG5cclxuICBjb25zdCB1bmRpc2Nsb3NlZCA9IGl0ZW1zLmZpbHRlcihpc1VuZGlzY2xvc2VkSXRlbSk7XHJcbiAgaWYgKHVuZGlzY2xvc2VkLmxlbmd0aCA9PT0gMCkge1xyXG4gICAgcmV0dXJuIHsgaXRlbXMsIGVucmljaGVkQ291bnQ6IDAgfTtcclxuICB9XHJcblxyXG4gIGNvbnN0IHN0b3JhZ2UgPSBhd2FpdCBnZXRBdXRoZW50aWNhdGVkU3RvcmFnZSgpLmNhdGNoKCgpID0+IG51bGwpO1xyXG4gIGlmICghc3RvcmFnZSkge1xyXG4gICAgY29uc29sZS53YXJuKFwiW01FR0EgRW5yaWNoXSBTa2lwcGVkIFx1MjAxNCBNRUdBIGxvZ2luIG5vdCBjb25maWd1cmVkLlwiKTtcclxuICAgIHJldHVybiB7IGl0ZW1zLCBlbnJpY2hlZENvdW50OiAwIH07XHJcbiAgfVxyXG5cclxuICBjb25zdCBmb2xkZXJDYWNoZSA9IG5ldyBNYXAoKTtcclxuICBjb25zdCBnZXRDYW5kaWRhdGVzID0gYXN5bmMgKHNlY3Rpb24sIHllYXIpID0+IHtcclxuICAgIGNvbnN0IGtleSA9IGAke3NlY3Rpb259OiR7eWVhcn1gO1xyXG4gICAgaWYgKGZvbGRlckNhY2hlLmhhcyhrZXkpKSB7XHJcbiAgICAgIHJldHVybiBmb2xkZXJDYWNoZS5nZXQoa2V5KTtcclxuICAgIH1cclxuXHJcbiAgICBjb25zdCBmb2xkZXIgPSBhd2FpdCBmaW5kUHJvZ3JhbW1lRm9sZGVyKHN0b3JhZ2UsIHNlY3Rpb24sIHllYXIpO1xyXG4gICAgY29uc3QgY2FuZGlkYXRlcyA9IGZvbGRlciA/IGNvbGxlY3RBdWRpb0VudHJpZXMoZm9sZGVyKSA6IFtdO1xyXG4gICAgZm9sZGVyQ2FjaGUuc2V0KGtleSwgY2FuZGlkYXRlcyk7XHJcbiAgICByZXR1cm4gY2FuZGlkYXRlcztcclxuICB9O1xyXG5cclxuICBjb25zdCBlbnJpY2hlZEJ5SWQgPSBuZXcgTWFwKCk7XHJcbiAgbGV0IGVucmljaGVkQ291bnQgPSAwO1xyXG5cclxuICBmb3IgKGNvbnN0IGl0ZW0gb2YgdW5kaXNjbG9zZWQpIHtcclxuICAgIGlmICghaXRlbS5zZWN0aW9uKSBjb250aW51ZTtcclxuXHJcbiAgICB0cnkge1xyXG4gICAgICBjb25zdCBjYW5kaWRhdGVzID0gYXdhaXQgZ2V0Q2FuZGlkYXRlcyhpdGVtLnNlY3Rpb24sIHJlc29sdmVJdGVtWWVhcihpdGVtKSk7XHJcbiAgICAgIGNvbnN0IG1hdGNoID0gbG9jYXRlQWNjb3VudEVudHJ5Rm9ySXRlbShjYW5kaWRhdGVzLCBpdGVtKTtcclxuICAgICAgaWYgKCFtYXRjaD8uZmlsZT8ubmFtZSkgY29udGludWU7XHJcblxyXG4gICAgICBjb25zdCBlbnJpY2hlZCA9IGF3YWl0IGJ1aWxkRW5yaWNoZWRJdGVtKGl0ZW0sIG1hdGNoKTtcclxuICAgICAgZW5yaWNoZWRCeUlkLnNldChpdGVtLmlkLCBlbnJpY2hlZCk7XHJcbiAgICAgIGVucmljaGVkQ291bnQrKztcclxuICAgIH0gY2F0Y2ggKGVycm9yKSB7XHJcbiAgICAgIGNvbnNvbGUud2FybihcclxuICAgICAgICBcIltNRUdBIEVucmljaF0gSXRlbSBsb29rdXAgZmFpbGVkOlwiLFxyXG4gICAgICAgIGVycm9yIGluc3RhbmNlb2YgRXJyb3IgPyBlcnJvci5tZXNzYWdlIDogZXJyb3IsXHJcbiAgICAgICk7XHJcbiAgICB9XHJcbiAgfVxyXG5cclxuICBpZiAoZW5yaWNoZWRDb3VudCA9PT0gMCkge1xyXG4gICAgcmV0dXJuIHsgaXRlbXMsIGVucmljaGVkQ291bnQ6IDAgfTtcclxuICB9XHJcblxyXG4gIGNvbnNvbGUubG9nKGBbTUVHQSBFbnJpY2hdIFJlc29sdmVkICR7ZW5yaWNoZWRDb3VudH0gdW5kaXNjbG9zZWQgaXRlbShzKSBmcm9tIGFjY291bnQgZm9sZGVycy5gKTtcclxuXHJcbiAgcmV0dXJuIHtcclxuICAgIGl0ZW1zOiBpdGVtcy5tYXAoKGl0ZW0pID0+IGVucmljaGVkQnlJZC5nZXQoaXRlbS5pZCkgPz8gaXRlbSksXHJcbiAgICBlbnJpY2hlZENvdW50LFxyXG4gIH07XHJcbn07XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxccmVzZXQtd29ya3NwYWNlLWRhdGEuanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9yZXNldC13b3Jrc3BhY2UtZGF0YS5qc1wiO2ltcG9ydCBmcyBmcm9tIFwibm9kZTpmcy9wcm9taXNlc1wiO1xyXG5pbXBvcnQgcGF0aCBmcm9tIFwibm9kZTpwYXRoXCI7XHJcbmltcG9ydCB7IHJlc29sdmVGcm9tUm9vdCB9IGZyb20gXCIuL2NhcHRpdmF0ZS9zaGFyZWQuanNcIjtcclxuXHJcbmNvbnN0IFBVQkxJU0hfREFUQV9ESVJTID0gW1wiZGF0YS9wdWJsaXNoLWpvYnNcIiwgXCJkYXRhL3B1Ymxpc2gtcmVzdWx0c1wiXTtcclxuXHJcbmNvbnN0IHNob3VsZEtlZXBQdWJsaXNoRmlsZSA9IChmaWxlTmFtZSkgPT4gZmlsZU5hbWUuc3RhcnRzV2l0aChcImV4YW1wbGUtXCIpO1xyXG5cclxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlc2V0V29ya3NwYWNlRGF0YUZpbGVzKCkge1xyXG4gIGNvbnN0IHJlbW92ZWQgPSBbXTtcclxuXHJcbiAgZm9yIChjb25zdCByZWxhdGl2ZURpciBvZiBQVUJMSVNIX0RBVEFfRElSUykge1xyXG4gICAgY29uc3QgZGlyZWN0b3J5ID0gcmVzb2x2ZUZyb21Sb290KHJlbGF0aXZlRGlyKTtcclxuXHJcbiAgICBsZXQgZW50cmllcyA9IFtdO1xyXG4gICAgdHJ5IHtcclxuICAgICAgZW50cmllcyA9IGF3YWl0IGZzLnJlYWRkaXIoZGlyZWN0b3J5KTtcclxuICAgIH0gY2F0Y2gge1xyXG4gICAgICBjb250aW51ZTtcclxuICAgIH1cclxuXHJcbiAgICBmb3IgKGNvbnN0IGVudHJ5IG9mIGVudHJpZXMpIHtcclxuICAgICAgaWYgKHNob3VsZEtlZXBQdWJsaXNoRmlsZShlbnRyeSkpIHtcclxuICAgICAgICBjb250aW51ZTtcclxuICAgICAgfVxyXG5cclxuICAgICAgY29uc3QgZmlsZVBhdGggPSBwYXRoLmpvaW4oZGlyZWN0b3J5LCBlbnRyeSk7XHJcbiAgICAgIGNvbnN0IHN0YXQgPSBhd2FpdCBmcy5zdGF0KGZpbGVQYXRoKS5jYXRjaCgoKSA9PiBudWxsKTtcclxuXHJcbiAgICAgIGlmICghc3RhdD8uaXNGaWxlKCkpIHtcclxuICAgICAgICBjb250aW51ZTtcclxuICAgICAgfVxyXG5cclxuICAgICAgYXdhaXQgZnMudW5saW5rKGZpbGVQYXRoKTtcclxuICAgICAgcmVtb3ZlZC5wdXNoKHBhdGgucmVsYXRpdmUocmVzb2x2ZUZyb21Sb290KFwiLlwiKSwgZmlsZVBhdGgpKTtcclxuICAgIH1cclxuICB9XHJcblxyXG4gIHJldHVybiB7XHJcbiAgICBvazogdHJ1ZSxcclxuICAgIHJlbW92ZWRDb3VudDogcmVtb3ZlZC5sZW5ndGgsXHJcbiAgICByZW1vdmVkLFxyXG4gIH07XHJcbn1cclxuIiwgImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclxcXFxsb2FkLWVudi5qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvd29ya2VyL2xvYWQtZW52LmpzXCI7aW1wb3J0IGRvdGVudiBmcm9tIFwiZG90ZW52XCI7XHJcbmltcG9ydCBwYXRoIGZyb20gXCJub2RlOnBhdGhcIjtcclxuaW1wb3J0IHsgZmlsZVVSTFRvUGF0aCB9IGZyb20gXCJub2RlOnVybFwiO1xyXG5cclxuY29uc3QgX19kaXJuYW1lID0gcGF0aC5kaXJuYW1lKGZpbGVVUkxUb1BhdGgoaW1wb3J0Lm1ldGEudXJsKSk7XHJcbmNvbnN0IHJvb3REaXJlY3RvcnkgPSBwYXRoLnJlc29sdmUoX19kaXJuYW1lLCBcIi4uXCIpO1xyXG5cclxuZG90ZW52LmNvbmZpZyh7IHBhdGg6IHBhdGguam9pbihyb290RGlyZWN0b3J5LCBcIi5lbnZcIikgfSk7XHJcbmRvdGVudi5jb25maWcoeyBwYXRoOiBwYXRoLmpvaW4ocm9vdERpcmVjdG9yeSwgXCIuZW52LmxvY2FsXCIpLCBvdmVycmlkZTogdHJ1ZSB9KTtcclxuXHJcbmV4cG9ydCBjb25zdCBwcm9qZWN0Um9vdCA9IHJvb3REaXJlY3Rvcnk7XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcYXBpLXV0aWxzLm1qc1wiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwgPSBcImZpbGU6Ly8vQzovVXNlcnMvc2ltdGUvRG9jdW1lbnRzL0dpdGtyYWtlbi9DL2hpbGFsLXVwZGF0ZXMvd29ya2VyL2FwaS11dGlscy5tanNcIjtsZXQgZXJyb3JTZXF1ZW5jZSA9IDA7XHJcblxyXG5leHBvcnQgY29uc3QgcmVhZFJlcXVlc3RCb2R5ID0gYXN5bmMgKHJlcXVlc3QpID0+IHtcclxuICBjb25zdCBjaHVua3MgPSBbXTtcclxuXHJcbiAgZm9yIGF3YWl0IChjb25zdCBjaHVuayBvZiByZXF1ZXN0KSB7XHJcbiAgICBjaHVua3MucHVzaChCdWZmZXIuaXNCdWZmZXIoY2h1bmspID8gY2h1bmsgOiBCdWZmZXIuZnJvbShjaHVuaykpO1xyXG4gIH1cclxuXHJcbiAgY29uc3QgYm9keSA9IEJ1ZmZlci5jb25jYXQoY2h1bmtzKS50b1N0cmluZyhcInV0ZjhcIik7XHJcbiAgcmV0dXJuIGJvZHkgPyBKU09OLnBhcnNlKGJvZHkpIDoge307XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3Qgc2VuZEpzb24gPSAocmVzLCBzdGF0dXNDb2RlLCBwYXlsb2FkKSA9PiB7XHJcbiAgcmVzLnN0YXR1c0NvZGUgPSBzdGF0dXNDb2RlO1xyXG4gIHJlcy5zZXRIZWFkZXIoXCJDb250ZW50LVR5cGVcIiwgXCJhcHBsaWNhdGlvbi9qc29uXCIpO1xyXG4gIHJlcy5lbmQoSlNPTi5zdHJpbmdpZnkocGF5bG9hZCkpO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGxvZ0FwaUVycm9yID0gKGNvbnRleHQsIGVycm9yKSA9PiB7XHJcbiAgY29uc3QgbWVzc2FnZSA9IGVycm9yIGluc3RhbmNlb2YgRXJyb3IgPyBlcnJvci5tZXNzYWdlIDogU3RyaW5nKGVycm9yKTtcclxuICBjb25zb2xlLmVycm9yKGBbaGlsYWwtYXBpXSAke2NvbnRleHR9OmAsIG1lc3NhZ2UpO1xyXG4gIGlmIChlcnJvciBpbnN0YW5jZW9mIEVycm9yICYmIGVycm9yLnN0YWNrKSB7XHJcbiAgICBjb25zb2xlLmVycm9yKGVycm9yLnN0YWNrKTtcclxuICB9XHJcbn07XHJcblxyXG5leHBvcnQgY29uc3Qgc2VuZEVycm9yID0gKHJlcywgZXJyb3IsIHN0YXR1c0NvZGUgPSA1MDAsIGNvbnRleHQgPSBcInJlcXVlc3QgZmFpbGVkXCIpID0+IHtcclxuICBsb2dBcGlFcnJvcihjb250ZXh0LCBlcnJvcik7XHJcblxyXG4gIGNvbnN0IGVycm9ySWQgPSBgZXJyXyR7RGF0ZS5ub3coKX1fJHsrK2Vycm9yU2VxdWVuY2V9YDtcclxuICBzZW5kSnNvbihyZXMsIHN0YXR1c0NvZGUsIHtcclxuICAgIG9rOiBmYWxzZSxcclxuICAgIGVycm9yOiBcIlJlcXVlc3QgZmFpbGVkLlwiLFxyXG4gICAgZXJyb3JJZCxcclxuICB9KTtcclxufTtcclxuIiwgImNvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9kaXJuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZmlsZW5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclxcXFxhcGktYXV0aC5tanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9hcGktYXV0aC5tanNcIjtpbXBvcnQgeyBzZW5kSnNvbiB9IGZyb20gXCIuL2FwaS11dGlscy5tanNcIjtcclxuXHJcbmNvbnN0IFBVQkxJQ19BUElfUEFUSFMgPSBuZXcgU2V0KFtcIi9hcGkvaGVhbHRoXCJdKTtcclxuXHJcbmNvbnN0IGdldENvbmZpZ3VyZWRBcGlTZWNyZXQgPSAoKSA9PiAocHJvY2Vzcy5lbnYuQVBJX1NFQ1JFVCA/PyBcIlwiKS50cmltKCk7XHJcblxyXG5jb25zdCBleHRyYWN0QmVhcmVyVG9rZW4gPSAocmVxKSA9PiB7XHJcbiAgY29uc3QgYXV0aG9yaXphdGlvbiA9IHJlcS5oZWFkZXJzPy5hdXRob3JpemF0aW9uO1xyXG4gIGlmICh0eXBlb2YgYXV0aG9yaXphdGlvbiA9PT0gXCJzdHJpbmdcIiAmJiBhdXRob3JpemF0aW9uLnN0YXJ0c1dpdGgoXCJCZWFyZXIgXCIpKSB7XHJcbiAgICByZXR1cm4gYXV0aG9yaXphdGlvbi5zbGljZShcIkJlYXJlciBcIi5sZW5ndGgpLnRyaW0oKTtcclxuICB9XHJcblxyXG4gIHJldHVybiBcIlwiO1xyXG59O1xyXG5cclxuY29uc3QgZXh0cmFjdFF1ZXJ5VG9rZW4gPSAocmVxKSA9PiB7XHJcbiAgdHJ5IHtcclxuICAgIGNvbnN0IHJlcXVlc3RVcmwgPSBuZXcgVVJMKHJlcS51cmwgPz8gXCIvXCIsIFwiaHR0cDovLzEyNy4wLjAuMVwiKTtcclxuICAgIHJldHVybiAocmVxdWVzdFVybC5zZWFyY2hQYXJhbXMuZ2V0KFwiYWNjZXNzX3Rva2VuXCIpID8/IFwiXCIpLnRyaW0oKTtcclxuICB9IGNhdGNoIHtcclxuICAgIHJldHVybiBcIlwiO1xyXG4gIH1cclxufTtcclxuXHJcbmV4cG9ydCBjb25zdCBpc0FwaUF1dGhSZXF1aXJlZCA9ICgpID0+IEJvb2xlYW4oZ2V0Q29uZmlndXJlZEFwaVNlY3JldCgpKTtcclxuXHJcbmV4cG9ydCBjb25zdCB2ZXJpZnlBcGlBdXRoID0gKHJlcSwgcmVzKSA9PiB7XHJcbiAgY29uc3QgcGF0aG5hbWUgPSAoKCkgPT4ge1xyXG4gICAgdHJ5IHtcclxuICAgICAgcmV0dXJuIG5ldyBVUkwocmVxLnVybCA/PyBcIi9cIiwgXCJodHRwOi8vMTI3LjAuMC4xXCIpLnBhdGhuYW1lO1xyXG4gICAgfSBjYXRjaCB7XHJcbiAgICAgIHJldHVybiByZXEudXJsID8/IFwiXCI7XHJcbiAgICB9XHJcbiAgfSkoKTtcclxuXHJcbiAgaWYgKFBVQkxJQ19BUElfUEFUSFMuaGFzKHBhdGhuYW1lKSkge1xyXG4gICAgcmV0dXJuIHRydWU7XHJcbiAgfVxyXG5cclxuICBjb25zdCBjb25maWd1cmVkU2VjcmV0ID0gZ2V0Q29uZmlndXJlZEFwaVNlY3JldCgpO1xyXG4gIGlmICghY29uZmlndXJlZFNlY3JldCkge1xyXG4gICAgcmV0dXJuIHRydWU7XHJcbiAgfVxyXG5cclxuICBjb25zdCBwcm92aWRlZFRva2VuID0gZXh0cmFjdEJlYXJlclRva2VuKHJlcSkgfHwgZXh0cmFjdFF1ZXJ5VG9rZW4ocmVxKTtcclxuICBpZiAocHJvdmlkZWRUb2tlbiAmJiBwcm92aWRlZFRva2VuID09PSBjb25maWd1cmVkU2VjcmV0KSB7XHJcbiAgICByZXR1cm4gdHJ1ZTtcclxuICB9XHJcblxyXG4gIHNlbmRKc29uKHJlcywgNDAxLCB7IG9rOiBmYWxzZSwgZXJyb3I6IFwiVW5hdXRob3JpemVkXCIgfSk7XHJcbiAgcmV0dXJuIGZhbHNlO1xyXG59O1xyXG4iLCAiY29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2Rpcm5hbWUgPSBcIkM6XFxcXFVzZXJzXFxcXHNpbXRlXFxcXERvY3VtZW50c1xcXFxHaXRrcmFrZW5cXFxcQ1xcXFxoaWxhbC11cGRhdGVzXFxcXHdvcmtlclwiO2NvbnN0IF9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9maWxlbmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXFxcXHByb3h5LWF1ZGlvLXBvbGljeS5tanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9wcm94eS1hdWRpby1wb2xpY3kubWpzXCI7Y29uc3QgQkxPQ0tFRF9IT1NUTkFNRVMgPSBuZXcgU2V0KFtcclxuICBcImxvY2FsaG9zdFwiLFxyXG4gIFwibWV0YWRhdGEuZ29vZ2xlLmludGVybmFsXCIsXHJcbiAgXCJtZXRhZGF0YS5nb29nXCIsXHJcbl0pO1xyXG5cclxuY29uc3QgQUxMT1dFRF9IT1NUX1NVRkZJWEVTID0gW1xyXG4gIFwibGl2ZW1hc2ppZC5jb21cIixcclxuICBcIm1lZ2EubnpcIixcclxuICBcIm1lZ2EuY28ubnpcIixcclxuICBcIm1peGxyLmNvbVwiLFxyXG4gIFwiYWxoaWxhbC5jby56YVwiLFxyXG4gIFwiZHJvcGJveC5jb21cIixcclxuICBcImRyb3Bib3h1c2VyY29udGVudC5jb21cIixcclxuICBcImNhcHRpdmF0ZS5mbVwiLFxyXG4gIFwiandwbGF0Zm9ybS5jb21cIixcclxuICBcImp3cGxheWVyLmNvbVwiLFxyXG4gIFwic291bmRjbG91ZC5jb21cIixcclxuICBcInNuZGNkbi5jb21cIixcclxuICBcImFyY2hpdmUub3JnXCIsXHJcbl07XHJcblxyXG5jb25zdCBpc1ByaXZhdGVJcHY0ID0gKGhvc3RuYW1lKSA9PiB7XHJcbiAgY29uc3QgbWF0Y2ggPSAvXihcXGR7MSwzfSlcXC4oXFxkezEsM30pXFwuKFxcZHsxLDN9KVxcLihcXGR7MSwzfSkkLy5leGVjKGhvc3RuYW1lKTtcclxuICBpZiAoIW1hdGNoKSB7XHJcbiAgICByZXR1cm4gZmFsc2U7XHJcbiAgfVxyXG5cclxuICBjb25zdCBvY3RldHMgPSBtYXRjaC5zbGljZSgxKS5tYXAoTnVtYmVyKTtcclxuICBpZiAob2N0ZXRzLnNvbWUoKHZhbHVlKSA9PiB2YWx1ZSA+IDI1NSkpIHtcclxuICAgIHJldHVybiB0cnVlO1xyXG4gIH1cclxuXHJcbiAgY29uc3QgW2EsIGJdID0gb2N0ZXRzO1xyXG4gIGlmIChhID09PSAxMCkgcmV0dXJuIHRydWU7XHJcbiAgaWYgKGEgPT09IDEyNykgcmV0dXJuIHRydWU7XHJcbiAgaWYgKGEgPT09IDApIHJldHVybiB0cnVlO1xyXG4gIGlmIChhID09PSAxNjkgJiYgYiA9PT0gMjU0KSByZXR1cm4gdHJ1ZTtcclxuICBpZiAoYSA9PT0gMTcyICYmIGIgPj0gMTYgJiYgYiA8PSAzMSkgcmV0dXJuIHRydWU7XHJcbiAgaWYgKGEgPT09IDE5MiAmJiBiID09PSAxNjgpIHJldHVybiB0cnVlO1xyXG4gIGlmIChhID09PSAxMDAgJiYgYiA+PSA2NCAmJiBiIDw9IDEyNykgcmV0dXJuIHRydWU7XHJcblxyXG4gIHJldHVybiBmYWxzZTtcclxufTtcclxuXHJcbmNvbnN0IGlzUHJpdmF0ZUlwdjYgPSAoaG9zdG5hbWUpID0+IHtcclxuICBjb25zdCBub3JtYWxpemVkID0gaG9zdG5hbWUudG9Mb3dlckNhc2UoKTtcclxuICByZXR1cm4gKFxyXG4gICAgbm9ybWFsaXplZCA9PT0gXCI6OjFcIiB8fFxyXG4gICAgbm9ybWFsaXplZC5zdGFydHNXaXRoKFwiZmNcIikgfHxcclxuICAgIG5vcm1hbGl6ZWQuc3RhcnRzV2l0aChcImZkXCIpIHx8XHJcbiAgICBub3JtYWxpemVkLnN0YXJ0c1dpdGgoXCJmZTgwOlwiKVxyXG4gICk7XHJcbn07XHJcblxyXG5jb25zdCBpc0FsbG93ZWRIb3N0bmFtZSA9IChob3N0bmFtZSkgPT4ge1xyXG4gIGNvbnN0IG5vcm1hbGl6ZWQgPSBob3N0bmFtZS50cmltKCkudG9Mb3dlckNhc2UoKS5yZXBsYWNlKC9cXC4kLywgXCJcIik7XHJcbiAgaWYgKCFub3JtYWxpemVkIHx8IEJMT0NLRURfSE9TVE5BTUVTLmhhcyhub3JtYWxpemVkKSkge1xyXG4gICAgcmV0dXJuIGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgaWYgKGlzUHJpdmF0ZUlwdjQobm9ybWFsaXplZCkgfHwgaXNQcml2YXRlSXB2Nihub3JtYWxpemVkKSkge1xyXG4gICAgcmV0dXJuIGZhbHNlO1xyXG4gIH1cclxuXHJcbiAgcmV0dXJuIEFMTE9XRURfSE9TVF9TVUZGSVhFUy5zb21lKFxyXG4gICAgKHN1ZmZpeCkgPT4gbm9ybWFsaXplZCA9PT0gc3VmZml4IHx8IG5vcm1hbGl6ZWQuZW5kc1dpdGgoYC4ke3N1ZmZpeH1gKSxcclxuICApO1xyXG59O1xyXG5cclxuZXhwb3J0IGNvbnN0IGFzc2VydFByb3h5QXVkaW9VcmxBbGxvd2VkID0gKHRhcmdldFVybCkgPT4ge1xyXG4gIGlmICghdGFyZ2V0VXJsIHx8ICEvXmh0dHBzPzpcXC9cXC8vaS50ZXN0KHRhcmdldFVybCkpIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihcIkludmFsaWQgYXVkaW8gVVJMLlwiKTtcclxuICB9XHJcblxyXG4gIGxldCBwYXJzZWQ7XHJcbiAgdHJ5IHtcclxuICAgIHBhcnNlZCA9IG5ldyBVUkwodGFyZ2V0VXJsKTtcclxuICB9IGNhdGNoIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihcIkludmFsaWQgYXVkaW8gVVJMLlwiKTtcclxuICB9XHJcblxyXG4gIGlmIChwYXJzZWQucHJvdG9jb2wgIT09IFwiaHR0cDpcIiAmJiBwYXJzZWQucHJvdG9jb2wgIT09IFwiaHR0cHM6XCIpIHtcclxuICAgIHRocm93IG5ldyBFcnJvcihcIkludmFsaWQgYXVkaW8gVVJMLlwiKTtcclxuICB9XHJcblxyXG4gIGlmICghaXNBbGxvd2VkSG9zdG5hbWUocGFyc2VkLmhvc3RuYW1lKSkge1xyXG4gICAgdGhyb3cgbmV3IEVycm9yKFwiQXVkaW8gaG9zdCBpcyBub3QgYWxsb3dlZC5cIik7XHJcbiAgfVxyXG5cclxuICByZXR1cm4gcGFyc2VkLnRvU3RyaW5nKCk7XHJcbn07XHJcbiIsICJjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfZGlybmFtZSA9IFwiQzpcXFxcVXNlcnNcXFxcc2ltdGVcXFxcRG9jdW1lbnRzXFxcXEdpdGtyYWtlblxcXFxDXFxcXGhpbGFsLXVwZGF0ZXNcXFxcd29ya2VyXCI7Y29uc3QgX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ZpbGVuYW1lID0gXCJDOlxcXFxVc2Vyc1xcXFxzaW10ZVxcXFxEb2N1bWVudHNcXFxcR2l0a3Jha2VuXFxcXENcXFxcaGlsYWwtdXBkYXRlc1xcXFx3b3JrZXJcXFxcYXBpLXBsdWdpbi5tanNcIjtjb25zdCBfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsID0gXCJmaWxlOi8vL0M6L1VzZXJzL3NpbXRlL0RvY3VtZW50cy9HaXRrcmFrZW4vQy9oaWxhbC11cGRhdGVzL3dvcmtlci9hcGktcGx1Z2luLm1qc1wiO2ltcG9ydCB7IGhhbmRsZUFwaVJlcXVlc3QgfSBmcm9tIFwiLi9hcGktcm91dGVzLm1qc1wiO1xyXG5cclxuZXhwb3J0IGNvbnN0IGNyZWF0ZUFwaVNlcnZlclBsdWdpbiA9ICgpID0+ICh7XHJcbiAgbmFtZTogXCJoaWxhbC1hcGktc2VydmVyXCIsXHJcbiAgY29uZmlndXJlU2VydmVyKHNlcnZlcikge1xyXG4gICAgc2VydmVyLm1pZGRsZXdhcmVzLnVzZShhc3luYyAocmVxLCByZXMsIG5leHQpID0+IHtcclxuICAgICAgaWYgKCFyZXEudXJsPy5zdGFydHNXaXRoKFwiL2FwaS9cIikpIHtcclxuICAgICAgICBuZXh0KCk7XHJcbiAgICAgICAgcmV0dXJuO1xyXG4gICAgICB9XHJcblxyXG4gICAgICBjb25zdCBoYW5kbGVkID0gYXdhaXQgaGFuZGxlQXBpUmVxdWVzdChyZXEsIHJlcyk7XHJcbiAgICAgIGlmICghaGFuZGxlZCkge1xyXG4gICAgICAgIG5leHQoKTtcclxuICAgICAgfVxyXG4gICAgfSk7XHJcbiAgfSxcclxufSk7XHJcbiJdLAogICJtYXBwaW5ncyI6ICI7Ozs7Ozs7Ozs7O0FBQUEsSUFTYSxrQkFpQkE7QUExQmI7QUFBQTtBQVNPLElBQU0sbUJBQW1CLE9BQU8sS0FBSyxVQUFVLENBQUMsR0FBRyxZQUFZLFFBQVc7QUFDL0UsWUFBTSxhQUFhLElBQUksZ0JBQWdCO0FBQ3ZDLFlBQU0sUUFBUSxXQUFXLE1BQU0sV0FBVyxNQUFNLEdBQUcsU0FBUztBQUU1RCxVQUFJO0FBQ0YsZUFBTyxNQUFNLE1BQU0sS0FBSyxFQUFFLEdBQUcsU0FBUyxRQUFRLFdBQVcsT0FBTyxDQUFDO0FBQUEsTUFDbkUsU0FBUyxPQUFPO0FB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QUFDNUMsTUFBSSxtQkFBbUI7QUFDckIsZUFBVywyQ0FBMkMsSUFBSSxLQUFLLFVBQVUsaUJBQWlCO0FBQUEsRUFDNUY7QUFDQSxNQUFJLFdBQVc7QUFDYixlQUFXLGlDQUFpQyxJQUFJLEtBQUssVUFBVSxTQUFTO0FBQUEsRUFDMUU7QUFFQSxTQUFPO0FBQUEsSUFDTCxRQUFRO0FBQUEsTUFDTixNQUFNO0FBQUEsTUFDTixNQUFNO0FBQUEsSUFDUjtBQUFBLElBQ0EsU0FBUztBQUFBLE1BQ1AsTUFBTTtBQUFBLE1BQ04sU0FBUyxpQkFBaUIsZ0JBQWdCO0FBQUEsTUFDMUMsU0FBUyxpQkFBaUIsc0JBQXNCO0FBQUEsSUFDbEQsRUFBRSxPQUFPLE9BQU87QUFBQSxJQUNoQixTQUFTO0FBQUEsTUFDUCxPQUFPO0FBQUEsUUFDTCxLQUFLQyxPQUFLLFFBQVEsa0NBQVcsT0FBTztBQUFBLE1BQ3RDO0FBQUEsSUFDRjtBQUFBLElBQ0EsUUFBUSxPQUFPLEtBQUssVUFBVSxFQUFFLFNBQVMsSUFBSSxhQUFhO0FBQUEsRUFDNUQ7QUFDRixDQUFDOyIsCiAgIm5hbWVzIjogWyJyZXNvbHZlRHJvcGJveEFjY2Vzc1Rva2VuIiwgImRvdGVudiIsICJwYXRoIiwgImZpbGVVUkxUb1BhdGgiLCAiX192aXRlX2luamVjdGVkX29yaWdpbmFsX2ltcG9ydF9tZXRhX3VybCIsICJfX2ZpbGVuYW1lIiwgIl9fZGlybmFtZSIsICJwYXRoIiwgInBhdGgiLCAiZnMiLCAicGF0aCIsICJfX2Rpcm5hbWUiLCAiY29uZmlnUGF0aCIsICJwYXRoIiwgImZzIiwgInBhdGgiLCAicmVhZEZpbGUiLCAicGF0aCIsICJDQVBUSVZBVEVfQVBJX0JBU0VfVVJMIiwgInBhdGgiLCAicmVhZEZpbGUiLCAibGl2ZSIsICJfX3ZpdGVfaW5qZWN0ZWRfb3JpZ2luYWxfaW1wb3J0X21ldGFfdXJsIiwgInBhdGgiLCAiam9iUGF0aCIsICJjb25maWdQYXRoIiwgImxpdmUiLCAiZnMiLCAib3MiLCAicGF0aCIsICJmcyIsICJwYXRoIiwgIm9zIiwgImZzIiwgInBhdGgiLCAicGF0aCIsICJmcyIsICJkb3RlbnYiLCAicGF0aCIsICJmaWxlVVJMVG9QYXRoIiwgIl9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwiLCAiX19maWxlbmFtZSIsICJmaWxlVVJMVG9QYXRoIiwgIl9fZGlybmFtZSIsICJwYXRoIiwgImRvdGVudiIsICJGaWxlIiwgImZzIiwgIm9zIiwgInBhdGgiLCAicGFyc2VGb2xkZXJJZEZyb21TaGFyZVVybCIsICJmaW5kTWVnYUZpbGVOb2RlIiwgIkZpbGUiLCAidGltZXN0YW1wTWF0Y2giLCAiZnMiLCAicGF0aCIsICJvcyIsICJwYXRoIiwgImZzIiwgInBhdGgiLCAiZnMiLCAicGF0aCIsICJhdWRpb0J1ZmZlciIsICJjb25maWdQYXRoIiwgInJlc29sdmVEcm9wYm94QWNjZXNzVG9rZW4iLCAiZnMiLCAiRmlsZSIsICJBVURJT19GSUxFX1BBVFRFUk4iLCAiZW5zdXJlQ2hpbGRyZW4iLCAiZmluZFllYXJGb2xkZXIiLCAiRmlsZSIsICJmaW5kWWVhckZvbGRlciIsICJlbnN1cmVDaGlsZHJlbiIsICJBVURJT19GSUxFX1BBVFRFUk4iLCAiTU9OVEhfSU5ERVgiLCAicGFyc2VSZWNvcmRlZERhdGVGcm9tVGl0bGUiLCAiZm9ybWF0RGF0ZUZyb21UaW1lc3RhbXAiLCAicmVzb2x2ZVJlY29yZGVkRGF0ZSIsICJmb3JtYXRCeXRlcyIsICJlbnN1cmVDaGlsZHJlbiIsICJmaW5kWWVhckZvbGRlciIsICJmaW5kUHJvZ3JhbW1lRm9sZGVyIiwgImZvbGRlckNhY2hlIiwgImZzIiwgInBhdGgiLCAiZnMiLCAicGF0aCIsICJkb3RlbnYiLCAicGF0aCIsICJmaWxlVVJMVG9QYXRoIiwgIl9fdml0ZV9pbmplY3RlZF9vcmlnaW5hbF9pbXBvcnRfbWV0YV91cmwiLCAiX19kaXJuYW1lIiwgInBhdGgiLCAiZmlsZVVSTFRvUGF0aCIsICJkb3RlbnYiLCAicHJvamVjdFJvb3QiLCAicGF0aCIsICJwcm9qZWN0Um9vdCIsICJmcyIsICJzY2FuTWFzamlkU2l0ZVNvdXJjZSIsICJzY2FuTGl2ZU1hc2ppZFNvdXJjZSIsICJidWZmZXIiLCAicmVzb2x2ZURyb3Bib3hBY2Nlc3NUb2tlbiIsICJwYXRoIl0KfQo=
