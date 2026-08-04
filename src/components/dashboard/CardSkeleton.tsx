import { cn } from "@/lib/utils";

interface CardSkeletonProps {
  className?: string;
  count?: number;
}

export const CardSkeleton = ({ className, count = 1 }: CardSkeletonProps) => {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className={cn(
            "glass-card animate-pulse space-y-3 p-4 rounded-2xl border border-border/40 bg-card/40",
            className,
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="h-4 w-1/3 rounded-md bg-muted/70" />
            <div className="h-3 w-16 rounded-md bg-muted/50" />
          </div>
          <div className="h-3 w-3/4 rounded-md bg-muted/40" />
          <div className="flex items-center justify-between pt-2">
            <div className="h-6 w-20 rounded-lg bg-muted/60" />
            <div className="h-8 w-24 rounded-xl bg-primary/20" />
          </div>
        </div>
      ))}
    </>
  );
};
