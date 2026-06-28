import { CheckCircle2, Circle, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type PipelineStepId = "artwork" | "extract" | "transcode" | "metadata" | "download" | "publish";

export type PipelineStepState = {
  id: PipelineStepId;
  label: string;
  status: "pending" | "active" | "done" | "error";
  detail?: string;
};

export type ProgressToastState = {
  title: string;
  percent: number;
  steps: PipelineStepState[];
  detail?: string;
  onCancel?: () => void;
  badge?: string;
  thumbnail?: string;
};

const downloadStepOrder: PipelineStepId[] = ["artwork", "extract", "transcode", "metadata", "download"];
const processStepOrder: PipelineStepId[] = ["artwork", "extract", "transcode", "metadata", "publish"];

export const createInitialPipelineSteps = (): PipelineStepState[] => [
  { id: "artwork", label: "Loading artwork", status: "pending" },
  { id: "extract", label: "Extracting source audio", status: "pending" },
  { id: "transcode", label: "Transcoding to 64kbps stereo", status: "pending" },
  { id: "metadata", label: "Embedding ID3 metadata", status: "pending" },
  { id: "download", label: "Preparing download", status: "pending" },
];

export const createPreparePipelineSteps = (): PipelineStepState[] => [
  { id: "artwork", label: "Loading artwork", status: "pending" },
  { id: "extract", label: "Extracting source audio", status: "pending" },
  { id: "transcode", label: "Transcoding to 64kbps stereo", status: "pending" },
  { id: "metadata", label: "Embedding ID3 metadata", status: "pending" },
  { id: "download", label: "Ready for download & publish", status: "pending" },
];

export const applyPipelineProgressEvent = (
  steps: PipelineStepState[],
  event: { step: string; status?: string; message?: string; percent?: number },
): { steps: PipelineStepState[]; percent: number; detail?: string } => {
  const stepId = event.step as PipelineStepId;
  const stepOrder = steps.some((step) => step.id === "publish") ? processStepOrder : downloadStepOrder;
  const activeIndex = stepOrder.indexOf(stepId);

  const nextSteps = steps.map((step) => {
    const index = stepOrder.indexOf(step.id);

    if (step.id === stepId) {
      const status =
        event.status === "done"
          ? "done"
          : event.status === "error"
            ? "error"
            : event.status === "active"
              ? "active"
              : step.status;

      return {
        ...step,
        status,
        detail: event.message || step.detail,
      };
    }

    if (index < activeIndex && step.status !== "done" && step.status !== "error") {
      return { ...step, status: "done" as const };
    }

    return step;
  });

  return {
    steps: nextSteps,
    percent: typeof event.percent === "number" ? Math.max(0, Math.min(100, event.percent)) : 0,
    detail: event.message,
  };
};

type ProgressToastContentProps = {
  state: ProgressToastState;
};

export const ProgressToastContent = ({ state }: ProgressToastContentProps) => (
  <div className="w-[min(100vw-2rem,22rem)] space-y-3 py-0.5">
    <div className="flex items-start justify-between gap-2">
      {state.thumbnail && (
        <img
          src={state.thumbnail}
          alt=""
          className="h-9 w-9 shrink-0 rounded-md object-cover border border-white/10"
        />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-white truncate">{state.title}</p>
          {state.badge && (
            <span className={cn(
              "shrink-0 inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase",
              state.badge === "Khatani"
                ? "bg-purple-500/20 border border-purple-500/30 text-purple-300"
                : "bg-emerald-500/20 border border-emerald-500/30 text-emerald-300",
            )}>
              {state.badge}
            </span>
          )}
        </div>
        {state.detail && <p className="mt-1 text-[12px] leading-snug text-white/65">{state.detail}</p>}
      </div>
      {state.onCancel && (
        <button
          onClick={state.onCancel}
          className="shrink-0 mt-0.5 p-1 rounded-md text-white/50 hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Cancel processing"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>

    <div className="space-y-1.5">
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-emerald-400 transition-all duration-300 ease-out"
          style={{ width: `${state.percent}%` }}
        />
      </div>
      <div className="flex items-center justify-between text-[11px] text-white/55">
        <span>Progress</span>
        <span className="tabular-nums">{Math.round(state.percent)}%</span>
      </div>
    </div>

    <ul className="space-y-1.5">
      {state.steps.map((step) => {
        const Icon =
          step.status === "done" ? CheckCircle2 : step.status === "active" ? Loader2 : Circle;

        return (
          <li key={step.id} className="flex items-start gap-2 text-[12px]">
            <Icon
              className={cn(
                "mt-0.5 h-3.5 w-3.5 shrink-0",
                step.status === "done" && "text-emerald-400",
                step.status === "active" && "animate-spin text-sky-300",
                step.status === "pending" && "text-white/30",
                step.status === "error" && "text-red-400",
              )}
            />
            <div className="min-w-0">
              <p
                className={cn(
                  "font-medium",
                  step.status === "active" && "text-white",
                  step.status === "done" && "text-white/75",
                  step.status === "pending" && "text-white/45",
                  step.status === "error" && "text-red-300",
                )}
              >
                {step.label}
              </p>
              {step.detail && step.status !== "pending" && (
                <p className="mt-0.5 text-[11px] leading-snug text-white/55">{step.detail}</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  </div>
);
