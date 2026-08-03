import { memo } from "react";
import { AlertTriangle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const getReviewRibbonClass = (value: string) => {
  const normalized = value.toLowerCase();
  if (normalized.includes("jumuah")) return "bg-emerald-600/15 text-emerald-800 border-emerald-600/20";
  if (normalized.includes("morning")) return "bg-orange-600/15 text-orange-800 border-orange-600/20";
  if (normalized.includes("nikah")) return "bg-rose-600/15 text-rose-800 border-rose-600/20";
  if (normalized.includes("special")) return "bg-blue-600/15 text-blue-800 border-blue-600/20";
  if (normalized.includes("ramadaan") || normalized.includes("ramadan")) return "bg-violet-600/15 text-violet-800 border-violet-600/20";
  if (normalized.includes("taraweeh")) return "bg-indigo-600/15 text-indigo-800 border-indigo-600/20";
  return "bg-slate-600/15 text-slate-700 border-slate-500/20";
};

interface ReviewCardHeaderProps {
  id?: string | number;
  title: string;
  artist: string;
  category?: string;
  album: string;
  duration: string;
  bitrate: string;
  missingFields: string[];
  focused?: boolean;
  onReject?: (id: string | number) => void;
}

export const ReviewCardHeader = memo(function ReviewCardHeader({
  id,
  title,
  artist,
  category,
  album,
  duration,
  bitrate,
  missingFields,
  onReject,
}: ReviewCardHeaderProps) {
  const displayCategory = category || album || "Miscellaneous";

  return (
    <div className="p-4 sm:p-5 border-b border-border/40 bg-gradient-to-r from-card to-muted/20">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge
              variant="outline"
              className={cn("text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 border", getReviewRibbonClass(displayCategory))}
            >
              {displayCategory}
            </Badge>

            {duration && (
              <span className="text-[11px] font-mono text-muted-foreground bg-muted/50 px-2 py-0.5 rounded">
                ⏱ {duration}
              </span>
            )}

            {bitrate && (
              <span className="text-[11px] font-mono text-muted-foreground bg-muted/50 px-2 py-0.5 rounded">
                🔊 {bitrate}
              </span>
            )}
          </div>

          <h3 className="text-base sm:text-lg font-bold tracking-tight text-foreground leading-snug line-clamp-2">
            {title}
          </h3>

          <p className="text-xs sm:text-sm font-medium text-muted-foreground flex items-center gap-1.5">
            <span className="text-emerald-600 font-semibold">{artist || "Unknown Speaker"}</span>
          </p>

          {missingFields.length > 0 && (
            <div className="flex items-center gap-1.5 text-amber-600 text-xs mt-2 bg-amber-500/10 px-2.5 py-1 rounded border border-amber-500/20 w-fit">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>Missing fields: {missingFields.join(", ")}</span>
            </div>
          )}
        </div>

        {onReject && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 self-start"
            onClick={() => id && onReject(id)}
            title="Reject item"
          >
            <XCircle className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
});
