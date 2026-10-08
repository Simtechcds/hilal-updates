import { Storage } from "megajs";
import { clearMegaSession, readMegaSession, writeMegaSession } from "./mega-session.js";

// One resumed MEGA session per process. The password is never read here.
let _session = null;
let _sessionPromise = null;
const SESSION_FAILURE_PAUSE_MS = 6 * 60 * 60 * 1000;
const CONNECT_FAILURE_PAUSE_MS = 15 * 60 * 1000;
let _sessionPausedUntil = 0;
let _lastSessionError = "";
let _connectPausedUntil = 0;

/** Stop the local connection without logging out. Logout would kill the saved token. */
const releaseLocal = (storage) => {
  try {
    storage?.api?.close();
  } catch {
    /* connection already stopped */
  }
};

const openSavedSession = async () => {
  const saved = await readMegaSession();
  if (!saved) return null;

  const storage = Storage.fromJSON({
    ...saved,
    options: {
      ...(saved.options || {}),
      keepalive: false,
      autoload: false,
      autologin: false,
    },
  });
  await storage.ready;

  try {
    await storage.reload(true);
  } catch (error) {
    releaseLocal(storage);
    const message = error instanceof Error ? error.message : String(error);
    if (/ESID|EEXPIRED|ENOENT/i.test(message)) {
      await clearMegaSession();
      throw new Error("MEGA session expired. Connect MEGA again on the Sources page.");
    }
    throw error;
  }

  storage.status = "ready";
  return storage;
};

/**
 * Resumes the saved MEGA session. Returns null when no session has been connected.
 * Does not use MEGA_EMAIL or MEGA_PASSWORD.
 */
export const getAuthenticatedStorage = async () => {
  if (_session) return _session;

  if (!_sessionPromise && Date.now() < _sessionPausedUntil) {
    throw new Error(
      `MEGA session paused until ${new Date(_sessionPausedUntil).toISOString()} after a failed session: ${_lastSessionError}`,
    );
  }

  if (!_sessionPromise) {
    _sessionPromise = openSavedSession()
      .then((storage) => {
        _session = storage;
        if (storage) {
          console.log("[MEGA] Saved session resumed.");
        }
        return storage;
      })
      .catch((err) => {
        _sessionPromise = null;
        _sessionPausedUntil = Date.now() + SESSION_FAILURE_PAUSE_MS;
        _lastSessionError = err.message;
        console.warn("[MEGA] Saved session could not be opened:", err.message);
        throw err;
      });
  }

  return _sessionPromise;
};

/**
 * One sign-in. The password is used for this request and then dropped.
 * A failed sign-in pauses another try for 15 minutes so MEGA is not hammered.
 */
export const connectMegaSession = async ({ email, password, secondFactorCode } = {}) => {
  const trimmedEmail = String(email || "").trim();
  const trimmedPassword = String(password || "");
  if (!trimmedEmail || !trimmedPassword) {
    throw new Error("Email and password are required to connect MEGA.");
  }
  if (Date.now() < _connectPausedUntil) {
    throw new Error(
      `Wait until ${new Date(_connectPausedUntil).toISOString()} before trying MEGA again. The last sign-in failed.`,
    );
  }

  const storage = new Storage({
    email: trimmedEmail,
    password: trimmedPassword,
    secondFactorCode: secondFactorCode ? String(secondFactorCode).trim() : undefined,
    keepalive: false,
    autoload: false,
  });

  try {
    await storage.ready;
    const saved = await writeMegaSession(storage.toJSON());
    releaseLocal(storage);
    _session = null;
    _sessionPromise = null;
    _sessionPausedUntil = 0;
    _lastSessionError = "";
    _connectPausedUntil = 0;
    console.log("[MEGA] Session saved. The password was not stored.");
    return { connected: true, name: saved?.name || "", savedAt: saved?.savedAt || null };
  } catch (error) {
    releaseLocal(storage);
    _connectPausedUntil = Date.now() + CONNECT_FAILURE_PAUSE_MS;
    const message = error instanceof Error ? error.message : String(error);
    console.warn("[MEGA] Connect failed:", message);
    throw error;
  }
};

/** Ends the local handle. The saved token stays valid. */
export const closeAuthenticatedStorage = async () => {
  const session = _session;
  _session = null;
  _sessionPromise = null;
  releaseLocal(session);
};

export const forgetMegaSession = async () => {
  await closeAuthenticatedStorage();
  await clearMegaSession();
};
