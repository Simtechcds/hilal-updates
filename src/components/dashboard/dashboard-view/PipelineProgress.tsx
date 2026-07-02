import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const PIPELINE_STAGES = [
  { key: "pending",    label: "Tagging",    dot: "bg-amber-500",  text: "text-amber-600",  tab: "pending" },
  { key: "review",     label: "Approve",    dot: "bg-pink-500",   text: "text-pink-600",   tab: "review" },
  { key: "published",  label: "Published",  dot: "bg-green-600",  text: "text-green-700",  tab: "published" },
  { key: "dropbox",    label: "Dropbox",    dot: "bg-blue-600",   text: "text-blue-700",   tab: "published" },
  { key: "errors",     label: "Errors",     dot: "bg-red-500",    text: "text-red-600",    tab: "published" },
] as const;

interface PipelineProgressProps {
  counts: {
    pending: number;
    review: number;
    published: number;
    dropbox: number;
    errors: number;
  };
  onTabChange: (tab: string) => void;
}

export function PipelineProgress({ counts, onTabChange }: PipelineProgressProps) {
  const total = counts.pending + counts.review + counts.published;
  const hasItems = total > 0;

  return (
    <div className={cn("glass-card", GLASS_BORDER)}>
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-3">
        Pipeline Progress
      </p>

      {/* Stage tiles — 3-col on mobile, 6-col on sm+ */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
        <TooltipProvider delayDuration={300}>
          {PIPELINE_STAGES.map((stage, i) => {
            const count = counts[stage.key as keyof typeof counts];
            const isLast = i === PIPELINE_STAGES.length - 1;
            return (
              <div key={stage.key} className="flex items-center gap-1.5">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => onTabChange(stage.tab)}
                      className={cn(
                        "flex-1 flex flex-col items-center gap-1.5 rounded-2xl border-2 border-green-900/25 bg-background/80 px-2 py-3 shadow-sm transition-all hover:border-green-900/40 hover:bg-accent/40 hover:shadow-md",
                        count === 0 && "opacity-40",
                      )}
                    >
                      <span className={cn("w-2.5 h-2.5 rounded-full", stage.dot)} />
                      <span className="text-[10px] font-medium text-muted-foreground leading-tight">{stage.label}</span>
                      <span className={cn("text-2xl font-bold tabular-nums leading-none", stage.text)}>{count}</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="text-xs">
                    {count > 0
                      ? `${count} item${count === 1 ? "" : "s"} — click to view ${stage.label}`
                      : `No items in ${stage.label} — click to view`}
                  </TooltipContent>
                </Tooltip>
                {!isLast && (
                  <ArrowRight className="h-3 w-3 shrink-0 text-muted-foreground/30 hidden sm:block" />
                )}
              </div>
            );
          })}
        </TooltipProvider>
      </div>

      {/* Progress bar */}
      {hasItems && (
        <div className="h-1.5 rounded-full bg-border/40 overflow-hidden mb-2">
          {(() => {
            const segments = [
              { count: counts.pending, color: "bg-amber-500" },
              { count: counts.review, color: "bg-pink-500" },
              { count: counts.published, color: "bg-green-600" },
            ];
            return segments.map((s) => (
              <div
                key={s.color}
                className={cn("h-full float-left transition-all", s.color)}
                style={{ width: `${(s.count / total) * 100}%` }}
              />
            ));
          })()}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Overall progress</span>
        <span>{hasItems ? `${counts.published} of ${total} published` : "No items in pipeline"}</span>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mt-3 pt-3 border-t border-border/30">
        {PIPELINE_STAGES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className={cn("w-2 h-2 rounded-full", s.dot)} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}
