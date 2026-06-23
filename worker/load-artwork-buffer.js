import fs from "node:fs/promises";
import { resolveFromRoot } from "./captivate/shared.js";

/**
 * Load category artwork from a public URL path (e.g. /audio/iHilal_webp/02iHilalMorning.webp).
 * @param {string | undefined} thumbnailPath
 * @returns {Promise<Buffer | null>}
 */
export async function loadArtworkBuffer(thumbnailPath) {
  if (!thumbnailPath || typeof thumbnailPath !== "string") {
    return null;
  }

  try {
    const artworkPath = resolveFromRoot("public", thumbnailPath.replace(/^\//, ""));
    return await fs.readFile(artworkPath);
  } catch (error) {
    console.warn(
      "Could not load artwork:",
      error instanceof Error ? error.message : String(error),
    );
    return null;
  }
}
