import { forwardRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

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
};

const Stat = ({ value, label, valueClass }: { value: number; label: string; valueClass: string }) => (
  <div className="min-w-0 px-1 text-center sm:px-2">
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
}, ref) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className="group flex h-full w-full min-w-0 flex-col rounded-2xl border border-green-950/10 bg-white p-4 text-left shadow-[0_16px_40px_-28px_rgba(16,48,24,0.7)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_22px_44px_-24px_rgba(16,48,24,0.55)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset ring-black/5", iconBg)}>
          <Icon className={cn("h-[18px] w-[18px]", iconColor)} />
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          <p className="truncate text-[15px] font-semibold tracking-tight text-foreground">{label}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle || "—"}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xl font-semibold tabular-nums tracking-tight text-foreground sm:text-2xl">{total}</p>
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Total</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">{badges}</div>

      <div className="mt-4 grid grid-cols-3 divide-x divide-green-950/10 rounded-xl bg-green-950/[0.035] py-2.5">
        <Stat value={newCount} label="New" valueClass="text-blue-700" />
        <Stat value={existingCount} label="Existing" valueClass="text-orange-600" />
        <Stat value={total} label="Total" valueClass="text-foreground" />
      </div>

      <p className="mt-3 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">{footer}</p>
    </button>
  );
});

export const sourceStatusBadgeClass =
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold leading-none";
