import fs from "node:fs/promises";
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
    const artworkPath = resolveFromRoot("public", resolvedPath.replace(/^\//, ""));
    return await fs.readFile(artworkPath);
  } catch (error) {
    console.warn(
      "Could not load artwork:",
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}
