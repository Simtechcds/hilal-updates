import { Storage } from "megajs";
import { getMegaRuntimeConfig } from "./mega-runtime.js";

// One Storage session per dev-server process lifetime
let _session = null;
let _sessionPromise = null;

/**
 * Returns a cached authenticated megajs Storage instance, or null if no
 * MEGA credentials are configured in .env.
 *
 * A single promise is kept so concurrent callers share the same login round-trip.
 */
export const getAuthenticatedStorage = async () => {
  const config = getMegaRuntimeConfig();
  if (!config.email || !config.password) return null;

  if (_session) return _session;

  if (!_sessionPromise) {
    _sessionPromise = new Storage({
      email: config.email,
      password: config.password,
    }).ready
      .then((storage) => {
        _session = storage;
        console.log(`[MEGA] Authenticated session opened for ${config.email}`);
        return storage;
      })
      .catch((err) => {
        _sessionPromise = null; // allow retry on next call
        console.warn("[MEGA] Authenticated login failed:", err.message);
        throw err;
      });
  }

  return _sessionPromise;
};
