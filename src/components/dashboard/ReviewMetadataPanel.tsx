import { Edit3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { DEFAULT_OUTPUT_BITRATE } from "@/lib/queue-workflow";
import {
  MetadataGrid,
  MetadataEditForm,
  type PendingMetadataDraft,
} from "./PendingMetadataDialog";

export interface ReviewMetadataPanelProps {
  id?: string | number;
  draft: PendingMetadataDraft;
  khataniDraft: PendingMetadataDraft | null;
  savedDraft: PendingMetadataDraft;
  savedKhataniDraft: PendingMetadataDraft | null;
  activeKhataniTab: "hilal" | "khatani";
  isEditingMetadata: boolean;
  isBusy: boolean;
  artworkUrl: string;
  setActiveKhataniTab: (tab: "hilal" | "khatani") => void;
  setIsEditingMetadata: (isEditing: boolean) => void;
  setDraft: (draft: PendingMetadataDraft) => void;
  setSavedDraft: (draft: PendingMetadataDraft) => void;
  setKhataniDraft: (draft: PendingMetadataDraft | null) => void;
  setSavedKhataniDraft: (draft: PendingMetadataDraft | null) => void;
  onMetadataChange?: (id: string | number, metadata: PendingMetadataDraft) => void;
}

export const ReviewMetadataPanel = ({
  id,
  draft,
  khataniDraft,
  savedDraft,
  savedKhataniDraft,
  activeKhataniTab,
  isEditingMetadata,
  isBusy,
  artworkUrl,
  setActiveKhataniTab,
  setIsEditingMetadata,
  setDraft,
  setSavedDraft,
  setKhataniDraft,
  setSavedKhataniDraft,
  onMetadataChange,
}: ReviewMetadataPanelProps) => {
  return (
    <>
      {/* Tab switcher for Khatani dual cards */}
      {khataniDraft && (
        <div className="flex" style={{ background: "rgba(0,0,0,0.22)", borderBottom: "2px solid rgba(255,255,255,0.12)" }}>
          <button
            type="button"
            onClick={() => { setActiveKhataniTab("hilal"); setIsEditingMetadata(false); }}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold uppercase tracking-wider transition-all select-none",
              activeKhataniTab === "hilal"
                ? "border-b-[3px] border-green-800 text-green-900 bg-green-700/20"
                : "border-b-[3px] border-transparent text-slate-600 hover:text-green-800 hover:bg-green-600/10"
            )}
          >
            <span className={cn("w-2 h-2 rounded-full shrink-0", activeKhataniTab === "hilal" ? "bg-green-700" : "bg-slate-400")} />
            Hilal Feed
          </button>
          <div className="w-px bg-white/20 self-stretch" />
          <button
            type="button"
            onClick={() => { setActiveKhataniTab("khatani"); setIsEditingMetadata(false); }}
            className={cn(
              "flex-1 flex items-center justify-center gap-2 py-3 text-xs font-semibold uppercase tracking-wider transition-all select-none",
              activeKhataniTab === "khatani"
                ? "border-b-[3px] border-[#1e3a5f] text-[#1e3a5f] bg-[#1e3a5f]/15"
                : "border-b-[3px] border-transparent text-slate-600 hover:text-[#1e3a5f] hover:bg-[#1e3a5f]/10"
            )}
          >
            <span className={cn("w-2 h-2 rounded-full shrink-0", activeKhataniTab === "khatani" ? "bg-[#1e3a5f]" : "bg-slate-400")} />
            Khatani Feed
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row border-b border-border/30">
        {/* Artwork column — both images preloaded, only active one shown */}
        <div className="w-full sm:w-28 lg:w-32 shrink-0 overflow-hidden border-b sm:border-b-0 sm:border-r border-border/30 flex flex-row sm:flex-col items-stretch">
          <div className="relative aspect-square w-24 sm:w-full shrink-0">
            {/* Hilal thumbnail — always rendered so it stays cached */}
            <img
              src={artworkUrl}
              alt="Hilal Artwork"
              className={cn(
                "absolute inset-0 w-full h-full object-cover transition-opacity duration-150",
                khataniDraft && activeKhataniTab === "khatani" ? "opacity-0" : "opacity-100"
              )}
            />
            {/* Khatani thumbnail — rendered as soon as khataniDraft exists, hidden until tab active */}
            {khataniDraft && (
              <img
                src={khataniDraft.thumbnail || artworkUrl}
                alt="Khatani Artwork"
                className={cn(
                  "absolute inset-0 w-full h-full object-cover transition-opacity duration-150",
                  activeKhataniTab === "khatani" ? "opacity-100" : "opacity-0"
                )}
              />
            )}
          </div>
          <div className="flex-1 flex flex-col justify-center">
          {/* Edit button changes with active tab */}
          {khataniDraft ? (
            activeKhataniTab === "hilal" ? (
              <Button
                variant="ghost"
                className="w-full h-8 rounded-none border-t border-border/30 text-[10px] font-semibold text-green-800 hover:bg-green-700/10 hover:text-green-900 gap-1"
                onClick={() => setIsEditingMetadata(true)}
                disabled={isEditingMetadata || isBusy}
              >
                <Edit3 className="h-3 w-3" />
                Edit Hilal
              </Button>
            ) : (
              <Button
                variant="ghost"
                className="w-full h-8 rounded-none border-t border-border/30 text-[10px] font-semibold text-[#1e3a5f] hover:bg-[#1e3a5f]/10 hover:text-[#0b1b30] gap-1"
                onClick={() => setIsEditingMetadata(true)}
                disabled={isEditingMetadata || isBusy}
              >
                <Edit3 className="h-3 w-3" />
                Edit Khatani
              </Button>
            )
          ) : (
             <Button
              variant="ghost"
              className="w-full h-8 rounded-none border-t border-border/30 text-[10px] font-semibold text-blue-700 hover:bg-blue-600/10 hover:text-blue-800 gap-1"
              onClick={() => setIsEditingMetadata(true)}
              disabled={isEditingMetadata || isBusy}
            >
              <Edit3 className="h-3 w-3" />
              Edit Metadata
            </Button>
          )}
          </div>
        </div>

        {/* Edit form — switches based on active tab */}
        {isEditingMetadata ? (
          activeKhataniTab === "khatani" && khataniDraft ? (
            <MetadataEditForm
              draft={khataniDraft}
              onChange={setKhataniDraft as any}
              onSave={() => {
                const next = { ...khataniDraft, bitrate: khataniDraft.bitrate || DEFAULT_OUTPUT_BITRATE };
                setKhataniDraft(next);
                setSavedKhataniDraft(next);
                setIsEditingMetadata(false);
                toast.success("Khatani metadata updated");
              }}
              onCancel={() => {
                setKhataniDraft(savedKhataniDraft);
                setIsEditingMetadata(false);
              }}
            />
          ) : (
            <MetadataEditForm
              draft={draft}
              onChange={setDraft}
              onSave={() => {
                const nextDraft = { ...draft, bitrate: draft.bitrate || DEFAULT_OUTPUT_BITRATE };
                setDraft(nextDraft);
                setSavedDraft(nextDraft);
                setIsEditingMetadata(false);
                if (id !== undefined) {
                  onMetadataChange?.(id, nextDraft);
                }
                toast.success("Metadata updated");
              }}
              onCancel={() => {
                setDraft(savedDraft);
                setIsEditingMetadata(false);
              }}
            />
          )
        ) : (
          /* Show the active tab's metadata */
          <MetadataGrid
            draft={khataniDraft && activeKhataniTab === "khatani" ? khataniDraft : draft}
            className="min-w-0 flex-1"
          />
        )}
      </div>
    </>
  );
};
