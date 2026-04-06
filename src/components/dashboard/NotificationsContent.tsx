import { useMemo } from "react";
import { Bell, CheckCircle2, Clock3, RadioTower, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { Button } from "@/components/ui/button";

export interface NotificationItem {
  id: number;
  title: string;
  description: string;
  time: string;
  category: "source" | "review" | "system";
  unread: boolean;
}

interface NotificationsContentProps {
  items: NotificationItem[];
  onClearAll?: () => void;
}

const categoryConfig = {
  source: {
    icon: RadioTower,
    badge: "Source Watch",
    badgeClassName: "border-info/30 bg-info/10 text-info",
    iconClassName: "bg-info/15 text-info",
  },
  review: {
    icon: Clock3,
    badge: "Needs Review",
    badgeClassName: "border-warning/30 bg-warning/10 text-warning",
    iconClassName: "bg-warning/15 text-warning",
  },
  system: {
    icon: TriangleAlert,
    badge: "System",
    badgeClassName: "border-violet-500/30 bg-violet-500/10 text-violet-600",
    iconClassName: "bg-violet-500/15 text-violet-600",
  },
} as const;

const unreadBadgeClassName =
  "inline-flex w-fit min-w-[128px] items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-green-700/20 bg-green-700/10 px-3 py-2 text-green-800 sm:px-4";
const clearNotificationsButtonClassName =
  "rounded-xl border-slate-400/50 bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-800";

export const NotificationsContent = ({ items, onClearAll }: NotificationsContentProps) => {
  const unreadCount = useMemo(
    () => items.filter(item => item.unread).length,
    [items],
  );

  return (
    <div className="glass-card">
      <div className="flex flex-col gap-4 mb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-foreground">Notification Center</h2>
          <p className="text-sm text-muted-foreground">Use notifications for new source findings, items waiting on review, and system alerts.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end text-sm text-muted-foreground">
          <div className={unreadBadgeClassName}>
            <Bell className="h-4 w-4" />
            <span className="font-medium leading-none whitespace-nowrap">{unreadCount} unread</span>
          </div>
          <Button
            variant="outline"
            className={clearNotificationsButtonClassName}
            onClick={onClearAll}
            disabled={items.length === 0}
          >
            Mark all read
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {items.map((item) => {
          const config = categoryConfig[item.category];
          const Icon = config.icon;

          return (
            <div
              key={item.id}
              className={cn(
                "rounded-2xl bg-secondary/20 p-4 transition-colors",
                GLASS_BORDER,
                item.unread && "bg-primary/5",
              )}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3 min-w-0">
                  <div className={cn("rounded-full p-2.5", config.iconClassName)}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <p className="font-medium text-foreground">{item.title}</p>
                      <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-medium", config.badgeClassName)}>
                        {config.badge}
                      </span>
                      {item.unread && (
                        <span className="rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-[11px] font-medium text-success">
                          New
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{item.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0">
                  <span>{item.time}</span>
                  <CheckCircle2 className={cn("h-4 w-4", item.unread ? "text-primary" : "text-success")} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
