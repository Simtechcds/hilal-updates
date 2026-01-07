import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatsCardProps {
  title: string;
  value: number;
  icon: LucideIcon;
  status: "pending" | "processing" | "review" | "published" | "error" | "backup";
}

const statusStyles = {
  pending: "bg-warning/10 text-warning border-warning/20",
  processing: "bg-info/10 text-info border-info/20",
  review: "bg-primary/10 text-primary border-primary/20",
  published: "bg-success/10 text-success border-success/20",
  error: "bg-destructive/10 text-destructive border-destructive/20",
  backup: "bg-violet-500/10 text-violet-500 border-violet-500/20",
};

const iconBgStyles = {
  pending: "bg-warning/15",
  processing: "bg-info/15",
  review: "bg-primary/15",
  published: "bg-success/15",
  error: "bg-destructive/15",
  backup: "bg-violet-500/15",
};

export const StatsCard = ({ title, value, icon: Icon, status }: StatsCardProps) => {
  return (
    <div className="glass-card flex flex-col gap-3 min-w-[140px] flex-1">
      <div className="flex items-center justify-between">
        <div className={cn(
          "p-2.5 rounded-xl",
          iconBgStyles[status]
        )}>
          <Icon className={cn("h-5 w-5", statusStyles[status].split(" ")[1])} />
        </div>
        <span className={cn(
          "text-xs font-medium px-2.5 py-1 rounded-full border",
          statusStyles[status]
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
