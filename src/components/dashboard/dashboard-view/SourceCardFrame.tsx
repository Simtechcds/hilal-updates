import { forwardRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { dashboardPanelClass, DashboardPanelWash } from "./DashboardPanel";

export type SourceCardTone = "green" | "blue" | "orange" | "violet" | "teal";

type SourceCardFrameProps = {
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  label: string;
  subtitle: string;
  total: number;
  badges: ReactNode;
  newCount: number;
  existingCount: number;
  footer: string;
  onClick: () => void;
  tone?: SourceCardTone;
  alert?: boolean;
};

const TONES: Record<SourceCardTone, { bar: string; wash: string; tray: string; total: string }> = {
  green: {
    bar: "bg-emerald-600",
    wash: "from-emerald-300/70",
    tray: "bg-emerald-950/[0.08]",
    total: "text-emerald-950",
  },
  blue: {
    bar: "bg-sky-600",
    wash: "from-sky-300/70",
    tray: "bg-sky-950/[0.07]",
    total: "text-sky-950",
  },
  orange: {
    bar: "bg-orange-500",
    wash: "from-orange-300/70",
    tray: "bg-orange-950/[0.07]",
    total: "text-orange-950",
  },
  violet: {
    bar: "bg-violet-600",
    wash: "from-violet-300/65",
    tray: "bg-violet-950/[0.07]",
    total: "text-violet-950",
  },
  teal: {
    bar: "bg-teal-600",
    wash: "from-teal-300/70",
    tray: "bg-teal-950/[0.08]",
    total: "text-teal-950",
  },
};

const Stat = ({ value, label, valueClass }: { value: number; label: string; valueClass: string }) => (
  <div className="min-w-0 rounded-lg bg-white/80 px-1 py-2 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-black/[0.05]">
    <p className={cn("text-sm font-semibold tabular-nums tracking-tight sm:text-base", valueClass)}>{value}</p>
    <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
  </div>
);

export const SourceCardFrame = forwardRef<HTMLButtonElement, SourceCardFrameProps>(function SourceCardFrame({
  icon: Icon,
  iconBg,
  iconColor,
  label,
  subtitle,
  total,
  badges,
  newCount,
  existingCount,
  footer,
  onClick,
  tone = "green",
  alert = false,
}, ref) {
  const paint = TONES[tone];

  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={cn(
        dashboardPanelClass,
        "flex h-full w-full min-w-0 flex-col text-left",
        "transition duration-200 hover:-translate-y-0.5 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_22px_40px_-20px_rgba(16,36,20,0.5)]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
        alert && "border-red-800/20",
      )}
    >
      <DashboardPanelWash barClass={paint.bar} washClass={paint.wash} alert={alert} />

      <div className="relative flex items-start gap-3 pl-1.5">
        <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_6px_14px_-10px_rgba(16,36,20,0.8)] ring-1 ring-inset ring-black/10", iconBg)}>
          <Icon className={cn("h-[18px] w-[18px]", iconColor)} />
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          <p className="truncate text-[15px] font-semibold tracking-tight text-foreground">{label}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle || "—"}</p>
        </div>
        <div className={cn("shrink-0 rounded-xl px-2.5 py-1.5 text-right ring-1 ring-black/[0.05]", paint.tray)}>
          <p className={cn("text-xl font-semibold tabular-nums leading-none tracking-tight sm:text-2xl", paint.total)}>{total}</p>
          <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Total</p>
        </div>
      </div>

      <div className="relative mt-3 flex flex-wrap gap-1.5 pl-1.5">{badges}</div>

      <div className={cn("relative mt-3 grid grid-cols-3 gap-1.5 rounded-xl p-1.5", paint.tray)}>
        <Stat value={newCount} label="New" valueClass="text-blue-700" />
        <Stat value={existingCount} label="Existing" valueClass="text-orange-600" />
        <Stat value={total} label="Total" valueClass={paint.total} />
      </div>

      <p className="relative mt-3 line-clamp-2 border-t border-green-950/10 pt-2.5 pl-1.5 text-[11px] leading-relaxed text-muted-foreground">{footer}</p>
    </button>
  );
});

const sourceStatusBadgeClass =
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none";

export const sourceBadgeTone = {
  active: "border-green-700/25 bg-green-700/10 text-green-800",
  live: "border-blue-700/25 bg-blue-700/10 text-blue-800",
  snapshot: "border-violet-500/25 bg-violet-500/10 text-violet-700",
  error: "border-red-600/25 bg-red-600/10 text-red-700",
  idle: "border-slate-300/70 bg-slate-100/80 text-slate-500",
  empty: "border-amber-600/25 bg-amber-600/10 text-amber-800",
} as const;

export function SourceStatusBadge({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={cn(sourceStatusBadgeClass, tone)}>{children}</span>;
}
