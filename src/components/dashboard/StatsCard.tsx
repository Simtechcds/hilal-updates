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
}

export const StatsCard = ({ title, value, icon: Icon, status }: StatsCardProps) => {
  const styles = STATUS_STYLES[status];
  
  return (
    <div className="glass-card flex flex-col gap-2 sm:gap-3 p-3 sm:p-4 min-w-[120px] sm:min-w-[140px] flex-1">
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
    </div>
  );
};
