import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  connectMegaSession,
  forgetMegaSession,
  readMegaSessionStatus,
  type MegaSessionStatus,
} from "@/lib/mega-health";
import { cn } from "@/lib/utils";
import { neutralSlateButtonClass } from "./constants";

export const MegaSessionConnect = () => {
  const [status, setStatus] = useState<MegaSessionStatus | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [secondFactorCode, setSecondFactorCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void readMegaSessionStatus()
      .then((next) => {
        if (!cancelled) setStatus(next);
      })
      .catch(() => {
        if (!cancelled) setStatus({ connected: false, name: "", savedAt: null });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const connect = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const next = await connectMegaSession({ email, password, secondFactorCode });
      setStatus(next);
      setPassword("");
      setSecondFactorCode("");
      setMessage(next.name ? `Session saved for ${next.name}.` : "Session saved.");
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
    <div className="mt-3 rounded-xl border border-border/40 bg-white/80 p-3 text-left">
      <p className="text-xs font-medium text-foreground">MEGA session</p>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
        Connect once on this page. The password is used for that sign-in and then dropped.
        Later scans reuse the saved session, including while this site is open.
        The mega.nz website keeps its own login, so this page needs this connection.
      </p>
      {status?.connected && (
        <p className="mt-2 text-xs text-green-800">
          Session saved{status.name ? ` for ${status.name}` : ""}.
        </p>
      )}
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Input
          type="email"
          autoComplete="off"
          placeholder="MEGA email"
          value={email}
          disabled={busy}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Input
          type="password"
          autoComplete="new-password"
          placeholder="MEGA password"
          value={password}
          disabled={busy}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Input
          className="sm:col-span-2"
          autoComplete="one-time-code"
          placeholder="2FA code, if MEGA asks for one"
          value={secondFactorCode}
          disabled={busy}
          onChange={(event) => setSecondFactorCode(event.target.value)}
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          className="h-7 rounded-lg text-xs"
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
            className={cn("h-7 rounded-lg text-xs", neutralSlateButtonClass)}
            disabled={busy}
            onClick={() => void forget()}
          >
            Forget session
          </Button>
        )}
      </div>
      {message && <p className="mt-2 text-[11px] text-muted-foreground">{message}</p>}
    </div>
  );
};
