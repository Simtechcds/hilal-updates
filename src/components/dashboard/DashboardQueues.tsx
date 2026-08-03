import { useState, useCallback, useMemo } from "react";
import { ClipboardList, CheckCircle2, Send, UploadCloud, Loader2, Layers } from "lucide-react";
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
  handlePublishPrepared: (id: string | number, metadata: PendingMetadataDraft, audioUrl?: string) => Promise<boolean>;
  onBindShortcutActions: (reviewCardId: string, actions: ReviewCardShortcutActions | null) => void;
  setReviewItems: React.Dispatch<React.SetStateAction<ReviewQueueItem[]>>;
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
}: DashboardQueuesProps) => {
  const [isPublishingAll, setIsPublishingAll] = useState(false);

  // Convert pendingItems to ReviewQueueItem format on the fly for unified Process view
  const convertedPendingItems = useMemo<ReviewQueueItem[]>(() => {
    return pendingItems.map((item) => {
      const draft = reviewMetadataFromDraft(buildMetadataFromAudioItem(item));
      return buildReviewQueueItem(item, draft, DEFAULT_OUTPUT_BITRATE);
    });
  }, [pendingItems]);

  // Combine reviewItems + unique converted pending items for unified Process view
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
      setReviewItems((prev) =>
        prev.filter((it) => String(it.id ?? it.title) !== String(id)),
      );
    },
    [setReviewItems],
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

            // Pause 5 seconds before processing the next item to allow Dropbox API buffers to settle
            if (readyReviewItems.indexOf(item) < readyReviewItems.length - 1) {
              toast.info("Pausing 5s for Dropbox API...", {
                description: "Waiting 5 seconds before uploading next file to prevent rate limits.",
                duration: 5000,
              });
              await new Promise((resolve) => setTimeout(resolve, 5000));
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

  const isProcessTabActive = activeTab === "process" || (showProcess && !showPending && !showReview);

  if (!showPending && !showReview && !isProcessTabActive) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Unified Process View */}
      {isProcessTabActive && (
        <section className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                Process queue ({allProcessItems.length})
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
              Shortcuts: <kbd className="rounded border border-border/60 bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">A</kbd> approve ·{" "}
              <kbd className="rounded border border-border/60 bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">R</kbd> reject ·{" "}
              <kbd className="rounded border border-border/60 bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">J</kbd>/
              <kbd className="rounded border border-border/60 bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">K</kbd> navigate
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
            allProcessItems.map((item, index) => {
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
                  />
                </div>
              );
            })
          )}
        </section>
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
              Shortcuts: <kbd className="rounded border border-border/60 bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">A</kbd> approve ·{" "}
              <kbd className="rounded border border-border/60 bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">R</kbd> reject ·{" "}
              <kbd className="rounded border border-border/60 bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">J</kbd>/
              <kbd className="rounded border border-border/60 bg-background/80 px-1.5 py-0.5 font-mono text-[10px]">K</kbd> navigate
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
                />
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};
