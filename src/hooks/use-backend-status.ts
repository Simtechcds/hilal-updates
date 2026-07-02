import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api-client";

type BackendStatus = "online" | "offline";

/**
 * Polls /api/publish-runtime once on mount (and when the window regains focus)
 * to surface a real backend connectivity status for the header badge.
 */
export const useBackendStatus = (): BackendStatus => {
  const [status, setStatus] = useState<BackendStatus>("online");

  const check = async () => {
    try {
      const res = await apiFetch("/api/publish-runtime", { signal: AbortSignal.timeout(5000) });
      setStatus(res.ok ? "online" : "offline");
    } catch {
      setStatus("offline");
    }
  };

  useEffect(() => {
    void check();

    const handleFocus = () => void check();
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, []);

  return status;
};
