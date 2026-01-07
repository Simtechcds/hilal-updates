import { Play, Eye, Trash2, Music, Clock, HardDrive, FolderOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AudioCardProps {
  title: string;
  source: string;
  duration: string;
  size: string;
  detectedTime: string;
  status: "pending" | "processing" | "review" | "published";
  progress?: number;
  processingStep?: string;
}

const statusColors = {
  pending: "bg-warning/10 text-warning border-warning/30",
  processing: "bg-info/10 text-info border-info/30",
  review: "bg-primary/10 text-primary border-primary/30",
  published: "bg-success/10 text-success border-success/30",
};

export const AudioCard = ({
  title,
  source,
  duration,
  size,
  detectedTime,
  status,
  progress,
  processingStep,
}: AudioCardProps) => {
  return (
    <div className="glass-card group">
      <div className="flex items-start gap-4">
        <div className={cn(
          "p-3 rounded-xl shrink-0",
          statusColors[status]
        )}>
          <Music className="h-5 w-5" />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3 mb-2">
            <h3 className="font-medium text-foreground truncate">{title}</h3>
            <span className={cn(
              "text-xs font-medium px-2.5 py-1 rounded-full border shrink-0",
              statusColors[status]
            )}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </span>
          </div>
          
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground mb-3">
            <span className="flex items-center gap-1.5">
              <FolderOpen className="h-3.5 w-3.5" />
              {source}
            </span>
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {duration}
            </span>
            <span className="flex items-center gap-1.5">
              <HardDrive className="h-3.5 w-3.5" />
              {size}
            </span>
          </div>
          
          {status === "processing" && progress !== undefined ? (
            <div className="space-y-2">
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div 
                  className="h-full bg-info rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-info">{processingStep}</p>
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground mb-3">
                Detected {detectedTime}
              </p>
              
              <div className="flex flex-wrap gap-2">
                <Button size="sm" className="rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground gap-1.5 h-8">
                  <Play className="h-3.5 w-3.5" />
                  {status === "pending" ? "Process Now" : status === "review" ? "Approve" : "Play"}
                </Button>
                <Button size="sm" variant="outline" className="rounded-lg border-border hover:bg-secondary gap-1.5 h-8">
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </Button>
                {status === "pending" && (
                  <Button size="sm" variant="ghost" className="rounded-lg hover:bg-destructive/10 hover:text-destructive gap-1.5 h-8">
                    <Trash2 className="h-3.5 w-3.5" />
                    Ignore
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
