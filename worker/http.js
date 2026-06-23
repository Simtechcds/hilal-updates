/**
 * fetch wrapper that aborts after a timeout so a hung upstream never blocks the
 * dev server indefinitely.
 *
 * @param {string | URL} url
 * @param {RequestInit} [options]
 * @param {number} [timeoutMs] - defaults to 30s; use a larger value for large downloads.
 * @returns {Promise<Response>}
 */
export const fetchWithTimeout = async (url, options = {}, timeoutMs = 30_000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error(`Request to ${String(url)} timed out after ${Math.round(timeoutMs / 1000)}s.`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
};

/** Timeout for large media downloads where 30s is too aggressive. */
export const AUDIO_FETCH_TIMEOUT_MS = 5 * 60_000;
