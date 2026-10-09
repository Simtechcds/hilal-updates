import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  connectMegaSession,
  forgetMegaSession,
  MEGA_SESSION_CONNECTED_EVENT,
  readMegaSessionStatus,
  refreshMegaNames,
  type MegaSessionStatus,
} from "@/lib/mega-health";
import { cn } from "@/lib/utils";
import { neutralSlateButtonClass } from "./constants";

const formatSavedAt = (savedAt: string | null) => {
  if (!savedAt) return "";
  const date = new Date(savedAt);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("en-ZA", { dateStyle: "medium", timeStyle: "short" });
};

const StatusLine = ({ status, checking }: { status: MegaSessionStatus | null; checking: boolean }) => {
  if (checking && !status) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Checking the saved MEGA session…
      </div>
    );
  }

  if (status?.connected) {
    const savedAt = formatSavedAt(status.savedAt);
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">Connected</span>
        <span className="text-foreground">
          {status.name ? `Signed in as ${status.name}` : "Session saved"}
          {savedAt ? ` · since ${savedAt}` : ""}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-1 text-sm">
      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Not connected</span>
      <p className="text-muted-foreground">
        Some MEGA files show as "Undecrypted MEGA audio" until you sign in below.
      </p>
    </div>
  );
};

export const MegaSessionConnect = () => {
  const [status, setStatus] = useState<MegaSessionStatus | null>(null);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [secondFactorCode, setSecondFactorCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const checkStatus = useCallback(async () => {
    setChecking(true);
    try {
      setStatus(await readMegaSessionStatus());
    } catch {
      setStatus({ connected: false, name: "", savedAt: null });
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void checkStatus();
  }, [checkStatus]);

  const connect = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const next = await connectMegaSession({ email, password, secondFactorCode });
      setStatus(next);
      setPassword("");
      setShowPassword(false);
      setSecondFactorCode("");
      setMessage("Session saved. Reading MEGA filenames…");
      await refreshMegaNames();
      window.dispatchEvent(new Event(MEGA_SESSION_CONNECTED_EVENT));
      setMessage("Filenames are updating. New sources will show the real titles after the scan.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "MEGA connect failed.");
    } finally {
      setBusy(false);
    }
  };

  const forget = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await forgetMegaSession();
      setStatus({ connected: false, name: "", savedAt: null });
      setMessage("Saved MEGA session removed from this server.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not forget the MEGA session.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="glass-card space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-primary" />
          <h2 className="text-lg font-semibold text-foreground">MEGA login</h2>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn("h-8 gap-1.5 rounded-lg text-xs", neutralSlateButtonClass)}
          disabled={checking || busy}
          onClick={() => void checkStatus()}
        >
          <RefreshCw className={cn("h-3.5 w-3.5", checking && "animate-spin")} />
          Check status
        </Button>
      </div>

      <div className="rounded-xl border border-border/40 bg-white/80 p-4">
        <StatusLine status={status} checking={checking} />
      </div>

      <div className="rounded-xl border border-border/40 bg-white/80 p-4">
        <p className="text-sm font-medium text-foreground">
          {status?.connected ? "Sign in again" : "Sign in to MEGA"}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          The password is used for this one sign-in and is not stored. Scans and the 11:00 and 23:00
          runs reuse the saved session. Sign in again here whenever the status above says Not connected,
          for example after a site update.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Input
            type="email"
            autoComplete="off"
            placeholder="MEGA email"
            value={email}
            disabled={busy}
            onChange={(event) => setEmail(event.target.value)}
          />
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="MEGA password"
              value={password}
              disabled={busy}
              className="pr-10"
              onChange={(event) => setPassword(event.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              disabled={busy}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 transition-colors hover:text-slate-700 disabled:opacity-50"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <Input
            className="sm:col-span-2"
            autoComplete="one-time-code"
            placeholder="2FA code, if MEGA asks for one"
            value={secondFactorCode}
            disabled={busy}
            onChange={(event) => setSecondFactorCode(event.target.value)}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            className="h-8 rounded-lg text-xs"
            disabled={busy || !email.trim() || !password}
            onClick={() => void connect()}
          >
            {busy ? <Loader2 className="mr-1.5 h-3 w-3 animate-spin" /> : null}
            {status?.connected ? "Replace session" : "Connect MEGA"}
          </Button>
          {status?.connected && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn("h-8 rounded-lg text-xs", neutralSlateButtonClass)}
              disabled={busy}
              onClick={() => void forget()}
            >
              Forget session
            </Button>
          )}
        </div>
        {message && <p className="mt-2 text-xs text-muted-foreground">{message}</p>}
      </div>
    </div>
  );
};
