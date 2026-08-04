import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useLoginHandoff } from "@/lib/login-handoff";

/** Soft light green bridge between login and Import. */
const VEIL_BACKGROUND =
  "linear-gradient(165deg, #e8f5e9 0%, #dcedc8 45%, #e6f2e0 100%)";

const READY_HOLD_MS = 60;
const REVEAL_DURATION_MS = 480;

/**
 * Bridges login → app with a light-green fade. Cover holds briefly so Import
 * can mount, then fades out to reveal the workspace.
 */
export const LoginHandoffVeil = () => {
  const { phase, setPhase } = useLoginHandoff();
  const location = useLocation();
  const prevPathRef = useRef(location.pathname);
  const phaseRef = useRef(phase);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    if (phaseRef.current === "cover" && location.pathname !== prevPathRef.current) {
      prevPathRef.current = location.pathname;
      const ready = window.setTimeout(() => setPhase("reveal"), READY_HOLD_MS);
      return () => window.clearTimeout(ready);
    }
    prevPathRef.current = location.pathname;
  }, [location.pathname, setPhase]);

  // Safety: never leave the veil stuck covering the app (missed path change / remount).
  useEffect(() => {
    if (phase !== "cover") return;
    const stuck = window.setTimeout(() => setPhase("reveal"), 1200);
    return () => window.clearTimeout(stuck);
  }, [phase, setPhase]);

  useEffect(() => {
    if (phase !== "reveal") return;
    const timeout = window.setTimeout(() => setPhase("idle"), REVEAL_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, [phase, setPhase]);

  if (phase === "idle") return null;

  return (
    <div className="login-handoff-veil fixed inset-0 z-[9999]" data-phase={phase} aria-hidden>
      <div className="login-handoff-shade absolute inset-0" style={{ background: VEIL_BACKGROUND }} />
    </div>
  );
};
