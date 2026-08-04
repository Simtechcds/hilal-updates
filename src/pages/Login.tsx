import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import masjidLogo from "@/assets/hilal_app_logo_lg.webp";
import waterfallVideo from "@/assets/waterfall-intro.webm";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ArrowRight } from "lucide-react";
import { grantAuth, isAuthed } from "@/lib/auth";
import { useLoginHandoff } from "@/lib/login-handoff";

const ACCESS_WORD = "updates";
/** Soft light accent for the login progress bar */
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

    // Kick off parallel component bundle pre-load & audio source pre-scan
    const importTabPromise = import("@/components/dashboard/ImportTab");
    const scanPromise = (async () => {
      try {
        const { scanConfiguredAudioSources } = await import("@/lib/audio-sources/index");
        const { scanExistingAudioSources } = await import("@/components/dashboard/source-monitor/scan-actions");
        const { EXISTING_AUDIO_CSV_DEFAULT_URL, DEFAULT_RSS_FEEDS } = await import("@/components/dashboard/source-monitor/constants");
        const {
          buildSourceScanSnapshot,
          syncPersistedNewSourceItems,
        } = await import("@/lib/source-scan-snapshot");
        const {
          persistSourceScanCache,
          persistExistingAudioScanCache,
          readCachedExistingAudioFeeds,
          readCachedExistingAudioResults,
        } = await import("@/lib/source-scan-cache");

        // Fetch CSV data & remote sources in parallel
        const [existingAudioResults, results] = await Promise.all([
          scanExistingAudioSources({
            existingAudioCsvEnabled: true,
            existingAudioCsvUrl: EXISTING_AUDIO_CSV_DEFAULT_URL,
            existingAudioFeeds: DEFAULT_RSS_FEEDS,
            lookbackCount: 15,
          }).catch(() => []),
          scanConfiguredAudioSources({ limit: 10 }),
        ]);

        if (existingAudioResults.length > 0) {
          persistExistingAudioScanCache({
            results: existingAudioResults,
            feeds: DEFAULT_RSS_FEEDS,
          });
        }

        const lastLabel = "Just now";

        persistSourceScanCache({
          results,
          lastScanLabel: lastLabel,
          scanNotice: null,
        });

        const activeExistingAudioResults = existingAudioResults.length > 0 ? existingAudioResults : readCachedExistingAudioResults();

        const snapshot = buildSourceScanSnapshot({
          scanResults: results,
          existingAudioResults: activeExistingAudioResults,
          existingAudioFeeds: readCachedExistingAudioFeeds(),
          lastScanLabel: lastLabel,
          isScanning: false,
        });
        syncPersistedNewSourceItems(results);
        return snapshot;
      } catch (err) {
        console.warn("Login pre-scan notice:", err);
        return null;
      }
    })();

    // Animate progress bar 0% -> 75% while bundle & scanner execute
    const initialProgress = animateProgress(0, 75, 450, setLoadPct, cancelRef.current);
    await Promise.all([initialProgress, importTabPromise]);
    if (cancelRef.current.cancelled) return;

    // Wait for pre-scan to finish (with a safety timeout so login never hangs on bad network)
    await Promise.race([
      scanPromise,
      waitMs(2200, cancelRef.current),
    ]);
    if (cancelRef.current.cancelled) return;

    // Finish progress bar 75% -> 100%
    await animateProgress(75, 100, 160, setLoadPct, cancelRef.current);
    if (cancelRef.current.cancelled) return;

    // Fade login away, light-green cover, then reveal pre-scanned Import page
    setExiting(true);
    await waitMs(260, cancelRef.current);
    if (cancelRef.current.cancelled) return;

    handoff.setPhase("cover");
    await waitMs(40, cancelRef.current);
    if (cancelRef.current.cancelled) return;

    grantAuth(remember);
    navigate("/", { replace: true, state: { fromLogin: true, landingTab: "import" } });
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
            "linear-gradient(165deg, rgba(6,26,16,0.48) 0%, rgba(8,36,22,0.68) 45%, rgba(4,18,11,0.88) 100%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(980px 520px at 12% 8%, rgba(255,255,255,0.18), transparent 58%), radial-gradient(780px 460px at 92% 88%, rgba(34,197,94,0.42), transparent 52%), radial-gradient(520px 340px at 50% 40%, rgba(250,204,21,0.08), transparent 60%)",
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
        <div className="h-[3px] w-full bg-black/20">
          <div
            className="h-full origin-left"
            style={{
              width: `${loadPct}%`,
              background: "linear-gradient(90deg, #FDE68A 0%, #FACC15 45%, #EAB308 100%)",
              boxShadow: booting || loadPct > 0 ? "0 0 14px rgba(234,179,8,0.55)" : "none",
              transition: booting ? "none" : "width 200ms ease-out",
            }}
          />
        </div>
      </div>

      {booting && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-end pb-10 pointer-events-none">
          <div
            className="rounded-full px-4 py-1.5 text-[12px] font-semibold tracking-wide tabular-nums"
            style={{
              background: "linear-gradient(180deg, #FACC15 0%, #EAB308 100%)",
              color: "#422006",
              border: "1px solid rgba(161,98,7,0.35)",
              boxShadow: "0 8px 24px rgba(234,179,8,0.35)",
              opacity: exiting ? 0 : 1,
              transition: "opacity 220ms ease-out",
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
        <div className="mb-8 text-center">
          <div className="mx-auto h-[5.25rem] w-[5.25rem]">
            <img
              src={masjidLogo}
              alt="Masjid Al Hilal"
              className="h-full w-full object-contain drop-shadow-[0_16px_36px_rgba(6,36,20,0.55)]"
            />
          </div>
          <h1 className="mt-5 text-[28px] font-semibold tracking-tight text-white drop-shadow-[0_2px_18px_rgba(0,0,0,0.35)]">
            Masjid Al Hilal
          </h1>
          <p className="mt-1.5 text-[14px] text-white/75">
            iHilal Updates Hub
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl p-6 md:p-7 border backdrop-blur-3xl"
          style={{
            background:
              "linear-gradient(165deg, rgba(255,255,255,0.92) 0%, rgba(248,252,249,0.82) 55%, rgba(255,255,255,0.76) 100%)",
            borderColor: "rgba(0,0,0,0.85)",
            boxShadow:
              "0 32px 80px rgba(6,36,20,0.5), 0 0 0 1px rgba(255,255,255,0.45), 0 0 48px rgba(34,197,94,0.18), inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(21,128,61,0.08)",
          }}
        >
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-green-700">
            Workspace
          </div>
          <h2 className="text-[18px] font-semibold tracking-tight text-slate-900">
            Enter the Updates workspace
          </h2>
          <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
            No password yet — just type &quot;updates&quot; below to continue.
          </p>

          <div className="mt-5 space-y-2">
            <label
              htmlFor="login-access-word"
              className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500"
            >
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
              className={`h-12 rounded-xl border bg-white/95 text-[14px] font-medium text-slate-900 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] placeholder:text-slate-400 focus-visible:ring-green-700/25 ${
                error
                  ? "border-destructive focus-visible:ring-destructive/30"
                  : "border-slate-200/80 focus-visible:border-green-700/40"
              }`}
            />
            {error && (
              <p className="text-[12px] font-medium text-red-600">
                Type &quot;updates&quot; to continue.
              </p>
            )}
          </div>

          <label className="mt-4 flex items-start gap-2.5 text-[12.5px] leading-snug text-slate-700">
            <Checkbox
              checked={remember}
              onCheckedChange={(checked) => setRemember(checked === true)}
              disabled={booting}
              className="mt-0.5 border-slate-300 data-[state=checked]:border-green-700 data-[state=checked]:bg-green-700"
            />
            <span>
              Save on this PC for faster login next time
              <span className="mt-0.5 block text-[11px] text-slate-500">
                Unchecked, you&apos;ll need to sign in again after closing the browser.
              </span>
            </span>
          </label>

          <Button
            type="submit"
            className="mt-6 h-11 w-full rounded-full bg-green-700 text-[14px] font-semibold text-white shadow-[0_10px_28px_rgba(21,128,61,0.35)] hover:bg-green-800 disabled:opacity-40"
            disabled={!value || booting}
          >
            {booting ? `Loading ${displayPct}%` : "Continue"}
            {!booting && <ArrowRight className="ml-2 h-4 w-4" />}
          </Button>
        </form>

        <p className="mt-6 text-center text-[11px] text-white/45">
          Passwords coming soon · Masjid Al Hilal audio desk
        </p>
      </div>
    </div>
  );
}
