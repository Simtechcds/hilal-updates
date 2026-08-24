import { sendError, sendJson, readRequestBody } from "../api-utils.mjs";
import { readJson, resolveFromRoot, writeJson } from "../captivate/shared.js";

const SCAN_CACHE_PATH = resolveFromRoot("data", "source-scan-cache.json");
const RSS_CATALOGUE_PATH = resolveFromRoot("data", "rss-catalogue.json");

const emptyCache = () => ({
  savedAt: null,
  lastScanLabel: null,
  scanNotice: null,
  results: [],
  newItems: [],
});

export const handleSourceScanCache = async (req, res) => {
  if (req.method === "GET") {
    try {
      const cache = await readJson(SCAN_CACHE_PATH).catch(() => emptyCache());
      sendJson(res, 200, {
        ok: true,
        cache: {
          ...emptyCache(),
          ...cache,
          results: Array.isArray(cache?.results) ? cache.results : [],
          newItems: Array.isArray(cache?.newItems) ? cache.newItems : [],
        },
      });
    } catch (error) {
      sendError(res, error);
    }
    return true;
  }

  if (req.method === "PUT" || req.method === "POST") {
    try {
      const body = await readRequestBody(req);
      const results = Array.isArray(body?.results) ? body.results : [];
      const newItems = Array.isArray(body?.newItems) ? body.newItems : [];
      const cache = {
        savedAt: typeof body?.savedAt === "string" ? body.savedAt : new Date().toISOString(),
        lastScanLabel: typeof body?.lastScanLabel === "string" ? body.lastScanLabel : null,
        scanNotice: typeof body?.scanNotice === "string" ? body.scanNotice : null,
        results,
        newItems,
      };
      await writeJson(SCAN_CACHE_PATH, cache);
      sendJson(res, 200, {
        ok: true,
        savedAt: cache.savedAt,
        itemCount: results.reduce((n, r) => n + (r.items?.length ?? 0), 0),
      });
    } catch (error) {
      sendError(res, error);
    }
    return true;
  }

  return false;
};

const emptyRssCatalogue = () => ({
  savedAt: null,
  results: [],
});

export const handleRssCatalogue = async (req, res) => {
  if (req.method === "GET") {
    try {
      const catalogue = await readJson(RSS_CATALOGUE_PATH).catch(() => emptyRssCatalogue());
      sendJson(res, 200, {
        ok: true,
        catalogue: {
          ...emptyRssCatalogue(),
          ...catalogue,
          results: Array.isArray(catalogue?.results) ? catalogue.results : [],
        },
      });
    } catch (error) {
      sendError(res, error);
    }
    return true;
  }

  if (req.method === "PUT" || req.method === "POST") {
    try {
      const body = await readRequestBody(req);
      const results = Array.isArray(body?.results) ? body.results : [];
      const catalogue = {
        savedAt: typeof body?.savedAt === "string" ? body.savedAt : new Date().toISOString(),
        results,
      };
      await writeJson(RSS_CATALOGUE_PATH, catalogue);
      sendJson(res, 200, {
        ok: true,
        savedAt: catalogue.savedAt,
        episodeCount: results.reduce((n, r) => n + (Array.isArray(r.items) ? r.items.length : 0), 0),
      });
    } catch (error) {
      sendError(res, error);
    }
    return true;
  }

  return false;
};
