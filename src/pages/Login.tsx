import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import masjidLogo from "@/assets/hilal_app_logo_lg.webp";
import waterfallVideo from "@/assets/waterfall-intro.webm";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowRight, Delete } from "lucide-react";
import { grantAuth, isAuthed } from "@/lib/auth";
import { useLoginHandoff } from "@/lib/login-handoff";
import { cn } from "@/lib/utils";

const ACCESS_PIN = "1704";
/** Always exactly four dashes. */
const PIN_LEN = 4 as const;
/** Soft light accent for the login progress bar */
const SHELL_GRADIENT = "linear-gradient(180deg, #0d2818 0%, #12331d 50%, #163d22 100%)";

/** Secondary pass: today's date as DDMM (e.g. 28 Sep → "2809"). */
function datePass(now = new Date()): string {
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  return `${dd}${mm}`;
}

function isAcceptedPin(code: string, now = new Date()): boolean {
  return code === ACCESS_PIN || code === datePass(now);
}

function isSamePinDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Daily dial: PIN digits ∪ today's DDMM digits, always include 0,
 * pad with seeded decoys to 7 keys. Layout: six (sorted) + 0 + delete.
 */
function dailyDialKeys(now = new Date()): string[] {
  const required = new Set<string>([...ACCESS_PIN, ...datePass(now), "0"]);
  const leftovers = ["1", "2", "3", "4", "5", "6", "7", "8", "9"].filter((d) => !required.has(d));

  let seed = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed;
  };
  for (let i = leftovers.length - 1; i > 0; i -= 1) {
    const j = rand() % (i + 1);
    const a = leftovers[i]!;
    leftovers[i] = leftovers[j]!;
    leftovers[j] = a;
  }

  const keys = new Set(required);
  for (const d of leftovers) {
    if (keys.size >= 7) break;
    keys.add(d);
  }

  const nonzero = [...keys].filter((d) => d !== "0").sort((a, b) => Number(a) - Number(b));
  return [...nonzero, "0"];
}

const PIN_SLOT_TONES = [
  {
    empty: "border-amber-400/40 bg-amber-400/15",
    filled: "border-transparent bg-gradient-to-r from-amber-300 to-amber-500 shadow-[0_4px_16px_rgba(245,158,11,0.45)]",
  },
  {
    empty: "border-green-600/30 bg-green-600/10",
    filled: "border-transparent bg-gradient-to-r from-green-500 to-green-700 shadow-[0_4px_16px_rgba(21,128,61,0.4)]",
  },
  {
    empty: "border-slate-400/40 bg-slate-400/15",
    filled: "border-transparent bg-gradient-to-r from-slate-400 to-slate-600 shadow-[0_4px_16px_rgba(71,85,105,0.4)]",
  },
  {
    empty: "border-green-950/25 bg-green-950/10",
    filled: "border-transparent bg-gradient-to-r from-green-800 to-green-950 shadow-[0_4px_16px_rgba(6,36,20,0.45)]",
  },
] as const;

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
  const [pin, setPin] = useState("");
  const [remember, setRemember] = useState(true);
  const [booting, setBooting] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [error, setError] = useState(false);
  const [pinDay, setPinDay] = useState(() => new Date());
  const cancelRef = useRef({ cancelled: false });
  const shellRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef(pin);
  const pinDayRef = useRef(pinDay);
  pinRef.current = pin;
  pinDayRef.current = pinDay;
  const dialKeys = useMemo(() => dailyDialKeys(pinDay), [pinDay]);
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

  useEffect(() => {
    const id = window.setInterval(() => {
      const next = new Date();
      setPinDay((current) => (isSamePinDay(current, next) ? current : next));
    }, 60_000);
    return () => window.clearInterval(id);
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

  const isValid = isAcceptedPin(pin, pinDay);

  const enter = async (code?: string) => {
    if (booting) return;
    const attempt = code ?? pinRef.current;
    if (!isAcceptedPin(attempt, pinDayRef.current)) {
      setError(true);
      setPin("");
      pinRef.current = "";
      return;
    }
    cancelRef.current = { cancelled: false };
    setError(false);
    setBooting(true);
    setLoadPct(0);

    // Login only warms the saved JSON. Live CSV and source checks stay on Scan.
    void import("@/components/dashboard/ImportTab").catch(() => undefined);
    void import("@/pages/Index").catch(() => undefined);
    void (async () => {
      try {
        const { hydrateRssCatalogueFromDisk } = await import("@/lib/rss-catalogue");
        const { hydrateSourceScanCacheFromDisk } = await import("@/lib/source-scan-cache");
        await Promise.all([hydrateRssCatalogueFromDisk(), hydrateSourceScanCacheFromDisk()]);
      } catch {
        // non-blocking
      }
    })();

    const initialProgress = animateProgress(0, 88, 420, setLoadPct, cancelRef.current);
    await Promise.all([initialProgress, waitMs(260, cancelRef.current)]);
    if (cancelRef.current.cancelled) return;

    await animateProgress(88, 100, 140, setLoadPct, cancelRef.current);
    if (cancelRef.current.cancelled) return;

    setExiting(true);
    await waitMs(260, cancelRef.current);
    if (cancelRef.current.cancelled) return;

    handoff.setPhase("cover");
    await waitMs(40, cancelRef.current);
    if (cancelRef.current.cancelled) return;

    grantAuth(remember);
    navigate("/", { replace: true, state: { fromLogin: true, landingTab: "import" } });
  };

  const pushDigit = (digit: string) => {
    if (booting) return;
    setError(false);
    setPin((prev) => {
      if (prev.length >= PIN_LEN) return prev;
      const next = prev + digit;
      pinRef.current = next;
      if (next.length === PIN_LEN) {
        window.setTimeout(() => {
          if (isAcceptedPin(next, pinDayRef.current)) void enter(next);
          else {
            setError(true);
            setPin("");
            pinRef.current = "";
          }
        }, 80);
      }
      return next;
    });
  };

  const backspace = () => {
    if (booting) return;
    setError(false);
    setPin((prev) => {
      const next = prev.slice(0, -1);
      pinRef.current = next;
      return next;
    });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (booting) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea")) return;
      if (event.key >= "0" && event.key <= "9") {
        event.preventDefault();
        pushDigit(event.key);
      } else if (event.key === "Backspace") {
        event.preventDefault();
        backspace();
      } else if (event.key === "Enter" && pinRef.current.length === PIN_LEN) {
        event.preventDefault();
        void enter();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [booting, remember]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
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
        preload="metadata"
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
            Enter the daily 4-digit access key
          </p>

          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Access code</p>
              <p className="text-[11px] tabular-nums text-slate-400">
                {pin.length}/{PIN_LEN}
              </p>
            </div>

            <div className="flex items-center justify-center gap-2.5" aria-label="PIN progress" aria-live="polite">
              {PIN_SLOT_TONES.map((tone, i) => {
                const filled = i < pin.length;
                return (
                  <span
                    key={i}
                    className={cn(
                      "h-3 w-10 rounded-full border transition-all duration-300 ease-out",
                      error && filled
                        ? "border-transparent bg-red-600 shadow-[0_4px_14px_rgba(220,38,38,0.4)]"
                        : filled
                          ? tone.filled
                          : tone.empty,
                      filled && !error && "scale-105",
                    )}
                  />
                );
              })}
            </div>

            <div
              className={cn(
                "rounded-2xl border px-2.5 py-2.5 transition-colors",
                error
                  ? "border-red-500/55 bg-red-500/[0.06]"
                  : "border-slate-400/45 bg-gradient-to-b from-[#F1EEE6] via-[#F7F4EC] to-[#EBE7DE]",
                "shadow-[0_14px_40px_rgba(15,23,42,0.1),inset_0_1px_0_rgba(255,255,255,0.92),inset_0_-1px_0_rgba(15,23,42,0.05)]",
              )}
              role="group"
              aria-label="Access dial"
            >
              <div className="flex items-stretch justify-between gap-2 sm:gap-2.5">
                {dialKeys.map((digit) => (
                  <button
                    key={digit}
                    type="button"
                    disabled={booting}
                    onClick={() => pushDigit(digit)}
                    className={cn(
                      "relative flex h-12 min-w-0 flex-1 items-center justify-center rounded-lg",
                      "border border-slate-300/75 bg-gradient-to-b from-white to-[#F6F3EB]",
                      "shadow-[0_1px_0_rgba(255,255,255,0.98)_inset,0_1px_2px_rgba(15,23,42,0.05)]",
                      "text-[18px] font-medium tracking-[0.08em] text-slate-800",
                      "transition-all duration-150 ease-out",
                      "hover:border-green-800/50 hover:from-green-900 hover:to-green-800 hover:text-amber-300",
                      "hover:shadow-[0_8px_18px_rgba(6,36,20,0.22)]",
                      "active:translate-y-px active:scale-[0.98]",
                      "disabled:opacity-40",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50",
                    )}
                  >
                    {digit}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={booting || pin.length === 0}
                  onClick={backspace}
                  aria-label="Delete last digit"
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-lg",
                    "border border-slate-300/75 bg-gradient-to-b from-white to-[#F6F3EB]",
                    "text-amber-700 shadow-[0_1px_0_rgba(255,255,255,0.98)_inset,0_1px_2px_rgba(15,23,42,0.05)]",
                    "transition-all duration-150 ease-out",
                    "hover:border-amber-500/70 hover:text-amber-800",
                    "active:translate-y-px active:scale-[0.98]",
                    "disabled:opacity-30",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50",
                  )}
                >
                  <Delete className="size-4" strokeWidth={2.15} />
                </button>
              </div>
            </div>
            {error && (
              <p className="text-center text-[12px] font-medium text-red-600">Incorrect code — try again.</p>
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
            disabled={!isValid || booting}
          >
            {booting ? `Loading ${displayPct}%` : "Continue"}
            {!booting && <ArrowRight className="ml-2 h-4 w-4" />}
          </Button>
        </form>

        <p className="mt-6 text-center text-[11px] text-white/45">
          Dial pad access · Masjid Al Hilal audio desk
        </p>
      </div>
    </div>
  );
}
