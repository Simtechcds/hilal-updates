import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Info,
  RadioTower,
  ScrollText,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyStatePanel } from "@/components/dashboard/EmptyStatePanel";
import type { ActivityCategory, ActivityLogEntry, ActivityLevel } from "@/lib/activity-log";
import { formatRelativeTime, formatTimestamp } from "@/lib/format-utils";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";

type LogsContentProps = {
  entries: ActivityLogEntry[];
  onClearLogs?: () => void;
};

type LogFilter = "all" | ActivityCategory;

const filterOptions: { id: LogFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "scan", label: "Scan" },
  { id: "publish", label: "Publish" },
  { id: "queue", label: "Queue" },
  { id: "system", label: "System" },
];

const levelConfig: Record<
  ActivityLevel,
  { icon: typeof Info; iconClassName: string; badgeClassName: string }
> = {
  info: {
    icon: Info,
    iconClassName: "bg-sky-500/15 text-sky-600",
    badgeClassName: "border-sky-500/30 bg-sky-500/10 text-sky-700",
  },
  success: {
    icon: CheckCircle2,
    iconClassName: "bg-green-600/15 text-green-700",
    badgeClassName: "border-green-600/30 bg-green-600/10 text-green-700",
  },
  warning: {
    icon: AlertTriangle,
    iconClassName: "bg-amber-500/15 text-amber-700",
    badgeClassName: "border-amber-500/30 bg-amber-500/10 text-amber-700",
  },
  error: {
    icon: AlertTriangle,
    iconClassName: "bg-red-700/15 text-red-800",
    badgeClassName: "border-red-700/30 bg-red-700/10 text-red-800",
  },
};

const categoryLabels: Record<ActivityCategory, string> = {
  scan: "Scan",
  publish: "Publish",
  queue: "Queue",
  system: "System",
};

const categoryIcons: Record<ActivityCategory, typeof RadioTower> = {
  scan: RadioTower,
  publish: Upload,
  queue: Clock3,
  system: AlertTriangle,
};

export const LogsContent = ({ entries, onClearLogs }: LogsContentProps) => {
  const [filter, setFilter] = useState<LogFilter>("all");

  const filteredEntries = useMemo(
    () => (filter === "all" ? entries : entries.filter((entry) => entry.category === filter)),
    [entries, filter],
  );

  return (
    <div className="glass-card">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-foreground">Activity Logs</h2>
          <p className="text-sm text-muted-foreground">
            Scan runs, queue changes, publish attempts, and system events from this browser session.
          </p>
        </div>
        <Button
          variant="outline"
          className="rounded-xl border-slate-400/50 bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-800"
          onClick={() => {
            if (window.confirm("Clear all activity logs for this session? This cannot be undone.")) {
              onClearLogs();
            }
          }}
          disabled={entries.length === 0}
        >
          <Trash2 className="h-4 w-4" />
          Clear logs
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {filterOptions.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setFilter(option.id)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              filter === option.id
                ? "border-primary/30 bg-primary/10 text-primary"
                : "border-border/60 bg-background/70 text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {filteredEntries.length === 0 ? (
        <EmptyStatePanel
          icon={ScrollText}
          title="No activity yet"
          description="Logs appear when scans run or the queue changes."
          detail="Use Scan Now on the Automation tab, send audio to process, or process from Approve to populate this feed."
        />
      ) : (
        <div className="space-y-3">
          {filteredEntries.map((entry) => {
            const level = levelConfig[entry.level];
            const LevelIcon = level.icon;
            const CategoryIcon = categoryIcons[entry.category];

            return (
              <div
                key={entry.id}
                className={cn("rounded-2xl bg-secondary/20 p-4 transition-colors", GLASS_BORDER)}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className={cn("rounded-full p-2.5", level.iconClassName)}>
                      <LevelIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <p className="font-medium text-foreground">{entry.title}</p>
                        <span
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-[11px] font-medium",
                            level.badgeClassName,
                          )}
                        >
                          {entry.level}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-background/70 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                          <CategoryIcon className="h-3 w-3" />
                          {categoryLabels[entry.category]}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground">{entry.message}</p>
                    </div>
                  </div>
                  <div
                    className="shrink-0 text-xs text-muted-foreground"
                    title={formatTimestamp(entry.createdAt)}
                  >
                    {formatRelativeTime(entry.createdAt)}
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
