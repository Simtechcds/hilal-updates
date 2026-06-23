import fs from "node:fs/promises";
import path from "node:path";
import { resolveFromRoot } from "./captivate/shared.js";
import { resolveCategoryThumbnailPath } from "./category-thumbnail.js";

/**
 * Load category artwork from a public URL path (e.g. /audio/iHilal_webp/02iHilalMorning.webp).
 * Falls back to category/album name when thumbnail path is missing.
 * @param {string | undefined} thumbnailPath
 * @param {{ category?: string; album?: string }} [options]
 * @returns {Promise<Buffer | null>}
 */
export async function loadArtworkBuffer(thumbnailPath, { category, album } = {}) {
  const resolvedPath =
    thumbnailPath || resolveCategoryThumbnailPath(category || album || "miscellaneous");

  if (!resolvedPath || typeof resolvedPath !== "string") {
    return null;
  }

  try {
    const publicRoot = resolveFromRoot("public");
    const artworkPath = path.resolve(publicRoot, resolvedPath.replace(/^\//, ""));
    const relative = path.relative(publicRoot, artworkPath);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      console.warn("Refusing to load artwork outside the public directory:", resolvedPath);
      return null;
    }
    return await fs.readFile(artworkPath);
  } catch (error) {
    console.warn(
      "Could not load artwork:",
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}
