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
    <div className="glass-card flex flex-col gap-3 min-w-[140px] flex-1">
      <div className="flex items-center justify-between">
        <div className={cn("p-2.5 rounded-xl", styles.icon)}>
          <Icon className={cn("h-5 w-5", styles.iconColor)} />
        </div>
        <StatusBadge status={status} />
      </div>
      <div>
        <p className="text-3xl font-semibold text-foreground">{value}</p>
        <p className="text-sm text-muted-foreground mt-0.5">{title}</p>
      </div>
    </div>
  );
};
