/**
 * Shared Node.js worker utilities.
 * Import helpers from here to avoid duplicating them across worker modules.
 */

/**
 * Retries an async function up to maxRetries times using exponential backoff.
 * Delays: 1s, 2s, 4s... (delayMs * 2^(attempt-1))
 *
 * @param {() => Promise<T>} fn - The async function to retry.
 * @param {number} maxRetries - Maximum number of attempts (default 3).
 * @param {number} delayMs - Base delay in ms before first retry (default 1000).
 */
export const withRetry = async (fn, maxRetries = 3, delayMs = 1000) => {
  let lastErr;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise((res) => setTimeout(res, delayMs * Math.pow(2, attempt - 1)));
      }
    }
  }
  throw lastErr;
};
