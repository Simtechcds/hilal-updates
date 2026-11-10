import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { DashboardPanel } from "./DashboardPanel";

type CountKey = "pending" | "review" | "published" | "dropbox" | "errors";

type Stage = {
  key: CountKey;
  label: string;
  dot: string;
  text: string;
  tile: string;
  tab: string;
  inBar: boolean;
};

const PIPELINE_STAGES: Stage[] = [
  { key: "pending", label: "Tagging", dot: "bg-amber-500", text: "text-amber-800", tile: "bg-amber-100/90 ring-amber-800/15", tab: "pending", inBar: true },
  { key: "review", label: "Approve", dot: "bg-pink-500", text: "text-pink-800", tile: "bg-pink-100/90 ring-pink-800/15", tab: "review", inBar: true },
  { key: "published", label: "Published", dot: "bg-emerald-600", text: "text-emerald-900", tile: "bg-emerald-100/90 ring-emerald-800/15", tab: "published", inBar: true },
  { key: "dropbox", label: "Dropbox", dot: "bg-sky-600", text: "text-sky-900", tile: "bg-sky-100/90 ring-sky-800/15", tab: "published", inBar: false },
  { key: "errors", label: "Errors", dot: "bg-red-500", text: "text-red-800", tile: "bg-red-100/85 ring-red-800/15", tab: "published", inBar: false },
];

interface PipelineProgressProps {
  counts: Record<CountKey, number>;
  onTabChange: (tab: string) => void;
}

export function PipelineProgress({ counts, onTabChange }: PipelineProgressProps) {
  const barStages = PIPELINE_STAGES.filter((stage) => stage.inBar);
  const total = barStages.reduce((sum, stage) => sum + counts[stage.key], 0);
  const hasItems = total > 0;

  return (
    <DashboardPanel barClass="bg-emerald-600" washClass="from-emerald-300/70">

      <p className="relative pl-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-green-950/55">
        Pipeline Progress
      </p>

      <div className="relative mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
        <TooltipProvider delayDuration={300}>
          {PIPELINE_STAGES.map((stage, i) => {
            const count = counts[stage.key];
            const isLast = i === PIPELINE_STAGES.length - 1;
            return (
              <div key={stage.key} className="flex items-center gap-1.5">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => onTabChange(stage.tab)}
                      className={cn(
                        "flex flex-1 flex-col items-center gap-1.5 rounded-2xl px-2 py-3 ring-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition duration-200 hover:-translate-y-0.5",
                        stage.tile,
                      )}
                    >
                      <span className={cn("h-2.5 w-2.5 rounded-full shadow-[0_0_0_3px_rgba(255,255,255,0.7)]", stage.dot)} />
                      <span className="text-[10px] font-medium leading-tight text-green-950/70">{stage.label}</span>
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
                  <ArrowRight className="hidden h-3 w-3 shrink-0 text-green-950/25 sm:block" />
                )}
              </div>
            );
          })}
        </TooltipProvider>
      </div>

      <div className="relative mt-4 flex h-1.5 overflow-hidden rounded-full bg-green-950/10">
        {hasItems && barStages.map((stage) => (
          <div
            key={stage.key}
            className={cn("h-full", stage.dot)}
            style={{ width: `${(counts[stage.key] / total) * 100}%` }}
          />
        ))}
      </div>

      <div className="relative mt-2.5 flex items-center justify-between px-0.5 text-xs text-green-950/60">
        <span>Overall progress</span>
        <span>{hasItems ? `${counts.published} of ${total} published` : "No items in pipeline"}</span>
      </div>

      <div className="relative mt-3 flex flex-wrap gap-3 border-t border-green-950/10 pt-3">
        {PIPELINE_STAGES.map((stage) => (
          <span key={stage.key} className="flex items-center gap-1.5 text-[11px] text-green-950/60">
            <span className={cn("h-2 w-2 rounded-full", stage.dot)} />
            {stage.label}
          </span>
        ))}
      </div>
    </DashboardPanel>
  );
}
