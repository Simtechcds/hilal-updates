import { useCallback } from "react";
import { ClipboardList, CheckCircle2 } from "lucide-react";
import { AudioCard } from "@/components/dashboard/AudioCard";
import { ReviewCard } from "@/components/dashboard/ReviewCard";
import { EmptyStatePanel } from "@/components/dashboard/EmptyStatePanel";
import { getPendingEmptyStateDetail, getReviewEmptyStateDetail } from "@/lib/empty-state-messages";
import { reviewQueueItemFromDraft, type ReviewQueueItem } from "@/lib/queue-workflow";
import type { SourceScanSnapshot } from "@/lib/source-scan-snapshot";
import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";
import type { ReviewCardShortcutActions } from "@/hooks/use-review-keyboard-shortcuts";
import type { AudioItem, TabId } from "@/types/dashboard";
import type { PublishDestinationSettings } from "@/lib/publish-destinations";

interface DashboardQueuesProps {
  activeTab: TabId;
  showPending: boolean;
  showReview: boolean;
  pendingItems: AudioItem[];
  reviewItems: ReviewQueueItem[];
  queueSections: { key: string; visible: boolean; title: string; items: AudioItem[] }[];
  scanSnapshot: SourceScanSnapshot;
  automationSettings: { autoProcess: boolean };
  removePendingItem: (id: string | number) => void;
  handleSendToReviewFromPending: (id: string | number) => void;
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
  pendingItems,
  reviewItems,
  queueSections,
  scanSnapshot,
  automationSettings,
  removePendingItem,
  handleSendToReviewFromPending,
  focusedReviewIndex,
  publishDestinations,
  handleTogglePublishDestination,
  handlePrepareAudio,
  handlePublishPrepared,
  onBindShortcutActions,
  setReviewItems,
}: DashboardQueuesProps) => {
  if (!showPending && !showReview) {
    return null;
  }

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

  return (
    <div className="space-y-6">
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
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              {section.title}
            </h2>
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
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
              Awaiting approval ({reviewItems.length})
            </h2>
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
