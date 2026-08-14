import { useState, useCallback, useMemo, useEffect } from "react";
import { ClipboardList, CheckCircle2, Send, UploadCloud, Loader2, Layers, CheckSquare, Square, Trash2, UserCheck, FolderCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { AudioCard } from "@/components/dashboard/AudioCard";
import { ReviewCard } from "@/components/dashboard/ReviewCard";
import { EmptyStatePanel } from "@/components/dashboard/EmptyStatePanel";
import { getPendingEmptyStateDetail, getReviewEmptyStateDetail } from "@/lib/empty-state-messages";
import { buildMetadataFromAudioItem, buildReviewQueueItem, DEFAULT_OUTPUT_BITRATE, isMetadataComplete, reviewQueueItemFromDraft, reviewMetadataFromDraft, type ReviewQueueItem } from "@/lib/queue-workflow";
import type { SourceScanSnapshot } from "@/lib/source-scan-snapshot";
import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";
import type { ReviewCardShortcutActions } from "@/hooks/use-review-keyboard-shortcuts";
import type { AudioItem, TabId } from "@/types/dashboard";
import type { PublishDestinationSettings } from "@/lib/publish-destinations";
import { rememberCustomSpeaker, rememberCustomCategory } from "@/lib/speaker-memory";

interface DashboardQueuesProps {
  activeTab: TabId;
  showPending: boolean;
  showReview: boolean;
  showProcess?: boolean;
  pendingItems: AudioItem[];
  reviewItems: ReviewQueueItem[];
  queueSections: { key: string; visible: boolean; title: string; items: AudioItem[] }[];
  scanSnapshot: SourceScanSnapshot;
  automationSettings: { autoProcess: boolean };
  removePendingItem: (id: string | number) => void;
  handleSendToReviewFromPending: (id: string | number) => void;
  handleSendAllReadyFromPending?: () => Promise<void>;
  focusedReviewIndex: number;
  publishDestinations: PublishDestinationSettings;
  handleTogglePublishDestination: (dest: "podcastEnabled" | "cloudDriveEnabled") => void;
  handlePrepareAudio: (id: string | number, metadata: PendingMetadataDraft, audioUrl?: string) => Promise<Blob | null>;
  handlePublishPrepared: (
    id: string | number,
    metadata: PendingMetadataDraft,
    audioUrl?: string,
    options?: { keepInReview?: boolean },
  ) => Promise<boolean>;
  onBindShortcutActions: (reviewCardId: string, actions: ReviewCardShortcutActions | null) => void;
  setReviewItems: React.Dispatch<React.SetStateAction<ReviewQueueItem[]>>;
  onAfterPublish?: () => void;
}

export const DashboardQueues = ({
  activeTab,
  showPending,
  showReview,
  showProcess = false,
  pendingItems,
  reviewItems,
  queueSections,
  scanSnapshot,
  automationSettings,
  removePendingItem,
  handleSendToReviewFromPending,
  handleSendAllReadyFromPending,
  focusedReviewIndex,
  publishDestinations,
  handleTogglePublishDestination,
  handlePrepareAudio,
  handlePublishPrepared,
  onBindShortcutActions,
  setReviewItems,
  onAfterPublish,
}: DashboardQueuesProps) => {
  const [isPublishingAll, setIsPublishingAll] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Convert pendingItems to ReviewQueueItem format on the fly for unified Process view
  const convertedPendingItems = useMemo<ReviewQueueItem[]>(() => {
    return pendingItems.map((item) => {
      const draft = reviewMetadataFromDraft(buildMetadataFromAudioItem(item));
      return buildReviewQueueItem(item, draft, DEFAULT_OUTPUT_BITRATE);
    });
  }, [pendingItems]);

  // Process shows everything already in the queue (Approve + Tagging).
  // Do NOT hide cards by scan "duplicate" matches — once an item is queued it is
  // rematched as pipeline/CSV duplicate, which emptied the list while the sidebar
  // still counted pending + review.
  const allProcessItems = useMemo<ReviewQueueItem[]>(() => {
    const existingIds = new Set(reviewItems.map((r) => String(r.id ?? r.title)));
    const uniquePending = convertedPendingItems.filter(
      (p) => !existingIds.has(String(p.id ?? p.title)),
    );
    return [...reviewItems, ...uniquePending];
  }, [reviewItems, convertedPendingItems]);

  // Stable callbacks so memo(ReviewCard) is not broken by new function references
  const handleMetadataChange = useCallback(
    (reviewId: string | number, metadata: PendingMetadataDraft) => {
      setReviewItems((prev) =>
        prev.map((it) =>
          String(it.id ?? it.title) === String(reviewId)
            ? reviewQueueItemFromDraft(it, metadata)
            : it,
        ),
      );
    },
    [setReviewItems],
  );

  const handleRejectReviewItem = useCallback(
    (id: string | number) => {
      const sid = String(id);
      setReviewItems((prev) =>
        prev.filter((it) => String(it.id ?? it.title) !== sid),
      );
      // Process also shows Tagging (pending) cards — clear those too so the
      // queue doesn't look stuck after publish/reject.
      removePendingItem(id);
      const baseId = sid.includes(":") ? sid.slice(sid.indexOf(":") + 1) : sid;
      if (baseId !== sid) {
        removePendingItem(baseId);
      }
    },
    [removePendingItem, setReviewItems],
  );

  // Count ready items in Pending
  const readyPendingCount = useMemo(() => {
    return pendingItems.filter((item) => {
      const draft = buildMetadataFromAudioItem(item);
      return isMetadataComplete(draft);
    }).length;
  }, [pendingItems]);

  // Count ready items in Review (Approve) / Process
  const readyReviewItems = useMemo(() => {
    const targetItems = (activeTab === "process" || showProcess) ? allProcessItems : reviewItems;
    return targetItems.filter((item) =>
      isMetadataComplete({
        title: item.title,
        speaker: item.artist,
        category: item.category || item.album || "",
        album: item.album || item.category || "",
        year: item.year,
        genre: item.genre,
        bitrate: item.bitrate || "64kbps",
      }),
    );
  }, [reviewItems, allProcessItems, activeTab, showProcess]);

  const handlePublishAllReady = async () => {
    if (readyReviewItems.length === 0) return;
    setIsPublishingAll(true);
    toast.info("Starting Bulk Publish", {
      description: `Processing & publishing ${readyReviewItems.length} ready recording${readyReviewItems.length === 1 ? "" : "s"}...`,
    });

    try {
      let publishedCount = 0;
      for (const item of readyReviewItems) {
        const itemId = item.id ?? item.title;
        const draft: PendingMetadataDraft = {
          title: item.title,
          speaker: item.artist,
          category: item.category || item.album || "Miscellaneous",
          album: item.album || item.category || "Miscellaneous",
          year: item.year,
          genre: item.genre,
          bitrate: item.bitrate || "64kbps",
          thumbnail: item.thumbnail,
        };

        const preparedBlob = await handlePrepareAudio(itemId, draft, item.audioUrl);
        if (preparedBlob) {
          const success = await handlePublishPrepared(itemId, draft, item.audioUrl);
          if (success) {
            publishedCount += 1;
            setReviewItems((prev) => prev.filter((it) => (it.id ?? it.title) !== itemId));

            // Pause before the next card so Dropbox/Captivate/Sheets can settle.
            if (readyReviewItems.indexOf(item) < readyReviewItems.length - 1) {
              const gapMs = 8_000;
              toast.info("Pausing 8s before next publish…", {
                description: "Waiting so Dropbox and Captivate can finish the previous upload.",
                duration: gapMs,
              });
              await new Promise((resolve) => setTimeout(resolve, gapMs));
            }
          }
        }
      }

      if (publishedCount > 0) {
        toast.success("Bulk Publish Complete!", {
          description: `${publishedCount} episode${publishedCount === 1 ? "" : "s"} published to Captivate & Dropbox.`,
        });
      }
    } finally {
      setIsPublishingAll(false);
    }
  };

  const toggleSelectCard = useCallback((cardId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) {
        next.delete(cardId);
      } else {
        next.add(cardId);
      }
      return next;
    });
  }, []);

  const toggleSelectAllProcess = useCallback(() => {
    if (selectedIds.size >= allProcessItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(allProcessItems.map((it) => String(it.id ?? it.title))));
    }
  }, [allProcessItems, selectedIds.size]);

  // Global keyboard shortcuts for Process tab: Ctrl+A / Cmd+A to select all, Esc to clear
  useEffect(() => {
    if (activeTab !== "process" && !showProcess) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        toggleSelectAllProcess();
      } else if (e.key === "Escape" && selectedIds.size > 0) {
        e.preventDefault();
        setSelectedIds(new Set());
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTab, showProcess, toggleSelectAllProcess, selectedIds.size]);

  const handleBulkSetSpeaker = useCallback(() => {
    if (selectedIds.size === 0) return;
    const input = window.prompt("Enter speaker name for selected items:", "Mufti Yusuf Desai");
    if (!input || !input.trim()) return;
    const speaker = input.trim();
    rememberCustomSpeaker(speaker);

    setReviewItems((prev) =>
      prev.map((it) => {
        const key = String(it.id ?? it.title);
        return selectedIds.has(key) ? { ...it, artist: speaker } : it;
      }),
    );
    toast.success("Bulk Speaker Updated", {
      description: `Set speaker to "${speaker}" for ${selectedIds.size} item(s).`,
    });
  }, [selectedIds, setReviewItems]);

  const handleBulkSetCategory = useCallback(() => {
    if (selectedIds.size === 0) return;
    const input = window.prompt("Enter category name for selected items:", "Morning");
    if (!input || !input.trim()) return;
    const category = input.trim();
    rememberCustomCategory(category);

    setReviewItems((prev) =>
      prev.map((it) => {
        const key = String(it.id ?? it.title);
        return selectedIds.has(key) ? { ...it, category, album: category } : it;
      }),
    );
    toast.success("Bulk Category Updated", {
      description: `Set category to "${category}" for ${selectedIds.size} item(s).`,
    });
  }, [selectedIds, setReviewItems]);

  const handleBulkReject = useCallback(() => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    setReviewItems((prev) => prev.filter((it) => !selectedIds.has(String(it.id ?? it.title))));
    setSelectedIds(new Set());
    toast.error("Bulk Rejected", {
      description: `Removed ${count} item(s) from the process queue.`,
    });
  }, [selectedIds, setReviewItems]);

  const isProcessTabActive = activeTab === "process" || (showProcess && !showPending && !showReview);

  if (!showPending && !showReview && !isProcessTabActive) {
    return null;
  }

  return (
    <div className="space-y-6 relative pb-12">
      {/* Unified Process View */}
      {isProcessTabActive && (
        <section className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                Process queue ({allProcessItems.length})
              </h2>
              {allProcessItems.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={toggleSelectAllProcess}
                  className="h-8 gap-1 text-xs font-semibold rounded-xl"
                >
                  {selectedIds.size >= allProcessItems.length ? (
                    <CheckSquare className="w-3.5 h-3.5 text-primary" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-muted-foreground" />
                  )}
                  {selectedIds.size >= allProcessItems.length ? "Deselect All" : "Select All"}
                </Button>
              )}
              {readyReviewItems.length > 0 && (
                <Button
                  size="sm"
                  disabled={isPublishingAll}
                  onClick={() => void handlePublishAllReady()}
                  className="h-8 gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs rounded-xl shadow-md shadow-primary/20 px-3"
                >
                  {isPublishingAll ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="w-3.5 h-3.5" />
                  )}
                  {isPublishingAll ? "Publishing All..." : `Publish All Ready (${readyReviewItems.length})`}
                </Button>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Shortcuts: <kbd className="rounded border border-border/60 bg-white/75 px-1.5 py-0.5 font-mono text-[10px]">A</kbd> approve ·{" "}
              <kbd className="rounded border border-border/60 bg-white/75 px-1.5 py-0.5 font-mono text-[10px]">R</kbd> reject ·{" "}
              <kbd className="rounded border border-border/60 bg-white/75 px-1.5 py-0.5 font-mono text-[10px]">J</kbd>/
              <kbd className="rounded border border-border/60 bg-white/75 px-1.5 py-0.5 font-mono text-[10px]">K</kbd> navigate
            </p>
          </div>

          {allProcessItems.length === 0 ? (
            <EmptyStatePanel
              icon={Layers}
              title="No audio in process queue"
              description="Import audio from sources or drop files to process and publish."
              detail={getReviewEmptyStateDetail(scanSnapshot)}
            />
          ) : (
            allProcessItems.map((item) => {
              const reviewCardId = String(item.id ?? item.title);
              const isSelected = selectedIds.has(reviewCardId);
              return (
                <div key={reviewCardId} id={`review-card-${reviewCardId}`} className="relative group">
                  <button
                    type="button"
                    onClick={() => toggleSelectCard(reviewCardId)}
                    className="absolute left-3 top-3 z-30 flex items-center justify-center p-1 rounded-lg bg-white/75 border border-border/60 hover:bg-white/75 transition-colors"
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-primary" />
                    ) : (
                      <Square className="w-4 h-4 text-muted-foreground opacity-60 group-hover:opacity-100" />
                    )}
                  </button>
                  <div className={isSelected ? "pl-7" : undefined}>
                    <ReviewCard
                      {...item}
                      id={reviewCardId}
                      focused={false}
                      publishDestinations={publishDestinations}
                      onToggleDestination={handleTogglePublishDestination}
                      onPrepareAudio={handlePrepareAudio}
                      onPublishPrepared={handlePublishPrepared}
                      onBindShortcutActions={(actions) => onBindShortcutActions(reviewCardId, actions)}
                      onMetadataChange={handleMetadataChange}
                      onReject={handleRejectReviewItem}
                      onAfterPublish={onAfterPublish}
                    />
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* Floating Batch Action Bar */}
      {selectedIds.size > 0 && isProcessTabActive && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-2xl border-2 border-primary/40 bg-white/75 p-2.5 shadow-2xl backdrop-blur-2xl animate-in fade-in slide-in-from-bottom-5">
          <span className="px-3 text-xs font-bold text-primary">
            {selectedIds.size} selected
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={handleBulkSetSpeaker}
            className="h-8 gap-1.5 text-xs font-semibold rounded-xl"
          >
            <UserCheck className="w-3.5 h-3.5" />
            Set Speaker
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleBulkSetCategory}
            className="h-8 gap-1.5 text-xs font-semibold rounded-xl"
          >
            <FolderCheck className="w-3.5 h-3.5" />
            Set Category
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={handleBulkReject}
            className="h-8 gap-1.5 text-xs font-semibold rounded-xl"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Reject ({selectedIds.size})
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSelectedIds(new Set())}
            className="h-8 w-8 p-0 rounded-xl"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      )}
      {activeTab === "pending" && pendingItems.length === 0 && (
        <EmptyStatePanel
          icon={ClipboardList}
          title="No audio waiting to be tagged"
          description="Items sent from sources for tagging appear here."
          detail={getPendingEmptyStateDetail(scanSnapshot)}
        />
      )}

      {activeTab === "review" && reviewItems.length === 0 && (
        <EmptyStatePanel
          icon={CheckCircle2}
          title="Nothing awaiting approval"
          description="Tagged audio ready for review and publishing appears here."
          detail={getReviewEmptyStateDetail(scanSnapshot)}
        />
      )}

      {queueSections.map((section) => (
        section.visible && (
          <section key={section.key} className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                {section.title}
              </h2>
              {readyPendingCount > 0 && handleSendAllReadyFromPending && (
                <Button
                  size="sm"
                  onClick={() => void handleSendAllReadyFromPending()}
                  className="h-8 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl shadow-sm shadow-emerald-600/20 px-3"
                >
                  <Send className="w-3.5 h-3.5" />
                  Send All Ready to Approve ({readyPendingCount})
                </Button>
              )}
            </div>
            <div className="space-y-3">
              {section.items.map((item) => (
                <AudioCard
                  key={item.id ?? item.title}
                  id={item.id ?? item.title}
                  title={item.title}
                  source={item.source}
                  duration={item.duration}
                  size={item.size}
                  detectedTime={item.detectedTime}
                  audioUrl={item.audioUrl}
                  autoProcess={automationSettings.autoProcess}
                  onIgnore={removePendingItem}
                  onProcess={handleSendToReviewFromPending}
                />
              ))}
            </div>
          </section>
        )
      ))}

      {/* Approve queue */}
      {showReview && reviewItems.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                Awaiting approval ({reviewItems.length})
              </h2>
              {readyReviewItems.length > 0 && (
                <Button
                  size="sm"
                  disabled={isPublishingAll}
                  onClick={() => void handlePublishAllReady()}
                  className="h-8 gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs rounded-xl shadow-md shadow-primary/20 px-3"
                >
                  {isPublishingAll ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="w-3.5 h-3.5" />
                  )}
                  {isPublishingAll ? "Publishing All..." : `Publish All Ready (${readyReviewItems.length})`}
                </Button>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Shortcuts: <kbd className="rounded border border-border/60 bg-white/75 px-1.5 py-0.5 font-mono text-[10px]">A</kbd> approve ·{" "}
              <kbd className="rounded border border-border/60 bg-white/75 px-1.5 py-0.5 font-mono text-[10px]">R</kbd> reject ·{" "}
              <kbd className="rounded border border-border/60 bg-white/75 px-1.5 py-0.5 font-mono text-[10px]">J</kbd>/
              <kbd className="rounded border border-border/60 bg-white/75 px-1.5 py-0.5 font-mono text-[10px]">K</kbd> navigate
            </p>
          </div>
          {reviewItems.map((item, index) => {
            const reviewCardId = String(item.id ?? item.title);
            return (
              <div key={reviewCardId} id={`review-card-${reviewCardId}`}>
                <ReviewCard
                  {...item}
                  id={reviewCardId}
                  focused={index === focusedReviewIndex}
                  publishDestinations={publishDestinations}
                  onToggleDestination={handleTogglePublishDestination}
                  onPrepareAudio={handlePrepareAudio}
                  onPublishPrepared={handlePublishPrepared}
                  onBindShortcutActions={(actions) => onBindShortcutActions(reviewCardId, actions)}
                  onMetadataChange={handleMetadataChange}
                  onReject={handleRejectReviewItem}
                  onAfterPublish={onAfterPublish}
                />
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};
