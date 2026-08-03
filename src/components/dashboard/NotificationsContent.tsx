import { useMemo } from "react";
import { Bell, CheckCircle2, Clock3, RadioTower, Trash2, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { EmptyStatePanel } from "@/components/dashboard/EmptyStatePanel";
import { isIssueNotification, type NotificationItem } from "@/lib/notifications";
import { formatRelativeTime } from "@/lib/format-utils";

export type { NotificationItem };

interface NotificationsContentProps {
  items: NotificationItem[];
  onMarkAllRead?: () => void;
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
    badge: "Needs approval",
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

export const NotificationsContent = ({ items, onMarkAllRead, onClearAll }: NotificationsContentProps) => {
  const unreadCount = useMemo(
    () => items.filter((item) => item.unread).length,
    [items],
  );

  return (
    <div className="glass-card">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-foreground">Notification Center</h2>
          <p className="text-sm text-muted-foreground">
            New source findings, approve queue items, and system alerts stay here until marked read.
          </p>
        </div>
        <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-end">
          <div className={unreadBadgeClassName}>
            <Bell className="h-4 w-4" />
            <span className="whitespace-nowrap font-medium leading-none">{unreadCount} unread</span>
          </div>
          <Button
            variant="outline"
            className={clearNotificationsButtonClassName}
            onClick={onMarkAllRead}
            disabled={unreadCount === 0}
          >
            Mark all read
          </Button>
          <Button
            variant="outline"
            className="rounded-xl border-red-600/30 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-800"
            onClick={() => {
              if (window.confirm("Clear all notifications? This cannot be undone.")) {
                onClearAll();
              }
            }}
            disabled={items.length === 0}
          >
            <Trash2 className="h-4 w-4" />
            Clear all
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyStatePanel
          icon={Bell}
          title="You're all caught up"
          description="Notifications appear when scans find new audio or something needs attention."
          detail="Publish failures and items waiting on metadata or review will show up here automatically."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const config = categoryConfig[item.category];
            const Icon = isIssueNotification(item) ? TriangleAlert : config.icon;
            const isIssue = isIssueNotification(item);

            return (
              <div
                key={item.id}
                className={cn(
                  "rounded-2xl bg-secondary/20 p-4 transition-colors",
                  GLASS_BORDER,
                  item.unread && (isIssue ? "bg-destructive/5" : "bg-primary/5"),
                )}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className={cn(
                        "rounded-full p-2.5",
                        isIssue ? "bg-destructive/15 text-destructive" : config.iconClassName,
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <p className="font-medium text-foreground">{item.title}</p>
                        {isIssue ? (
                          <span className="rounded-full border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-[11px] font-medium text-destructive">
                            Needs attention
                          </span>
                        ) : (
                          <span
                            className={cn(
                              "rounded-full border px-2.5 py-1 text-[11px] font-medium",
                              config.badgeClassName,
                            )}
                          >
                            {config.badge}
                          </span>
                        )}
                        {item.unread && (
                          <span className="rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-[11px] font-medium text-success">
                            New
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{item.description}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                    <span>{formatRelativeTime(item.createdAt)}</span>
                    <CheckCircle2
                      className={cn("h-4 w-4", item.unread ? "text-primary" : "text-success")}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
