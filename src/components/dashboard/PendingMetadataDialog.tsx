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
      <DialogContent className="max-h-[85vh] w-full max-w-lg flex flex-col overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-br from-white/95 via-white/90 to-white/95 dark:from-slate-900/95 dark:via-slate-900/90 dark:to-slate-900/95 p-0 shadow-2xl backdrop-blur-2xl">

        {/* Glass Header with Gradient - Fixed */}
        <div className="relative overflow-hidden px-6 pt-5 pb-4 border-b border-white/10 shrink-0">
          <div className="absolute inset-0 bg-gradient-to-r from-blue-500/5 via-purple-500/5 to-pink-500/5" />
          <h2 className="relative text-xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 dark:from-white dark:to-slate-300 bg-clip-text text-transparent">
            Edit Metadata
          </h2>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 px-6 py-4 space-y-3.5">

          {/* Compact File Info - Single Row Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1.5 rounded-full bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 text-[11px] font-medium text-slate-600 dark:text-slate-400">
              {detectedTime}
            </div>
            <div className="px-3 py-1.5 rounded-full bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 text-[11px] font-medium text-slate-600 dark:text-slate-400">
              {size}
            </div>
            <div className="px-3 py-1.5 rounded-full bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 text-[11px] font-medium text-slate-600 dark:text-slate-400">
              {duration}
            </div>
            <div className="px-3 py-1.5 rounded-full bg-blue-100/80 dark:bg-blue-900/30 border border-blue-200/60 dark:border-blue-700/60 text-[11px] font-medium text-blue-700 dark:text-blue-400">
              {source}
            </div>
          </div>
          
          {/* Thumbnail Preview - Compact */}
          {draft.thumbnail && (
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-gradient-to-br from-slate-50/80 to-white/80 dark:from-slate-800/60 dark:to-slate-900/40 border border-slate-200/60 dark:border-slate-700/40 shadow-sm">
              <img
                src={draft.thumbnail}
                alt="Artwork"
                className="w-12 h-12 rounded-xl object-cover border border-slate-200/60 dark:border-slate-700/60 shadow-sm"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
              />
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Artwork preview</span>
            </div>
          )}

          {/* Metadata Fields - Clean Card Layout */}
          <div className="space-y-3">
            {/* Title - Full Width Card */}
            <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/40 shadow-sm">
              <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 block">Title</label>
              <Input
                value={draft.title}
                onChange={e => set("title", e.target.value)}
                placeholder="Enter title"
                className="h-9 rounded-xl border-0 bg-slate-50/80 dark:bg-slate-900/60 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 shadow-sm focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/30 transition-all"
              />
            </div>

            {/* Two Column Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/40 shadow-sm">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 block">Speaker</label>
                <Input
                  value={draft.speaker}
                  onChange={e => set("speaker", e.target.value)}
                  placeholder="Speaker name"
                  className="h-9 rounded-xl border-0 bg-slate-50/80 dark:bg-slate-900/60 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 shadow-sm focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/30 transition-all"
                />
              </div>
              
              <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/40 shadow-sm">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 block">Category</label>
                <Input
                  value={draft.category}
                  onChange={e => set("category", e.target.value)}
                  placeholder="Category"
                  className="h-9 rounded-xl border-0 bg-slate-50/80 dark:bg-slate-900/60 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 shadow-sm focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/30 transition-all"
                />
              </div>
            </div>

            {/* Two Column Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/40 shadow-sm">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 block">Album</label>
                <Input
                  value={draft.album}
                  onChange={e => set("album", e.target.value)}
                  placeholder="Album name"
                  className="h-9 rounded-xl border-0 bg-slate-50/80 dark:bg-slate-900/60 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 shadow-sm focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/30 transition-all"
                />
              </div>
              
              <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/40 shadow-sm">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 block">Year</label>
                <Input
                  value={draft.year}
                  onChange={e => set("year", e.target.value)}
                  placeholder="2026"
                  className="h-9 rounded-xl border-0 bg-slate-50/80 dark:bg-slate-900/60 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 shadow-sm focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/30 transition-all"
                />
              </div>
            </div>

            {/* Two Column Cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/40 shadow-sm">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 block">Genre</label>
                <Input
                  value={draft.genre}
                  onChange={e => set("genre", e.target.value)}
                  placeholder="Lecture"
                  className="h-9 rounded-xl border-0 bg-slate-50/80 dark:bg-slate-900/60 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 shadow-sm focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/30 transition-all"
                />
              </div>
              
              <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/40 shadow-sm">
                <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 block">Bitrate</label>
                <Input
                  value={draft.bitrate}
                  onChange={e => set("bitrate", e.target.value)}
                  placeholder="64kbps"
                  className="h-9 rounded-xl border-0 bg-slate-50/80 dark:bg-slate-900/60 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 shadow-sm focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500/30 transition-all"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Glass Footer with Gradient - Fixed at Bottom */}
        <DialogFooter className="relative overflow-hidden border-t border-white/10 px-6 py-3.5 flex flex-row gap-2 justify-end shrink-0">
          <div className="absolute inset-0 bg-gradient-to-r from-slate-50/80 to-white/80 dark:from-slate-900/80 dark:to-slate-800/80" />
          <Button
            variant="outline"
            className="relative rounded-xl h-9 px-5 border-slate-300/60 dark:border-slate-700/60 bg-white/80 dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium backdrop-blur-sm shadow-sm transition-all"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            className="relative rounded-xl h-9 px-6 bg-gradient-to-r from-green-600 to-green-500 hover:from-green-700 hover:to-green-600 text-white font-semibold shadow-lg shadow-green-500/25 hover:shadow-xl hover:shadow-green-500/30 transition-all"
            onClick={() => { onSave(draft); onOpenChange(false); }}
          >
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
