import { Storage } from "megajs";
import { getMegaRuntimeConfig } from "./mega-runtime.js";

// One Storage session per dev-server process lifetime
let _session = null;
let _sessionPromise = null;
// Repeated failed logins get a MEGA account locked, so a failure pauses all logins in this process.
const LOGIN_FAILURE_PAUSE_MS = 6 * 60 * 60 * 1000;
let _loginPausedUntil = 0;
let _lastLoginError = "";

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

  if (!_sessionPromise && Date.now() < _loginPausedUntil) {
    throw new Error(
      `MEGA login paused until ${new Date(_loginPausedUntil).toISOString()} after a failed login: ${_lastLoginError}`,
    );
  }

  if (!_sessionPromise) {
    const storageInstance = new Storage({
      email: config.email,
      password: config.password,
      // keepalive polls MEGA for account changes forever and keeps the process alive.
      keepalive: false,
    });

    // Suppress uncaught EventEmitter errors from background MEGA network drops/timeouts
    storageInstance.on("error", (err) => {
      console.warn("[MEGA] Background storage network glitch:", err?.message || err);
    });
    if (storageInstance.api) {
      storageInstance.api.on("error", (err) => {
        console.warn("[MEGA] Background API network glitch:", err?.message || err);
      });
    }

    _sessionPromise = storageInstance.ready
      .then((storage) => {
        _session = storage;
        if (storage.api) {
          storage.api.on("error", (err) => {
            console.warn("[MEGA] Background API network glitch:", err?.message || err);
          });
        }
        console.log(`[MEGA] Authenticated session opened for ${config.email}`);
        return storage;
      })
      .catch((err) => {
        _sessionPromise = null;
        _loginPausedUntil = Date.now() + LOGIN_FAILURE_PAUSE_MS;
        _lastLoginError = err.message;
        console.warn("[MEGA] Authenticated login failed:", err.message);
        throw err;
      });
  }

  return _sessionPromise;
};

/** Ends the cached session so the next call logs in afresh. */
export const closeAuthenticatedStorage = async () => {
  const session = _session;
  _session = null;
  _sessionPromise = null;
  if (!session) return;
  try {
    await session.close();
  } catch {
    /* session already gone */
  }
};

