import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Clock, FileText, Loader2, MailCheck, Power, RefreshCw, RotateCcw, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { GLASS_BORDER, SCAN_INTERVALS } from "@/lib/constants";
import { BUTTON_STYLES } from "@/lib/button-styles";
import type { AutomationSettings } from "@/lib/automation-settings";
import { formatSastDateTime, formatScanLabel, isAutomationActive } from "@/lib/automation-ui";
import type { useModalSchedule } from "@/hooks/use-modal-schedule";

type AutomationControlsProps = {
  modal: ReturnType<typeof useModalSchedule>;
  onScanNow?: () => void;
  onOpenLogs?: () => void;
  isScanning?: boolean;
};

const RUN_OPTION_HINTS: Record<string, string> = {
  "720": "Modal wakes at 11:00 and 23:00 SAST.",
  "1440": "Modal wakes at 23:00 SAST only.",
  disabled: "Modal stays idle. Scan by hand here.",
};

const RESEND_AFTER_MS = 60 * 1000;

const sameSettings = (a: AutomationSettings, b: AutomationSettings) =>
  a.scanInterval === b.scanInterval && a.autoProcess === b.autoProcess && a.autoApprove === b.autoApprove;

const describeSettings = (settings: AutomationSettings) =>
  `${formatScanLabel(settings.scanInterval)} · Auto-Scan ${settings.autoProcess ? "on" : "off"} · Auto-Process ${settings.autoApprove ? "on" : "off"}`;

export const AutomationControls = ({ modal, onScanNow, onOpenLogs, isScanning = false }: AutomationControlsProps) => {
  const { state, loaded, refresh, requestChange, cancelChange } = modal;
  const live = state?.schedule ?? null;
  const pending = state?.pending ?? null;

  const [draft, setDraft] = useState<AutomationSettings | null>(null);
  const [busy, setBusy] = useState<"send" | "cancel" | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const liveKey = live ? `${live.scanInterval}|${live.autoProcess}|${live.autoApprove}` : "";
  const liveSettings = useMemo<AutomationSettings | null>(() => {
    if (!liveKey) return null;
    const [scanInterval, autoProcess, autoApprove] = liveKey.split("|");
    return { scanInterval, autoProcess: autoProcess === "true", autoApprove: autoApprove === "true" };
  }, [liveKey]);

  // Start each edit from the live schedule, and drop the edit once Modal's schedule moves.
  useEffect(() => {
    setDraft(null);
  }, [liveKey]);

  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => setNow(Date.now()), 15 * 1000);
    return () => window.clearInterval(timer);
  }, [pending]);

  const editing = draft ?? liveSettings;
  const hasChanges = Boolean(editing && liveSettings && !sameSettings(editing, liveSettings));
  const isAutoMode = liveSettings ? isAutomationActive(liveSettings) && !live?.paused : false;
  const nextRunLabel = formatSastDateTime(state?.nextRunAt);
  const lastRunLabel = formatSastDateTime(live?.lastRunAt);
  const expiresLabel = formatSastDateTime(pending?.expiresAt);
  const canResend = !pending || now - Date.parse(pending.requestedAt) >= RESEND_AFTER_MS;

  const update = (patch: Partial<AutomationSettings>) => {
    if (!editing) return;
    setNotice(null);
    setDraft({ ...editing, ...patch });
  };

  const setAutoScan = (on: boolean) => update(on ? { autoProcess: true } : { autoProcess: false, autoApprove: false });
  const setAutoProcess = (on: boolean) => update(on ? { autoProcess: true, autoApprove: true } : { autoApprove: false });

  const send = async () => {
    if (!editing) return;
    setBusy("send");
    setNotice(null);
    try {
      const next = await requestChange(editing);
      setDraft(null);
      const to = next.pending?.sentTo?.join(", ");
      setNotice({
        tone: "ok",
        text: `Approval email sent${to ? ` to ${to}` : ""}. Modal changes only after someone clicks Approve in that email.`,
      });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not send the approval email." });
    } finally {
      setBusy(null);
    }
  };

  const withdraw = async () => {
    setBusy("cancel");
    setNotice(null);
    try {
      await cancelChange();
      setNotice({ tone: "ok", text: "Request withdrawn. The link in the email no longer works." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not withdraw the request." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="glass-card">
      <div className="flex items-center gap-2 mb-4 sm:mb-5">
        <div className="p-2 rounded-xl bg-primary/10">
          <Power className="h-4 w-4 text-primary" />
        </div>
        <h2 className="text-base sm:text-lg font-semibold text-foreground">Automation Controls</h2>
        <div
          className={cn(
            "ml-auto px-3 py-1.5 rounded-full border",
            isAutoMode ? "border-primary/25 bg-primary/10" : "border-slate-300/60 bg-slate-100",
          )}
        >
          <span className={cn("text-xs font-semibold", isAutoMode ? "text-primary" : "text-slate-600")}>
            {isAutoMode ? "Auto mode" : "Manual mode"}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:gap-4">
        <div className={cn("rounded-2xl bg-primary/5 p-3 sm:p-4", GLASS_BORDER)}>
          <div className="flex items-center gap-2 mb-1">
            <CalendarClock className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold text-foreground">What the Modal worker does now</p>
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto h-7 px-2 text-xs"
              onClick={() => void refresh()}
              title="Check the live schedule again"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
          {!loaded ? (
            <p className="text-xs text-muted-foreground">Loading the live schedule…</p>
          ) : !liveSettings ? (
            <p className="text-xs text-red-700">Could not reach the schedule service on Railway. The settings below cannot change until it answers.</p>
          ) : (
            <>
              <p className="text-sm text-foreground">{state?.message}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {describeSettings(liveSettings)}
                {live?.paused ? " · Paused" : ""}
              </p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                {isAutoMode && nextRunLabel && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 font-semibold text-primary">
                    <Clock className="h-3.5 w-3.5" />
                    Next run: {nextRunLabel}
                  </span>
                )}
                {lastRunLabel && (
                  <span className="inline-flex items-center rounded-full border border-slate-300/60 bg-white/70 px-3 py-1 text-slate-700">
                    Last run: {lastRunLabel}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {pending && (
          <div className="rounded-2xl border border-amber-300/70 bg-amber-50 p-3 sm:p-4">
            <div className="flex items-start gap-2">
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-amber-900">Waiting for email approval</p>
                <p className="text-xs text-amber-900/80">
                  Requested: {describeSettings(pending.change)}
                </p>
                <p className="text-xs text-amber-900/80">
                  Sent to {pending.sentTo.join(", ") || "the report recipients"}
                  {expiresLabel ? ` · link works until ${expiresLabel}` : ""}. This page updates by itself once it is approved.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-8 shrink-0 rounded-lg border-amber-400/60 bg-white/70 text-xs text-amber-900 hover:bg-amber-100"
                onClick={() => void withdraw()}
                disabled={busy !== null}
              >
                {busy === "cancel" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                Withdraw
              </Button>
            </div>
          </div>
        )}

        <div>
          <p className="mb-2 text-sm font-medium text-foreground">When should Modal run?</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {SCAN_INTERVALS.map(({ value, label }) => {
              const selected = editing?.scanInterval === value;
              const isLive = liveSettings?.scanInterval === value;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={!editing}
                  onClick={() => update({ scanInterval: value })}
                  className={cn(
                    "rounded-2xl border p-3 text-left transition-colors disabled:opacity-60",
                    selected
                      ? value === "disabled"
                        ? "border-slate-500/60 bg-slate-100 ring-2 ring-slate-400/40"
                        : "border-green-600/60 bg-green-50 ring-2 ring-green-500/30"
                      : "border-border/60 bg-white/70 hover:bg-accent/40",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span className={cn("text-sm font-semibold", selected ? "text-foreground" : "text-foreground/80")}>{label}</span>
                    {isLive && (
                      <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                        Live
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">{RUN_OPTION_HINTS[value]}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className={cn("flex items-center justify-between p-3 sm:p-4 rounded-2xl bg-primary/5", GLASS_BORDER)}>
            <div className="flex-1 min-w-0 mr-3">
              <p className="text-sm font-medium text-foreground">Auto-Scan</p>
              <p className="text-xs text-muted-foreground">Each run finds new audio and emails what it found.</p>
            </div>
            <Switch checked={Boolean(editing?.autoProcess)} disabled={!editing} onCheckedChange={setAutoScan} />
          </div>

          <div className={cn("flex items-center justify-between p-3 sm:p-4 rounded-2xl bg-secondary/50", GLASS_BORDER)}>
            <div className="flex-1 min-w-0 mr-3">
              <p className="text-sm font-medium text-foreground">Auto-Process</p>
              <p className="text-xs text-muted-foreground">Each run also publishes new audio to Captivate. Needs Auto-Scan.</p>
            </div>
            <Switch checked={Boolean(editing?.autoApprove)} disabled={!editing} onCheckedChange={setAutoProcess} />
          </div>
        </div>

        {hasChanges && editing && (
          <div className="flex flex-col gap-2 rounded-2xl border border-primary/25 bg-primary/5 p-3 sm:flex-row sm:items-center sm:p-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground">Change needs email approval</p>
              <p className="text-xs text-muted-foreground">
                New: {describeSettings(editing)}. Nothing changes on Modal until the emailed link is approved.
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="h-9 rounded-xl gap-1.5 text-xs"
                onClick={() => {
                  setDraft(null);
                  setNotice(null);
                }}
                disabled={busy !== null}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
              <Button
                className={cn("h-9 rounded-xl gap-1.5 text-xs", BUTTON_STYLES.polishedPrimary)}
                onClick={() => void send()}
                disabled={busy !== null || !canResend}
                title={canResend ? undefined : "An approval email was sent less than a minute ago."}
              >
                {busy === "send" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                {pending ? "Send new approval email" : "Send approval email"}
              </Button>
            </div>
          </div>
        )}

        {notice && (
          <p className={cn("text-xs", notice.tone === "ok" ? "text-green-700" : "text-red-700")}>{notice.text}</p>
        )}

        <div className={cn("flex flex-col gap-2 p-3 sm:p-4 rounded-2xl bg-secondary/30", GLASS_BORDER)}>
          <div className="flex gap-2">
            <Button
              className={cn("rounded-xl gap-2 h-10 flex-1 text-sm font-medium", BUTTON_STYLES.polishedPrimary)}
              onClick={onScanNow}
              disabled={isScanning}
            >
              <RefreshCw className={cn("h-4 w-4", isScanning && "animate-spin")} />
              {isScanning ? "Scanning..." : "Scan now in this browser"}
            </Button>
            <Button
              variant="outline"
              className="rounded-xl gap-2 h-10 text-xs sm:text-sm border-blue-600/30 bg-blue-600/10 text-blue-700 hover:bg-blue-600/20 hover:text-blue-800"
              onClick={onOpenLogs}
            >
              <FileText className="h-3.5 w-3.5" />
              Logs
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Scan now checks the sources while this page is open. It does not change Modal's schedule.
          </p>
        </div>
      </div>
    </div>
  );
};
