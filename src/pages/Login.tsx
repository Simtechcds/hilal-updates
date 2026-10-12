import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { tabFromSearch } from "@/config/page-config";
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
      const tab = tabFromSearch(window.location.search);
      navigate(tab ? `/?tab=${tab}` : "/", { replace: true });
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
    const requestedTab = tabFromSearch(window.location.search);
    navigate(requestedTab ? `/?tab=${requestedTab}` : "/", {
      replace: true,
      state: { fromLogin: true, landingTab: requestedTab ?? "import" },
    });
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
        className="relative w-full max-w-[480px] transition-all duration-500 ease-out"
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

        <form onSubmit={handleSubmit} className="login-panel rounded-[32px] border p-7 font-['Manrope'] backdrop-blur-3xl md:p-9">
          <div className="mb-3 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[hsl(var(--login-jade-soft))]" aria-hidden />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[hsl(var(--login-jade-soft))]">Workspace</span>
          </div>
          <h2 className="font-['Sora'] text-[22px] font-bold text-[hsl(var(--login-jade))]">
            Enter the Updates workspace
          </h2>
          <p className="mt-2 text-[13px] font-medium leading-relaxed text-[hsl(var(--login-jade)/0.62)]">
            Enter the daily 4-digit access key
          </p>

          <div className="mt-7 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[hsl(var(--login-jade)/0.48)]">Access code</p>
              <p className="text-[11px] font-semibold tabular-nums text-[hsl(var(--login-jade)/0.42)]">
                {pin.length}/{PIN_LEN}
              </p>
            </div>

            <div className="grid grid-cols-4 gap-3" aria-label="PIN progress" aria-live="polite">
              {Array.from({ length: PIN_LEN }, (_, i) => {
                const filled = i < pin.length;
                return (
                  <span
                    key={i}
                    className={cn(
                      "h-2.5 rounded-full border transition-all duration-300 ease-out",
                      error && filled
                        ? "border-transparent bg-destructive shadow-md"
                        : filled
                          ? "login-progress-filled border-transparent"
                          : "border-[hsl(var(--login-jade)/0.12)] bg-[hsl(var(--login-jade)/0.06)] shadow-inner",
                    )}
                  />
                );
              })}
            </div>

            <div
              className={cn(
                "login-dial-well rounded-2xl border p-2.5 transition-colors",
                error
                  ? "border-destructive/55 bg-destructive/[0.06]"
                  : "border-[hsl(var(--login-ivory)/0.7)]",
              )}
              role="group"
              aria-label="Access dial"
            >
              <div className="flex items-stretch justify-between gap-2 sm:gap-2.5">
                {dialKeys.map((digit) => (
                  <Button
                    key={digit}
                    type="button"
                    variant="ghost"
                    disabled={booting}
                    onClick={() => pushDigit(digit)}
                    className={cn(
                      "login-dial-key relative h-14 min-w-0 flex-1 rounded-xl border p-0",
                      "font-['Sora'] text-[18px] font-bold text-[hsl(var(--login-jade))]",
                      "transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out",
                      "active:translate-y-[3px]",
                      "disabled:opacity-40",
                      "focus-visible:ring-2 focus-visible:ring-[hsl(var(--login-brass))] focus-visible:ring-offset-2",
                    )}
                  >
                    {digit}
                  </Button>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  disabled={booting || pin.length === 0}
                  onClick={backspace}
                  aria-label="Delete last digit"
                  className={cn(
                    "h-14 w-12 shrink-0 rounded-xl border border-[hsl(var(--login-jade)/0.12)] p-0",
                    "bg-[hsl(var(--login-ivory)/0.55)] text-[hsl(var(--login-brass))] shadow-inner",
                    "transition-[color,background-color,border-color,transform] duration-150 ease-out",
                    "hover:border-[hsl(var(--login-brass)/0.7)] hover:bg-[hsl(var(--login-brass)/0.12)] hover:text-[hsl(var(--login-jade))]",
                    "active:translate-y-0.5",
                    "disabled:opacity-30",
                    "focus-visible:ring-2 focus-visible:ring-[hsl(var(--login-brass))] focus-visible:ring-offset-2",
                  )}
                >
                  <Delete className="size-4" strokeWidth={2.15} />
                </Button>
              </div>
            </div>
            {error && (
              <p className="text-center text-[12px] font-medium text-destructive">Incorrect code — try again.</p>
            )}
          </div>

          <label className="mt-6 flex items-start gap-3 text-[12.5px] leading-snug text-[hsl(var(--login-jade))]">
            <Checkbox
              checked={remember}
              onCheckedChange={(checked) => setRemember(checked === true)}
              disabled={booting}
              className="mt-0.5 border-[hsl(var(--login-jade-soft))] data-[state=checked]:border-[hsl(var(--login-jade-soft))] data-[state=checked]:bg-[hsl(var(--login-jade-soft))]"
            />
            <span>
              Save on this PC until midnight
              <span className="mt-1 block text-[11px] text-[hsl(var(--login-jade)/0.5)]">
                A new day asks for the code again. Unchecked, the code is required every time you enter.
              </span>
            </span>
          </label>

          <Button
            type="submit"
            className="mt-8 h-14 w-full rounded-2xl bg-[hsl(var(--login-jade-soft))] font-['Sora'] text-[15px] font-bold text-primary-foreground shadow-[0_12px_24px_hsl(var(--login-jade-soft)/0.3)] transition-[background-color,box-shadow,transform] hover:bg-[hsl(var(--login-jade))] hover:shadow-[0_15px_28px_hsl(var(--login-jade)/0.34)] active:scale-[0.985] disabled:opacity-40"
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
