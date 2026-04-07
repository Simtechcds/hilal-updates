import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getCategoryThumbnail } from "@/lib/constants";

export type PendingMetadataDraft = {
  title: string;
  speaker: string;
  category: string;
  album: string;
  year: string;
  genre: string;
  bitrate: string;
  thumbnail?: string;
};

type PendingMetadataDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  metadata: PendingMetadataDraft;
  onSave: (metadata: PendingMetadataDraft) => void;
  source: string;
  duration: string;
  size: string;
  detectedTime: string;
  audioUrl?: string;
};

export const PendingMetadataDialog = ({
  open,
  onOpenChange,
  metadata,
  onSave,
  source,
  duration,
  size,
  detectedTime,
}: PendingMetadataDialogProps) => {
  const [draft, setDraft] = useState(metadata);

  useEffect(() => { if (open) setDraft(metadata); }, [metadata, open]);

  const set = <K extends keyof PendingMetadataDraft>(field: K, value: PendingMetadataDraft[K]) =>
    setDraft(cur => {
      const next = { ...cur, [field]: value };
      if (field === "category" || field === "album") {
        const basis = String(value);
        next.thumbnail = getCategoryThumbnail(basis);
      }
      return next;
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border/50 bg-background p-0 shadow-2xl">

        {/* Compact Header */}
        <div className="px-6 pt-6 pb-3 border-b border-border/30">
          <h2 className="text-lg font-bold text-foreground">Edit Metadata</h2>
        </div>

        <div className="px-6 py-4 space-y-4">

          {/* Compact File Info - Single Row */}
          <div className="flex items-center justify-between text-xs text-muted-foreground bg-secondary/20 rounded-xl px-3 py-2">
            <span>{detectedTime}</span>
            <span>{size}</span>
            <span>{duration}</span>
            <span>{source}</span>
          </div>
          
          {/* Thumbnail Preview - Inline */}
          {draft.thumbnail && (
            <div className="flex items-center gap-2 p-2 rounded-xl bg-secondary/20">
              <img
                src={draft.thumbnail}
                alt="Artwork"
                className="w-12 h-12 rounded-lg object-cover border border-border/40"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
              />
              <span className="text-xs text-muted-foreground">Matched artwork</span>
            </div>
          )}

          {/* Metadata Fields - Compact Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Title</label>
              <Input
                value={draft.title}
                onChange={e => set("title", e.target.value)}
                className="h-9 rounded-lg border-border/60 bg-white/50 dark:bg-black/50 text-sm mt-1"
              />
            </div>
            
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Speaker</label>
              <Input
                value={draft.speaker}
                onChange={e => set("speaker", e.target.value)}
                className="h-9 rounded-lg border-border/60 bg-white/50 dark:bg-black/50 text-sm mt-1"
              />
            </div>
            
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Category</label>
              <Input
                value={draft.category}
                onChange={e => set("category", e.target.value)}
                className="h-9 rounded-lg border-border/60 bg-white/50 dark:bg-black/50 text-sm mt-1"
              />
            </div>
            
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Album</label>
              <Input
                value={draft.album}
                onChange={e => set("album", e.target.value)}
                className="h-9 rounded-lg border-border/60 bg-white/50 dark:bg-black/50 text-sm mt-1"
              />
            </div>
            
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Year</label>
              <Input
                value={draft.year}
                onChange={e => set("year", e.target.value)}
                className="h-9 rounded-lg border-border/60 bg-white/50 dark:bg-black/50 text-sm mt-1"
              />
            </div>
            
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Genre</label>
              <Input
                value={draft.genre}
                onChange={e => set("genre", e.target.value)}
                className="h-9 rounded-lg border-border/60 bg-white/50 dark:bg-black/50 text-sm mt-1"
              />
            </div>
            
            <div>
              <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Bitrate</label>
              <Input
                value={draft.bitrate}
                onChange={e => set("bitrate", e.target.value)}
                className="h-9 rounded-lg border-border/60 bg-white/50 dark:bg-black/50 text-sm mt-1"
              />
            </div>
          </div>
        </div>

        {/* Compact Footer */}
        <DialogFooter className="border-t border-border/30 px-6 py-3 flex flex-row gap-2 justify-end bg-secondary/10">
          <Button
            variant="outline"
            className="rounded-lg h-9 px-4"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            className="rounded-lg h-9 px-6 bg-green-600 hover:bg-green-700 text-white"
            onClick={() => { onSave(draft); onOpenChange(false); }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
