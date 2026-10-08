/**
 * Saved MEGA session (sid + account key). The password is never written.
 * Modal copies this file onto its volume. The open site uses the same file
 * on the API server so a scan can run while the dashboard is open.
 */

import { readJson, resolveFromRoot, writeJson } from "./captivate/shared.js";

export const SESSION_PATH = resolveFromRoot("data", "mega-session.json");

/** Drop the login and password. megajs can resume from sid + key alone. */
export const toStoredMegaSession = (session, savedAt = new Date().toISOString()) => {
  if (!session || typeof session !== "object") return null;
  const sid = typeof session.sid === "string" ? session.sid.trim() : "";
  const key = typeof session.key === "string" ? session.key.trim() : "";
  if (!sid || !key) return null;

  const options = session.options && typeof session.options === "object" ? { ...session.options } : {};
  delete options.password;
  delete options.secondFactorCode;
  delete options.email;
  options.keepalive = false;
  options.autoload = false;
  options.autologin = false;

  return {
    key,
    sid,
    name: typeof session.name === "string" ? session.name : "",
    user: typeof session.user === "string" ? session.user : "",
    options,
    savedAt,
  };
};

export const megaSessionStatus = (session) => ({
  connected: Boolean(session?.sid && session?.key),
  name: session?.name || "",
  savedAt: session?.savedAt || null,
});

export const readMegaSessionRecord = async (filePath = SESSION_PATH) => {
  try {
    const raw = await readJson(filePath);
    return raw && typeof raw === "object" ? raw : null;
  } catch {
    return null;
  }
};

export const readMegaSession = async (filePath = SESSION_PATH) => {
  const raw = await readMegaSessionRecord(filePath);
  if (!raw) return null;
  return toStoredMegaSession(raw, raw.savedAt);
};

export const writeMegaSession = async (session, filePath = SESSION_PATH) => {
  const stored = toStoredMegaSession(session, session?.savedAt || new Date().toISOString());
  if (!stored) {
    throw new Error("MEGA did not return a session.");
  }
  await writeJson(filePath, stored);
  return stored;
};

/** Marks the session forgotten so Modal drops its copy on the next wake. */
export const clearMegaSession = async (filePath = SESSION_PATH) => {
  await writeJson(filePath, { clearedAt: new Date().toISOString() });
};
