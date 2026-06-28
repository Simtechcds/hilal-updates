import { toast } from "@/components/ui/sonner";
import {
  ProgressToastContent,
  applyPipelineProgressEvent,
  createInitialPipelineSteps,
  type PipelineStepState,
  type ProgressToastState,
} from "@/components/dashboard/ProgressToastContent";

export type ProgressToastController = {
  updateFromEvent: (event: { step: string; status?: string; message?: string; percent?: number }) => void;
  dismiss: () => void;
};

type ShowProgressToastOptions = {
  steps?: PipelineStepState[];
  onCancel?: () => void;
  badge?: string;
  thumbnail?: string;
};

export const showProgressToast = (title: string, options?: ShowProgressToastOptions): ProgressToastController => {
  let state: ProgressToastState = {
    title,
    percent: 0,
    steps: options?.steps ?? createInitialPipelineSteps(),
    detail: "Starting…",
    onCancel: options?.onCancel,
    badge: options?.badge,
    thumbnail: options?.thumbnail,
  };

  const toastId = toast.custom(() => <ProgressToastContent state={state} />, {
    duration: Infinity,
    className:
      "!w-[min(100vw-2rem,24rem)] group-[.toaster]:border-white/10 group-[.toaster]:bg-[hsl(150_15%_10%/0.96)]",
  });

  const render = () => {
    toast.custom(() => <ProgressToastContent state={state} />, { id: toastId });
  };

  return {
    updateFromEvent(event) {
      const applied = applyPipelineProgressEvent(state.steps, event);
      state = {
        ...state,
        steps: applied.steps,
        percent:
          typeof event.percent === "number"
            ? Math.max(state.percent, Math.max(0, Math.min(100, event.percent)))
            : state.percent,
        detail: applied.detail || state.detail,
      };
      render();
    },
    dismiss() {
      toast.dismiss(toastId);
    },
  };
};
