import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS_STYLES } from "@/lib/constants";
import { StatusBadge } from "./StatusBadge";
import type { StatusType } from "@/types/dashboard";

interface StatsCardProps {
  title: string;
  value: number;
  icon: LucideIcon;
  status: StatusType;
  onClick?: () => void;
}

export const StatsCard = ({ title, value, icon: Icon, status, onClick }: StatsCardProps) => {
  const styles = STATUS_STYLES[status];
  
  return (
    <button
      type="button"
      onClick={onClick}
      className="glass-card flex min-w-[120px] flex-1 flex-col gap-2 p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:min-w-[140px] sm:gap-3 sm:p-4"
    >
      <div className="flex items-center justify-between">
        <div className={cn("p-2 sm:p-2.5 rounded-xl", styles.icon)}>
          <Icon className={cn("h-4 w-4 sm:h-5 sm:w-5", styles.iconColor)} />
        </div>
        <StatusBadge status={status} />
      </div>
      <div>
        <p className="text-2xl sm:text-3xl font-semibold text-foreground">{value}</p>
        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{title}</p>
      </div>
    </button>
  );
};
