import { Play, Eye, Trash2, Music, Clock, HardDrive, FolderOpen } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { STATUS_STYLES } from "@/lib/constants";
import { BUTTON_STYLES } from "@/lib/button-styles";
import { StatusBadge } from "./StatusBadge";
import { AudioPreviewDialog } from "./AudioPreviewDialog";
import { toast } from "@/components/ui/sonner";
import type { AudioStatus } from "@/types/dashboard";

interface AudioCardProps {
  id: number | string;
  title: string;
  source: string;
  duration: string;
  size: string;
  detectedTime: string;
  status: AudioStatus;
  progress?: number;
  processingStep?: string;
  audioUrl?: string;
  onIgnore?: (id: number | string) => void;
  onPreview?: (id: number | string) => void;
  onProcess?: (id: number | string) => void;
}

export const AudioCard = ({
  id,
  title,
  source,
  duration,
  size,
  detectedTime,
  status,
  progress,
  processingStep,
  audioUrl,
  onIgnore,
  onPreview,
  onProcess,
}: AudioCardProps) => {
  const styles = STATUS_STYLES[status];
  const [previewOpen, setPreviewOpen] = useState(false);
  
  const handlePreview = () => {
    if (onPreview) {
      onPreview(id);
    }
    setPreviewOpen(true);
  };

  const handleIgnore = () => {
    if (onIgnore) {
      onIgnore(id);
    } else {
      toast.success("Ignored", {
        description: `${title} has been removed from the queue.`,
      });
    }
  };

  const handleProcess = () => {
    if (onProcess) {
      onProcess(id);
    } else {
      toast.info("Processing", {
        description: `Starting to process: ${title}`,
      });
    }
  };
  
  return (
    <>
      <div className="glass-card group">
        <div className="flex items-start gap-4">
        <div className={cn("p-3 rounded-xl shrink-0", styles.badge)}>
          <Music className="h-5 w-5" />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3 mb-2">
            <h3 className="font-medium text-foreground truncate">{title}</h3>
            <StatusBadge status={status} className="shrink-0" />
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
                <Button 
                  size="sm" 
                  className={cn("rounded-lg gap-1.5 h-8", BUTTON_STYLES.polishedPrimary)}
                  onClick={handleProcess}
                >
                  <Play className="h-3.5 w-3.5" />
                  {status === "pending" ? "Process Now" : status === "review" ? "Approve" : "Play"}
                </Button>
                <Button 
                  size="sm" 
                  variant="outline" 
                  className={cn("rounded-lg gap-1.5 h-8", BUTTON_STYLES.softSlate)}
                  onClick={handlePreview}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </Button>
                {status === "pending" && (
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className={cn("rounded-lg gap-1.5 h-8", BUTTON_STYLES.softSlate)}
                    onClick={handleIgnore}
                  >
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

      <AudioPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={title}
        audioUrl={audioUrl}
        source={source}
        duration={duration}
      />
    </>
  );
};
