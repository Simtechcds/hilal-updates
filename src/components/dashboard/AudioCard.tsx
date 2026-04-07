import { Play, Eye, Trash2, Music, Clock, HardDrive, FolderOpen, Pencil } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { STATUS_STYLES, getCategoryThumbnail } from "@/lib/constants";
import { BUTTON_STYLES } from "@/lib/button-styles";
import { StatusBadge } from "./StatusBadge";
import { AudioPreviewDialog } from "./AudioPreviewDialog";
import { PendingMetadataDialog, type PendingMetadataDraft } from "./PendingMetadataDialog";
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
  onProcess?: (id: number | string, metadata?: PendingMetadataDraft) => void;
}

const inferPendingCategory = (value: string) => {
  const normalizedValue = value.toLowerCase();

  if (normalizedValue.includes("jumuah") || normalizedValue.includes("jummah") || normalizedValue.includes("jummuah")) {
    return "Jumuah";
  }

  if (normalizedValue.includes("morning")) {
    return "Morning";
  }

  if (normalizedValue.includes("taraweeh")) {
    return "Taraweeh";
  }

  if (normalizedValue.includes("ramadaan") || normalizedValue.includes("ramadan")) {
    return "Ramadaan";
  }

  if (normalizedValue.includes("nikah")) {
    return "Nikah";
  }

  if (normalizedValue.includes("jalsa")) {
    return "Jalsa";
  }

  if (normalizedValue.includes("special")) {
    return "Special";
  }

  return "Miscellaneous";
};

const getDetectedYear = (value: string) => {
  const matchedYear = value.match(/\b(20\d{2})\b/);
  return matchedYear?.[1] ?? new Date().getFullYear().toString();
};

const buildPendingMetadata = (title: string, source: string, detectedTime: string): PendingMetadataDraft => ({
  title,
  speaker: "",
  category: inferPendingCategory(title),
  album: inferPendingCategory(title),
  year: getDetectedYear(detectedTime),
  genre: "Lecture",
  notes: `Detected from ${source}`,
  thumbnail: getCategoryThumbnail(inferPendingCategory(title)),
});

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
  const isPending = status === "pending";
  const [previewOpen, setPreviewOpen] = useState(false);
  const [metadataOpen, setMetadataOpen] = useState(false);
  const [pendingMetadata, setPendingMetadata] = useState<PendingMetadataDraft>(() =>
    buildPendingMetadata(title, source, detectedTime),
  );
  const displayTitle = isPending ? pendingMetadata.title : title;
  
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
        description: `${displayTitle} has been removed from the queue.`,
      });
    }
  };

  const handleProcess = () => {
    if (onProcess) {
      onProcess(id, isPending ? pendingMetadata : undefined);
    } else {
      toast.info("Processing", {
        description: `Starting to process: ${displayTitle}`,
      });
    }
  };

  const handleMetadataSave = (metadata: PendingMetadataDraft) => {
    setPendingMetadata(metadata);
    toast.success("Metadata updated", {
      description: `${metadata.title} is ready for processing.`,
    });
  };
  
  return (
    <>
      <div className="glass-card group">
        <div className="flex items-start gap-3 sm:gap-4">
        <div className={cn("p-2.5 sm:p-3 rounded-xl shrink-0", styles.badge)}>
          <Music className="h-4 w-4 sm:h-5 sm:w-5" />
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 sm:gap-3 mb-1.5 sm:mb-2">
            <div className="min-w-0 flex-1">
              <h3 className="font-medium text-sm sm:text-base text-foreground line-clamp-2 sm:truncate">{displayTitle}</h3>
              {isPending && (pendingMetadata.category || pendingMetadata.speaker) && (
                <p className="mt-0.5 sm:mt-1 truncate text-[11px] sm:text-xs text-muted-foreground">
                  {[pendingMetadata.category, pendingMetadata.speaker].filter(Boolean).join(" • ")}
                </p>
              )}
            </div>
            <StatusBadge status={status} className="shrink-0" />
          </div>
          
          <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-0.5 sm:gap-y-1 text-xs sm:text-sm text-muted-foreground mb-2 sm:mb-3">
            <span className="flex items-center gap-1">
              <FolderOpen className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span className="truncate max-w-[100px] sm:max-w-none">{source}</span>
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              {duration}
            </span>
            <span className="hidden sm:flex items-center gap-1">
              <HardDrive className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              {size}
            </span>
          </div>
          
          {status === "processing" && progress !== undefined ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-blue-800">{processingStep ?? "Processing..."}</span>
                <span className="font-semibold text-blue-800">{Math.round(progress)}%</span>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div 
                  className="h-full rounded-full bg-blue-700 transition-all duration-500 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">Pipeline report: {processingStep ?? "Processing..."}</p>
            </div>
          ) : (
            <>
              <p className="text-[11px] sm:text-xs text-muted-foreground mb-2 sm:mb-3">
                Detected {detectedTime}
              </p>
              
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {isPending ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-lg gap-1 sm:gap-1.5 h-8 sm:h-9 text-xs sm:text-sm px-2.5 sm:px-3 border-blue-600/30 bg-blue-600/10 text-blue-700 hover:bg-blue-600/15 hover:text-blue-800"
                    onClick={() => setMetadataOpen(true)}
                  >
                    <Pencil className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    <span className="hidden sm:inline">View / Edit Metadata</span>
                    <span className="sm:hidden">Edit</span>
                  </Button>
                ) : (
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className={cn("rounded-lg gap-1 sm:gap-1.5 h-8 sm:h-9 text-xs sm:text-sm px-2.5 sm:px-3", BUTTON_STYLES.softSlate)}
                    onClick={handlePreview}
                  >
                    <Eye className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    Preview
                  </Button>
                )}
                <Button 
                  size="sm" 
                  className={cn("rounded-lg gap-1 sm:gap-1.5 h-8 sm:h-9 text-xs sm:text-sm px-2.5 sm:px-3", BUTTON_STYLES.polishedPrimary)}
                  onClick={handleProcess}
                >
                  <Play className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  {status === "pending" ? "Process Now" : status === "review" ? "Approve" : "Play"}
                </Button>
                {isPending && (
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="rounded-lg gap-1 sm:gap-1.5 h-8 sm:h-9 text-xs sm:text-sm px-2.5 sm:px-3 border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive"
                    onClick={handleIgnore}
                  >
                    <Trash2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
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
        title={displayTitle}
        audioUrl={audioUrl}
        source={source}
        duration={duration}
      />
      {isPending && (
        <PendingMetadataDialog
          open={metadataOpen}
          onOpenChange={setMetadataOpen}
          metadata={pendingMetadata}
          onSave={handleMetadataSave}
          source={source}
          duration={duration}
          size={size}
          detectedTime={detectedTime}
          audioUrl={audioUrl}
        />
      )}
    </>
  );
};
