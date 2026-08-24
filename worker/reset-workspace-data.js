import fs from "node:fs/promises";
import path from "node:path";
import { resolveFromRoot } from "./captivate/shared.js";

const PUBLISH_DATA_DIRS = ["data/publish-jobs", "data/publish-results"];
const SCAN_CACHE_FILE = "data/source-scan-cache.json";
const RSS_CATALOGUE_FILE = "data/rss-catalogue.json";

const shouldKeepPublishFile = (fileName) => fileName.startsWith("example-");

export async function resetWorkspaceDataFiles() {
  const removed = [];

  const scanCachePath = resolveFromRoot(SCAN_CACHE_FILE);
  try {
    await fs.unlink(scanCachePath);
    removed.push(SCAN_CACHE_FILE);
  } catch {
    // missing is fine
  }

  const rssCataloguePath = resolveFromRoot(RSS_CATALOGUE_FILE);
  try {
    await fs.unlink(rssCataloguePath);
    removed.push(RSS_CATALOGUE_FILE);
  } catch {
    // missing is fine
  }

  for (const relativeDir of PUBLISH_DATA_DIRS) {
    const directory = resolveFromRoot(relativeDir);

    let entries = [];
    try {
      entries = await fs.readdir(directory);
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (shouldKeepPublishFile(entry)) {
        continue;
      }

      const filePath = path.join(directory, entry);
      const stat = await fs.stat(filePath).catch(() => null);

      if (!stat?.isFile()) {
        continue;
      }

      await fs.unlink(filePath);
      removed.push(path.relative(resolveFromRoot("."), filePath));
    }
  }

  return {
    ok: true,
    removedCount: removed.length,
    removed,
  };
}
