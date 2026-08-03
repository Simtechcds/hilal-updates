import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { useLoginHandoff } from "@/lib/login-handoff";

const SHELL_GRADIENT = "linear-gradient(180deg, #0d2818 0%, #12331d 50%, #163d22 100%)";
const BAR_GRADIENT = "linear-gradient(180deg, #86EFAC 0%, #22C55E 42%, #15803D 100%)";
const WIPE_DURATION_MS = 650;

/**
 * Persists above <Routes> so the "cover" phase set by Login survives the
 * route change to "/", then plays the wipe reveal once the new page is
 * mounted underneath it.
 */
export const LoginHandoffVeil = () => {
  const { phase, setPhase } = useLoginHandoff();
  const location = useLocation();
  const prevPathRef = useRef(location.pathname);
  const phaseRef = useRef(phase);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Only reacts to route changes (not to `phase` itself), so it can't
  // re-fire and clobber the timeout below when phase flips to "wipe".
  useEffect(() => {
    if (phaseRef.current === "cover" && location.pathname !== prevPathRef.current) {
      prevPathRef.current = location.pathname;
      setPhase("wipe");
    } else {
      prevPathRef.current = location.pathname;
    }
  }, [location.pathname, setPhase]);

  useEffect(() => {
    if (phase !== "wipe") return;
    const timeout = window.setTimeout(() => setPhase("idle"), WIPE_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, [phase, setPhase]);

  if (phase === "idle") return null;

  return (
    <div className="login-handoff-veil fixed inset-0 z-[9999]" data-phase={phase} aria-hidden>
      <div className="login-handoff-shade absolute inset-0" style={{ background: SHELL_GRADIENT }} />
      <div className="login-handoff-bar" style={{ background: BAR_GRADIENT, boxShadow: "0 0 18px rgba(34,197,94,0.55), 0 0 4px rgba(34,197,94,0.9), 8px 0 28px rgba(34,197,94,0.25)" }} />
    </div>
  );
};
