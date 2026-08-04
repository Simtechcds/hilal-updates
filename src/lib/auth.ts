const AUTH_STORAGE_KEY = "hilal-updates-auth";

/** "Remembered" logins live in localStorage (survive browser restarts).
 * Session-only logins live in sessionStorage (cleared when the tab/browser closes). */
export const isAuthed = () => {
  if (typeof window === "undefined") return false;
  return (
    window.localStorage.getItem(AUTH_STORAGE_KEY) === "granted" ||
    window.sessionStorage.getItem(AUTH_STORAGE_KEY) === "granted"
  );
};

export const grantAuth = (remember: boolean) => {
  if (remember) {
    window.localStorage.setItem(AUTH_STORAGE_KEY, "granted");
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } else {
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, "granted");
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
  }
};

export const revokeAuth = () => {
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
  window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  // Next login → Index mount may claim one fresh source scan again.
  void import("@/lib/source-scan-session")
    .then(({ resetInitialSourceScanClaim }) => resetInitialSourceScanClaim())
    .catch(() => undefined);
};
