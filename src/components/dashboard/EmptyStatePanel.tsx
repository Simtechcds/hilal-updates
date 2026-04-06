import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";

type EmptyStatePanelProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  detail: string;
};

export const EmptyStatePanel = ({ icon: Icon, title, description, detail }: EmptyStatePanelProps) => {
  return (
    <div className={cn("rounded-2xl bg-secondary/20 p-5", GLASS_BORDER)}>
      <div className="mb-4 flex items-center gap-3">
        <div className="rounded-full bg-slate-100 p-2.5 text-slate-600">
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-medium text-foreground">{title}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="rounded-xl border border-dashed border-slate-300/80 bg-background/60 px-4 py-4 text-sm text-muted-foreground">
        {detail}
      </div>
    </div>
  );
};
