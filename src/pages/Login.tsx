import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import masjidLogo from "@/assets/masjid-logo.jpg";
import waterfallVideo from "@/assets/waterfall-intro.webm";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ArrowRight } from "lucide-react";
import { grantAuth, isAuthed } from "@/lib/auth";
import { useLoginHandoff } from "@/lib/login-handoff";

const ACCESS_WORD = "updates";
/** Green accent — readable on the dark waterfall backdrop */
const LOAD_BAR = "#22C55E";
const SHELL_GRADIENT = "linear-gradient(180deg, #0d2818 0%, #12331d 50%, #163d22 100%)";

function easeOutCubic(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function animateProgress(
  from: number,
  to: number,
  durationMs: number,
  onFrame: (pct: number) => void,
  signal?: { cancelled: boolean },
): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = (now: number) => {
      if (signal?.cancelled) {
        resolve();
        return;
      }
      const t = Math.min(1, (now - start) / durationMs);
      onFrame(from + (to - from) * easeOutCubic(t));
      if (t < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}

function waitMs(ms: number, signal?: { cancelled: boolean }) {
  return new Promise<void>((resolve) => {
    const t = window.setTimeout(() => resolve(), ms);
    if (!signal) return;
    const iv = window.setInterval(() => {
      if (signal.cancelled) {
        window.clearTimeout(t);
        window.clearInterval(iv);
        resolve();
      }
    }, 40);
    window.setTimeout(() => window.clearInterval(iv), ms + 80);
  });
}

export default function Login() {
  const navigate = useNavigate();
  const handoff = useLoginHandoff();
  const [value, setValue] = useState("");
  const [remember, setRemember] = useState(true);
  const [booting, setBooting] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [error, setError] = useState(false);
  const cancelRef = useRef({ cancelled: false });
  const shellRef = useRef<HTMLDivElement>(null);
  const [glow, setGlow] = useState({ x: 50, y: 45, active: false });

  useEffect(() => {
    if (isAuthed()) {
      navigate("/", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    return () => {
      cancelRef.current.cancelled = true;
    };
  }, []);

  // Desktop cursor glow on the grid — skip touch / coarse pointers
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    if (!fine.matches) return;

    const onMove = (e: PointerEvent) => {
      const r = shell.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      setGlow({
        x: ((e.clientX - r.left) / r.width) * 100,
        y: ((e.clientY - r.top) / r.height) * 100,
        active: true,
      });
    };
    const onLeave = () => setGlow((g) => ({ ...g, active: false }));

    shell.addEventListener("pointermove", onMove);
    shell.addEventListener("pointerleave", onLeave);
    return () => {
      shell.removeEventListener("pointermove", onMove);
      shell.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const isValid = value.trim().toLowerCase() === ACCESS_WORD;

  const enter = async () => {
    if (!isValid || booting) return;
    cancelRef.current = { cancelled: false };
    setError(false);
    setBooting(true);
    setLoadPct(0);

    const progress = animateProgress(0, 88, 650, setLoadPct, cancelRef.current);
    await Promise.all([progress, waitMs(380, cancelRef.current)]);
    if (cancelRef.current.cancelled) return;

    await animateProgress(88, 100, 200, setLoadPct, cancelRef.current);
    if (cancelRef.current.cancelled) return;

    // Slide login left first (visible), then cover + green bar wipe into the dashboard
    setExiting(true);
    await waitMs(320, cancelRef.current);
    if (cancelRef.current.cancelled) return;

    handoff.setPhase("cover");
    await waitMs(90, cancelRef.current);
    if (cancelRef.current.cancelled) return;

    grantAuth(remember);
    navigate("/", { replace: true });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValid) {
      setError(true);
      return;
    }
    void enter();
  };

  const displayPct = Math.round(loadPct);

  return (
    <div
      ref={shellRef}
      className={`min-h-screen w-full flex items-center justify-center px-4 py-10 relative overflow-hidden${exiting ? " login-shell-exit" : ""}`}
      style={{ background: SHELL_GRADIENT }}
    >
      <video
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        src={waterfallVideo}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(165deg, rgba(6,26,16,0.55) 0%, rgba(8,36,22,0.72) 45%, rgba(4,18,11,0.85) 100%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(900px 480px at 15% 10%, rgba(255,255,255,0.1), transparent 55%), radial-gradient(700px 420px at 90% 85%, rgba(34,153,84,0.28), transparent 50%)",
        }}
      />
      <div className="login-grid-base pointer-events-none absolute inset-0" aria-hidden />
      <div className="login-grid-scan pointer-events-none absolute inset-0" aria-hidden />
      <div className="login-grid-scan-x pointer-events-none absolute inset-0" aria-hidden />
      <div
        className={`login-grid-glow pointer-events-none absolute inset-0${glow.active ? " is-active" : ""}`}
        aria-hidden
        style={
          {
            "--login-glow-x": `${glow.x}%`,
            "--login-glow-y": `${glow.y}%`,
          } as CSSProperties
        }
      />

      <div
        className="fixed top-0 inset-x-0 z-50 pointer-events-none"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={displayPct}
        aria-label="Loading workspace"
      >
        <div className="h-[3px] w-full bg-black/25">
          <div
            className="h-full origin-left"
            style={{
              width: `${loadPct}%`,
              background: `linear-gradient(90deg, #86EFAC 0%, ${LOAD_BAR} 55%, #15803D 100%)`,
              boxShadow: booting || loadPct > 0 ? `0 0 12px ${LOAD_BAR}` : "none",
              transition: booting ? "none" : "width 200ms ease-out",
            }}
          />
        </div>
      </div>

      {booting && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-end pb-10 pointer-events-none">
          <div
            className="rounded-full px-4 py-1.5 text-[12px] font-semibold tracking-wide text-white tabular-nums"
            style={{
              background: "#15803D",
              boxShadow: "0 8px 24px rgba(21,128,61,0.35)",
              opacity: exiting ? 0 : 1,
              transition: "opacity 280ms ease-out",
            }}
          >
            Opening workspace · {displayPct}%
          </div>
        </div>
      )}

      <div
        className="relative w-full max-w-[420px] transition-all duration-500 ease-out"
        style={{
          opacity: exiting ? 0.85 : booting ? 0.45 : 1,
          filter: booting && !exiting ? "blur(1.5px)" : "none",
          transform: booting && !exiting ? "scale(0.985)" : "scale(1)",
          pointerEvents: booting ? "none" : "auto",
        }}
      >
        <div className="text-center mb-8">
          <img
            src={masjidLogo}
            alt="Masjid Al Hilal"
            className="w-16 h-16 rounded-full mx-auto ring-2 ring-white/25 shadow-lg object-cover"
          />
          <h1 className="mt-4 text-[28px] font-semibold tracking-tight text-white">
            Masjid Al Hilal
          </h1>
          <p className="mt-1.5 text-[14px] text-white/65">
            iHilal Updates Hub
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl p-6 md:p-7 border shadow-2xl"
          style={{
            background: "rgba(255,255,255,0.96)",
            borderColor: "rgba(255,255,255,0.35)",
            boxShadow: "0 24px 60px rgba(6,36,20,0.35)",
          }}
        >
          <div className="text-[11px] font-semibold uppercase tracking-wide text-primary mb-1">Workspace</div>
          <h2 className="text-[18px] font-semibold text-foreground tracking-tight">
            Enter the Updates workspace
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground leading-relaxed">
            No password yet — just type &quot;updates&quot; below to continue.
          </p>

          <div className="mt-5 space-y-2">
            <label htmlFor="login-access-word" className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Access word
            </label>
            <Input
              id="login-access-word"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setError(false);
              }}
              placeholder='Type "updates"'
              autoComplete="off"
              autoFocus
              disabled={booting}
              className={`h-12 rounded-xl bg-muted/40 text-[14px] font-medium shadow-none focus-visible:ring-primary/30 ${
                error ? "border-destructive focus-visible:ring-destructive/30" : "border-black/10"
              }`}
            />
            {error && <p className="text-[12px] text-destructive">Type &quot;updates&quot; to continue.</p>}
          </div>

          <label className="mt-4 flex items-start gap-2.5 text-[12.5px] leading-snug text-muted-foreground">
            <Checkbox
              checked={remember}
              onCheckedChange={(checked) => setRemember(checked === true)}
              disabled={booting}
              className="mt-0.5"
            />
            <span>
              Save on this PC for faster login next time
              <span className="block text-[11px] text-muted-foreground/70">
                Unchecked, you&apos;ll need to sign in again after closing the browser.
              </span>
            </span>
          </label>

          <Button
            type="submit"
            className="w-full mt-6 h-11 rounded-full text-primary-foreground text-[14px] font-semibold shadow-md disabled:opacity-40 bg-primary hover:bg-primary/90"
            disabled={!value || booting}
          >
            {booting ? `Loading ${displayPct}%` : "Continue"}
            {!booting && <ArrowRight className="w-4 h-4 ml-2" />}
          </Button>
        </form>

        <p className="mt-6 text-center text-[11px] text-white/45">
          Passwords coming soon · Masjid Al Hilal audio desk
        </p>
      </div>
    </div>
  );
}
