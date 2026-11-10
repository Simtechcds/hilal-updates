import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Shared stone surface for the dashboard blocks. */
export const dashboardPanelClass =
  "relative overflow-hidden rounded-2xl border border-green-950/10 bg-[linear-gradient(180deg,#f6f7f3_0%,#e7eee4_100%)] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_18px_36px_-24px_rgba(16,36,20,0.6)] sm:p-5";

type WashProps = {
  barClass: string;
  washClass: string;
  alert?: boolean;
};

export function DashboardPanelWash({ barClass, washClass, alert = false }: WashProps) {
  return (
    <>
      <span className={cn("pointer-events-none absolute inset-y-3 left-0 w-1 rounded-r-full", barClass)} />
      <span className={cn("pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-gradient-to-br to-transparent blur-2xl", washClass)} />
      {alert && <span className="pointer-events-none absolute inset-0 bg-gradient-to-br from-red-500/[0.08] to-transparent" />}
    </>
  );
}

type PanelProps = WashProps & {
  className?: string;
  children: ReactNode;
};

export function DashboardPanel({ barClass, washClass, alert = false, className, children }: PanelProps) {
  return (
    <div className={cn(dashboardPanelClass, alert && "border-red-800/20", className)}>
      <DashboardPanelWash barClass={barClass} washClass={washClass} alert={alert} />
      {children}
    </div>
  );
}
