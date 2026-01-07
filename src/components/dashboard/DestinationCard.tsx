import { LucideIcon, CheckCircle, AlertCircle, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { Button } from "@/components/ui/button";

interface DetailItem {
  label: string;
  value: string;
}

interface DestinationCardProps {
  title: string;
  icon: LucideIcon;
  status: "connected" | "active" | "synced" | "error";
  statusText?: string;
  details: DetailItem[];
  badge?: string | number;
  actionLabel: string;
  actionIcon?: LucideIcon;
  onAction?: () => void;
  variant?: "config" | "success";
}

const STATUS_CONFIG = {
  connected: {
    icon: CheckCircle,
    iconBg: "bg-primary/15",
    iconColor: "text-primary",
    statusColor: "text-success",
  },
  active: {
    icon: CheckCircle,
    iconBg: "bg-primary/15",
    iconColor: "text-primary",
    statusColor: "text-success",
  },
  synced: {
    icon: CheckCircle,
    iconBg: "bg-success/15",
    iconColor: "text-success",
    statusColor: "text-success",
  },
  error: {
    icon: AlertCircle,
    iconBg: "bg-destructive/15",
    iconColor: "text-destructive",
    statusColor: "text-destructive",
  },
} as const;

export const DestinationCard = ({
  title,
  icon: Icon,
  status,
  statusText,
  details,
  badge,
  actionLabel,
  actionIcon: ActionIcon = ExternalLink,
  onAction,
  variant = "config",
}: DestinationCardProps) => {
  const statusConfig = STATUS_CONFIG[status];
  const StatusIcon = statusConfig.icon;
  const isSuccess = variant === "success";

  return (
    <div
      className={cn(
        "relative flex flex-col p-4 rounded-2xl bg-secondary/30 hover:bg-secondary/50 transition-colors",
        GLASS_BORDER
      )}
    >
      {/* Badge */}
      {badge && (
        <div className="absolute top-3 right-3">
          <span
            className={cn(
              "inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-full text-xs font-semibold",
              isSuccess
                ? "bg-success/15 text-success"
                : "bg-primary/15 text-primary"
            )}
          >
            {badge}
          </span>
        </div>
      )}

      {/* Header with icon and name */}
      <div className="flex items-center gap-3 mb-3">
        <div
          className={cn(
            "p-2.5 rounded-full",
            isSuccess ? "bg-success/15" : statusConfig.iconBg
          )}
        >
          <Icon
            className={cn(
              "h-4 w-4",
              isSuccess ? "text-success" : statusConfig.iconColor
            )}
          />
        </div>
        <span className="text-sm font-medium text-foreground">{title}</span>
      </div>

      {/* Status row */}
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-3">
        <StatusIcon className={cn("h-3.5 w-3.5", statusConfig.statusColor)} />
        <span className={statusConfig.statusColor}>
          {statusText || status.charAt(0).toUpperCase() + status.slice(1)}
        </span>
      </div>

      {/* Details */}
      <div className="space-y-1.5 mb-4 flex-1">
        {details.map((detail, index) => (
          <div key={index} className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">{detail.label}</span>
            <span className="text-foreground font-medium truncate ml-2 max-w-[140px]">
              {detail.value}
            </span>
          </div>
        ))}
      </div>

      {/* Action Button */}
      <Button
        variant="ghost"
        size="sm"
        onClick={onAction}
        className="w-full justify-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent/50 rounded-xl"
      >
        <ActionIcon className="h-3.5 w-3.5" />
        {actionLabel}
      </Button>
    </div>
  );
};
