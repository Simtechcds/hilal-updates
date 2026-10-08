const AUTH_STORAGE_KEY = "hilal-updates-auth";

/** Saved login lasts until local midnight, the same day as the date code.
 * With cache off, the grant lives only in this page load. */
let memoryDay: string | null = null;
const listeners = new Set<() => void>();

export const localDayKey = (now = new Date()) => {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

const notify = () => {
  for (const listener of listeners) listener();
};

const clearStoredAuth = () => {
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
  window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
};

export const isAuthed = () => {
  if (typeof window === "undefined") return false;
  const today = localDayKey();
  if (memoryDay === today) return true;
  memoryDay = null;

  const stored = window.localStorage.getItem(AUTH_STORAGE_KEY);
  if (stored === today) return true;
  if (stored) clearStoredAuth();
  else window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  return false;
};

export const grantAuth = (remember: boolean) => {
  const today = localDayKey();
  window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  if (remember) {
    memoryDay = null;
    window.localStorage.setItem(AUTH_STORAGE_KEY, today);
  } else {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    memoryDay = today;
  }
  notify();
};

export const revokeAuth = () => {
  memoryDay = null;
  if (typeof window !== "undefined") clearStoredAuth();
  notify();
  // Next login → Index mount may claim one fresh source scan again.
  void import("@/lib/source-scan-session")
    .then(({ resetInitialSourceScanClaim }) => resetInitialSourceScanClaim())
    .catch(() => undefined);
};

export const subscribeAuth = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const expireIfDayChanged = () => {
  if (typeof window === "undefined") return;
  if (!isAuthed()) notify();
};

let midnightTimer: number | undefined;

const armMidnightFlush = () => {
  if (typeof window === "undefined") return;
  if (midnightTimer !== undefined) window.clearTimeout(midnightTimer);
  const now = new Date();
  const nextMidnight = new Date(now);
  nextMidnight.setHours(24, 0, 0, 0);
  const delay = Math.max(1000, nextMidnight.getTime() - now.getTime());
  midnightTimer = window.setTimeout(() => {
    memoryDay = null;
    clearStoredAuth();
    notify();
    armMidnightFlush();
  }, delay);
};

if (typeof window !== "undefined") {
  armMidnightFlush();
  window.addEventListener("focus", expireIfDayChanged);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") expireIfDayChanged();
  });
}
