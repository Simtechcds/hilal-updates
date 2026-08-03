/**
 * Unwrap a fetch error into a human-readable message that includes the
 * underlying system cause (ECONNREFUSED, ENOTFOUND, ETIMEDOUT, etc.).
 */
const describeFetchError = (error, url) => {
  if (error instanceof Error && error.name === "AbortError") {
    return `Request to ${String(url)} timed out.`;
  }

  // Node's undici fetch wraps the real cause inside error.cause
  const cause = error?.cause;
  const code = cause?.code || error?.code;
  const syscall = cause?.syscall || error?.syscall;

  if (code === "ENOTFOUND") {
    return `DNS lookup failed for ${String(url)} — host not found.`;
  }
  if (code === "ECONNREFUSED") {
    return `Connection refused by ${String(url)}.`;
  }
  if (code === "ECONNRESET") {
    return `Connection reset while fetching ${String(url)}.`;
  }
  if (code === "ETIMEDOUT") {
    return `Connection to ${String(url)} timed out at the socket level.`;
  }
  if (code === "CERT_HAS_EXPIRED" || code === "UNABLE_TO_VERIFY_LEAF_SIGNATURE") {
    return `TLS/SSL error for ${String(url)}: ${code}.`;
  }

  const detail = [
    cause?.message || error?.message,
    code && `code=${code}`,
    syscall && `syscall=${syscall}`,
  ]
    .filter(Boolean)
    .join(", ");

  return `Network error fetching ${String(url)}${detail ? `: ${detail}` : "."}`;
};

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
    throw new Error(describeFetchError(error, url));
  } finally {
    clearTimeout(timer);
  }
};

/** Timeout for large media downloads where 30s is too aggressive. */
export const AUDIO_FETCH_TIMEOUT_MS = 5 * 60_000;

/**
 * Determines whether a fetch error is transient and worth retrying.
 */
export const isTransientError = (error) => {
  const msg = error?.message ?? "";
  const cause = error?.cause;
  const code = cause?.code || error?.code;

  const transientCodes = ["ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "EPIPE"];
  if (code && transientCodes.includes(code)) return true;

  // Node's generic "fetch failed" with no useful code — likely transient
  if (/fetch failed/i.test(msg) || /network error/i.test(msg)) return true;

  // HTTP-level timeouts or rate-limiting (429 / 503 / rate limit)
  if (
    /timed out/i.test(msg) ||
    /429/i.test(msg) ||
    /503/i.test(msg) ||
    /rate limit/i.test(msg) ||
    /too many requests/i.test(msg)
  ) {
    return true;
  }

  return false;
};

/**
 * Retry wrapper for async operations that may fail transiently.
 *
 * @param {() => Promise<T>} fn - async function to execute
 * @param {{ retries?: number, delayMs?: number, label?: string }} [opts]
 * @returns {Promise<T>}
 */
export const withRetry = async (fn, { retries = 2, delayMs = 5_000, label = "operation" } = {}) => {
  let lastError;
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt <= retries && isTransientError(error)) {
        console.warn(
          `[Retry] ${label} failed (attempt ${attempt}/${retries + 1}): ${error.message} — retrying in ${delayMs / 1000}s…`,
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      } else {
        break;
      }
    }
  }
  throw lastError;
};
