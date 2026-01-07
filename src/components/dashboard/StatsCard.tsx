import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS_STYLES, StatusType } from "@/lib/constants";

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
        <span className={cn(
          "text-xs font-medium px-2.5 py-1 rounded-full border",
          styles.badge
        )}>
          {status.charAt(0).toUpperCase() + status.slice(1)}
        </span>
      </div>
      <div>
        <p className="text-3xl font-semibold text-foreground">{value}</p>
        <p className="text-sm text-muted-foreground mt-0.5">{title}</p>
      </div>
    </div>
  );
};
