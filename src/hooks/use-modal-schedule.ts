import { useCallback, useEffect, useRef, useState } from "react";
import type { AutomationSettings } from "@/lib/automation-settings";
import {
  cancelModalScheduleChange,
  fetchModalSchedule,
  requestModalScheduleChange,
  type ModalScheduleState,
} from "@/lib/automation-schedule-sync";

const POLL_MS = 5 * 60 * 1000;
const POLL_PENDING_MS = 60 * 1000;

/** The schedule Railway holds for Modal, re-read on focus, and every minute while an approval waits. */
export const useModalSchedule = () => {
  const [state, setState] = useState<ModalScheduleState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const hasPending = Boolean(state?.pending);
  const mountedRef = useRef(true);

  const refresh = useCallback(async () => {
    const next = await fetchModalSchedule();
    if (!mountedRef.current) return;
    if (next) setState(next);
    setLoaded(true);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refresh();
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  useEffect(() => {
    const timer = window.setInterval(() => void refresh(), hasPending ? POLL_PENDING_MS : POLL_MS);
    return () => window.clearInterval(timer);
  }, [hasPending, refresh]);

  const requestChange = useCallback(async (settings: AutomationSettings) => {
    const next = await requestModalScheduleChange(settings);
    if (mountedRef.current) setState(next);
    return next;
  }, []);

  const cancelChange = useCallback(async () => {
    const next = await cancelModalScheduleChange();
    if (mountedRef.current) setState(next);
  }, []);

  return { state, loaded, refresh, requestChange, cancelChange };
};
