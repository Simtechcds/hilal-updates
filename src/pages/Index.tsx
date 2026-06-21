import { useCallback, useEffect, useMemo, useState } from "react";
import masjidBackground from "@/assets/masjid-exterior.png";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { Header } from "@/components/dashboard/Header";
import { AutomationControls } from "@/components/dashboard/AutomationControls";
import { AutomationStatusBar } from "@/components/dashboard/AutomationStatusBar";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { AudioCard } from "@/components/dashboard/AudioCard";
import { ReviewCard } from "@/components/dashboard/ReviewCard";
import { SourceMonitor } from "@/components/dashboard/SourceMonitor";
import { SettingsContent } from "@/components/dashboard/SettingsContent";
import { PublishedContent } from "@/components/dashboard/PublishedContent";
import { NotificationsContent } from "@/components/dashboard/NotificationsContent";
import { HelpContent } from "@/components/dashboard/HelpContent";
import { PAGE_TITLES, DEFAULT_NOTIFICATIONS } from "@/config/page-config";
import { usePendingItems } from "@/hooks/use-pending-items";
import { useSourceScanScheduler } from "@/hooks/use-source-scan-scheduler";
import {
  buildMetadataFromAudioItem,
  buildReviewQueueItem,
  isMetadataComplete,
  resolveAudioBitrate,
  reviewMetadataFromDraft,
  type ReviewQueueItem,
} from "@/lib/queue-workflow";
import { persistReviewQueue, readReviewQueue } from "@/lib/review-queue";
import { emptySourceScanSnapshot, type SourceScanSnapshot } from "@/lib/source-scan-snapshot";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/sonner";
import {
  defaultCloudDriveConfig,
  defaultPodcastFeedConfig,
  PUBLISH_CONFIG_STORAGE_KEYS,
  readStoredPublishConfig,
  type CloudDriveConfig,
  type PodcastFeedConfig,
} from "@/lib/publish-config";
import {
  defaultPublishDestinationSettings,
  PUBLISH_DESTINATIONS_EVENT,
  persistPublishDestinationSettings,
  readPublishDestinationSettings,
  type PublishDestinationSettings,
} from "@/lib/publish-destinations";
import {
  persistPublishHistory,
  readPublishHistory,
  type PublishRecord,
} from "@/lib/publish-history";
import {
  AUTOMATION_SETTINGS_EVENT,
  defaultAutomationSettings,
  persistAutomationSettings,
  readAutomationSettings,
  type AutomationSettings,
} from "@/lib/automation-settings";
import { getApiUrl } from "@/lib/api-client";
import { getPublishWorkerErrorMessage, readJsonSafely } from "@/lib/publish-worker";
import type { TabId, AudioItem } from "@/types/dashboard";

import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";

const Index = () => {
  const [activeTab, setActiveTab] = useState<TabId>("all");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { pendingItems, pendingItemIds, addPendingItems, removePendingItem } = usePendingItems();
  const [reviewItems, setReviewItems] = useState<ReviewQueueItem[]>(() => readReviewQueue());
  const [scanSnapshot, setScanSnapshot] = useState<SourceScanSnapshot>(emptySourceScanSnapshot);
  const [notificationItems, setNotificationItems] = useState(DEFAULT_NOTIFICATIONS);
  const [publishedItems, setPublishedItems] = useState<PublishRecord[]>([]);
  const [retryingPublishId, setRetryingPublishId] = useState<string | null>(null);
  const [automationSettings, setAutomationSettings] = useState<AutomationSettings>(
    defaultAutomationSettings,
  );
  const [publishDestinations, setPublishDestinations] = useState<PublishDestinationSettings>(
    defaultPublishDestinationSettings,
  );
  const [cloudDriveConfig, setCloudDriveConfig] = useState<CloudDriveConfig>(defaultCloudDriveConfig);
  const [podcastFeedConfig, setPodcastFeedConfig] = useState<PodcastFeedConfig>(defaultPodcastFeedConfig);

  const {
    registerRunScan,
    triggerScanNow,
    scanPaused,
    toggleScanPaused,
    nextScanAt,
  } = useSourceScanScheduler({
    scanInterval: automationSettings.scanInterval,
    isScanning: scanSnapshot.isScanning,
  });

  const handleScanSnapshotChange = useCallback((snapshot: SourceScanSnapshot) => {
    setScanSnapshot(snapshot);
  }, []);

  useEffect(() => {
    persistReviewQueue(reviewItems);
  }, [reviewItems]);

  useEffect(() => {
    setPublishDestinations(readPublishDestinationSettings());
    setCloudDriveConfig(readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive, defaultCloudDriveConfig));
    setPodcastFeedConfig(readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.podcastFeed, defaultPodcastFeedConfig));
    setPublishedItems(readPublishHistory());
    setAutomationSettings(readAutomationSettings());

    const syncPublishDestinations = () => {
      setPublishDestinations(readPublishDestinationSettings());
      setCloudDriveConfig(readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive, defaultCloudDriveConfig));
      setPodcastFeedConfig(readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.podcastFeed, defaultPodcastFeedConfig));
      setPublishedItems(readPublishHistory());
      setAutomationSettings(readAutomationSettings());
    };

    window.addEventListener(PUBLISH_DESTINATIONS_EVENT, syncPublishDestinations);
    window.addEventListener(AUTOMATION_SETTINGS_EVENT, syncPublishDestinations);
    window.addEventListener("storage", syncPublishDestinations);

    return () => {
      window.removeEventListener(PUBLISH_DESTINATIONS_EVENT, syncPublishDestinations);
      window.removeEventListener(AUTOMATION_SETTINGS_EVENT, syncPublishDestinations);
      window.removeEventListener("storage", syncPublishDestinations);
    };
  }, []);

  const handleApprovePublish = useCallback(
    async (id: number | string, metadata: PendingMetadataDraft, audioUrl?: string) => {
      const reviewId = String(id);

      if (!publishDestinations.cloudDriveEnabled && !publishDestinations.podcastEnabled) {
        toast.error("Publishing Disabled", {
          description: "Enable Cloud Drive or Podcast in Settings before publishing.",
          duration: 5000,
        });
        return false;
      }

      if (!audioUrl) {
        toast.error("Audio URL Missing", {
          description: "Cannot publish without a valid audio file. Please scan for real audio from configured sources.",
          duration: 6000,
        });
        return false;
      }

      const loadingToast = toast.loading("Publishing...", {
        description: `Preparing ${metadata.title} for publishing`,
      });

      try {
        const response = await fetch(getApiUrl("/api/local-publish"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reviewItemId: reviewId,
            metadata,
            audioUrl,
            destinations: publishDestinations,
            cloudDriveConfig,
            podcastFeedConfig,
          }),
        });

        const { payload, text } = await readJsonSafely(response);
        const typedPayload = payload as {
          ok?: boolean;
          error?: string;
          records?: PublishRecord[];
        } | null;

        if (!response.ok || !typedPayload?.ok || !typedPayload.records) {
          throw new Error(
            getPublishWorkerErrorMessage({
              response,
              text: typedPayload?.error || text,
              fallback: "Unable to complete local publishing.",
            }),
          );
        }

        setPublishedItems((prev) => {
          const updated = [...typedPayload.records, ...prev];
          persistPublishHistory(updated);
          return updated;
        });
        setReviewItems((prev) => prev.filter((item) => String(item.id ?? item.title) !== reviewId));

        const destinations = [
          publishDestinations.cloudDriveEnabled ? "Cloud Drive" : null,
          publishDestinations.podcastEnabled ? "Podcast" : null,
        ].filter(Boolean);

        toast.dismiss(loadingToast);
        toast.success("Published Successfully", {
          description: `${metadata.title} was published to ${destinations.join(" and ")}. Check the Published tab for details.`,
          duration: 6000,
        });
        return true;
      } catch (error) {
        toast.dismiss(loadingToast);
        const errorMsg = error instanceof Error ? error.message : "Unable to reach the local publish worker.";
        toast.error("Publish Failed", {
          description: `${metadata.title}: ${errorMsg}`,
          duration: 8000,
        });
        return false;
      }
    },
    [cloudDriveConfig, podcastFeedConfig, publishDestinations],
  );

  const enqueueReviewItem = useCallback(
    async (item: AudioItem, metadata: PendingMetadataDraft) => {
      const normalizedId = String(item.id);
      const bitrate = await resolveAudioBitrate(item.audioUrl, item.size, metadata.bitrate);
      const reviewItem = buildReviewQueueItem(item, reviewMetadataFromDraft(metadata), bitrate);

      let added = false;
      setReviewItems((prev) => {
        if (prev.some((entry) => String(entry.id) === normalizedId)) {
          return prev;
        }
        added = true;
        return [...prev, reviewItem];
      });

      return added;
    },
    [],
  );

  const handleSendToReviewFromPending = useCallback(
    async (id: number | string, metadata?: PendingMetadataDraft) => {
      const item = pendingItems.find((entry) => String(entry.id) === String(id));
      if (!item) return;

      const draft = reviewMetadataFromDraft(metadata ?? buildMetadataFromAudioItem(item));
      if (!isMetadataComplete(draft)) {
        toast.error("Complete required metadata", {
          description: "Title, speaker, and category are required before sending to review.",
        });
        return;
      }

      removePendingItem(id);
      const added = await enqueueReviewItem(item, draft);
      if (!added) {
        toast.info("Already in review", {
          description: `${draft.title} is already in the review queue.`,
        });
        return;
      }

      if (automationSettings.autoApprove) {
        await handleApprovePublish(item.id, draft, item.audioUrl);
        return;
      }

      toast.success("Ready for review", {
        description: `${draft.title} is ready to publish from the Review tab.`,
        duration: 4000,
      });
    },
    [
      pendingItems,
      removePendingItem,
      enqueueReviewItem,
      automationSettings.autoApprove,
      handleApprovePublish,
    ],
  );

  const handleSendToReviewFromSources = useCallback(
    async (items: AudioItem[]) => {
      if (items.length === 0) return;

      let reviewCount = 0;
      let pendingCount = 0;
      let publishedCount = 0;
      const pendingBatch: AudioItem[] = [];

      for (const item of items) {
        const draft = reviewMetadataFromDraft(buildMetadataFromAudioItem(item));

        if (!isMetadataComplete(draft)) {
          pendingBatch.push(item);
          continue;
        }

        const added = await enqueueReviewItem(item, draft);
        if (!added) {
          continue;
        }

        reviewCount += 1;

        if (automationSettings.autoApprove) {
          const published = await handleApprovePublish(item.id, draft, item.audioUrl);
          if (published) {
            publishedCount += 1;
          }
        }
      }

      if (pendingBatch.length > 0) {
        pendingCount = addPendingItems(pendingBatch);
      }

      if (publishedCount > 0) {
        toast.success("Published automatically", {
          description: `${publishedCount} recording${publishedCount === 1 ? "" : "s"} published from source selection.`,
        });
      } else if (reviewCount > 0) {
        toast.success("Sent to review", {
          description: `${reviewCount} recording${reviewCount === 1 ? "" : "s"} moved to the review queue.`,
        });
      }

      if (pendingCount > 0) {
        toast.info("Needs metadata", {
          description: `${pendingCount} recording${pendingCount === 1 ? "" : "s"} need title, speaker, or category before review.`,
        });
      }

      if (reviewCount === 0 && pendingCount === 0 && publishedCount === 0) {
        toast.info("Nothing new to queue", {
          description: "Selected items are already in the pipeline.",
        });
      }
    },
    [
      addPendingItems,
      enqueueReviewItem,
      automationSettings.autoApprove,
      handleApprovePublish,
    ],
  );

  useEffect(() => {
    if (!automationSettings.autoProcess || pendingItems.length === 0) {
      return;
    }

    pendingItems.forEach((item) => {
      const draft = reviewMetadataFromDraft(buildMetadataFromAudioItem(item));
      if (isMetadataComplete(draft)) {
        void handleSendToReviewFromPending(item.id, draft);
      }
    });
  }, [pendingItems, automationSettings.autoProcess, handleSendToReviewFromPending]);

  const queuedSourceItemIds = useMemo(
    () => [...pendingItemIds, ...reviewItems.map((item) => String(item.id))],
    [pendingItemIds, reviewItems],
  );
  
  const unreadNotifications = useMemo(
    () => notificationItems.filter(item => item.unread).length,
    [notificationItems],
  );
  const canApprovePublish = publishDestinations.cloudDriveEnabled || publishDestinations.podcastEnabled;

  const counts = useMemo(
    () => ({
      pending: pendingItems.length,
      review: reviewItems.length,
      published: publishedItems.length,
    }),
    [pendingItems.length, reviewItems.length, publishedItems.length],
  );
  const backupCount = useMemo(
    () => publishedItems.filter((item) => item.destination === "cloudDrive").length,
    [publishedItems],
  );
  const publishErrorCount = useMemo(
    () => publishedItems.filter((item) => item.status === "failed").length,
    [publishedItems],
  );

  const showDashboard = activeTab === "all" || activeTab === "dashboard";
  const showSources = activeTab === "sources" || activeTab === "sources-new" || activeTab === "sources-existing";
  const showPending = activeTab === "all" || activeTab === "pending";
  const showReview = activeTab === "all" || activeTab === "review";
  const showAutomation = activeTab === "automation";
  const showLogs = activeTab === "logs";
  const showNotifications = activeTab === "notifications";
  const showHelp = activeTab === "help";
  const showSettings = activeTab === "settings";
  const showPublished = activeTab === "published";
  const showAutomationIndicator =
    !showDashboard && !showAutomation && (activeTab === "pending" || activeTab === "review" || activeTab === "published");
  const pageTitle = activeTab === "all" ? "Dashboard" : PAGE_TITLES[activeTab];
  const queueSections = useMemo(
    () => [
      {
        key: "pending",
        visible: showPending && pendingItems.length > 0,
        title: `Needs Metadata (${pendingItems.length})`,
        items: pendingItems,
      },
    ],
    [pendingItems, showPending],
  );

  const handleDeletePublished = useCallback(async (item: PublishRecord) => {
    const matchesRecord = (record: PublishRecord) =>
      record.id === item.id ||
      (record.jobFilePath && item.jobFilePath && record.jobFilePath === item.jobFilePath) ||
      (record.resultFilePath && item.resultFilePath && record.resultFilePath === item.resultFilePath);

    setPublishedItems((prev) => {
      const updated = prev.filter((record) => !matchesRecord(record));
      persistPublishHistory(updated);
      return updated;
    });

    try {
      const response = await fetch(getApiUrl("/api/delete-published-record"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jobFilePath: item.jobFilePath,
          resultFilePath: item.resultFilePath,
        }),
      });

      const payload = (await response.json()) as {
        ok: boolean;
        error?: string;
      };

      if (!response.ok || !payload.ok) {
        throw new Error(payload.error || "Unable to delete the published record files.");
      }

      toast.success("Deleted", {
        description: `${item.title} removed from published records.`,
        duration: 4000,
      });
    } catch (error) {
      toast.success("Removed from Dashboard", {
        description: `${item.title} was removed, but local publish files could not be deleted.`,
        duration: 5000,
      });
    }
  }, []);

  const handleTogglePublishDestination = useCallback(
    (destination: keyof PublishDestinationSettings) => {
      setPublishDestinations((prev) => {
        const updated = { ...prev, [destination]: !prev[destination] };
        persistPublishDestinationSettings(updated);
        toast.success(destination === "podcastEnabled" ? "Captivate updated" : "Dropbox updated", {
          description: `${destination === "podcastEnabled" ? "Captivate" : "Dropbox"} is now ${updated[destination] ? "enabled" : "disabled"}.`,
          duration: 3000,
        });
        return updated;
      });
    },
    [],
  );

  const handleAutomationSettingsChange = useCallback((settings: AutomationSettings) => {
    setAutomationSettings(settings);
    persistAutomationSettings(settings);
  }, []);

  const handleRetryPublish = useCallback(
    async (item: PublishRecord) => {
      setRetryingPublishId(item.id);

      setPublishedItems((prev) => {
        const updated = prev.map((record) =>
          record.id === item.id
            ? { ...record, status: "queued" as const, errorMessage: undefined }
            : record,
        );
        persistPublishHistory(updated);
        return updated;
      });

      const loadingToast = toast.loading("Retrying Publish...", {
        description: `Attempting to republish ${item.title}`,
      });

      try {
        const response = await fetch(getApiUrl("/api/local-publish"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reviewItemId: item.reviewItemId,
            metadata: {
              title: item.title,
              speaker: item.speaker,
              category: item.category,
              album: item.album,
              year: item.year,
              genre: item.genre,
              notes: "",
              thumbnail: item.thumbnail,
            },
            audioUrl: item.audioUrl,
            destinations: {
              cloudDriveEnabled: item.destination === "cloudDrive",
              podcastEnabled: item.destination === "podcast",
            },
            cloudDriveConfig,
            podcastFeedConfig,
          }),
        });

        const { payload, text } = await readJsonSafely(response);
        const typedPayload = payload as {
          ok?: boolean;
          error?: string;
          records?: PublishRecord[];
        } | null;

        if (!response.ok || !typedPayload?.ok || !typedPayload.records?.length) {
          throw new Error(
            getPublishWorkerErrorMessage({
              response,
              text: typedPayload?.error || text,
              fallback: "Unable to retry publishing.",
            }),
          );
        }

        const replacement =
          typedPayload.records.find((record) => record.destination === item.destination) ??
          typedPayload.records[0];

        setPublishedItems((prev) => {
          const updated = prev.map((record) => (record.id === item.id ? replacement : record));
          persistPublishHistory(updated);
          return updated;
        });

        toast.dismiss(loadingToast);
        
        const destName = item.destination === "cloudDrive" ? "Cloud Drive" : "Podcast";
        toast.success("Retry Successful", {
          description: `${item.title} was successfully republished to ${destName}.`,
          duration: 5000,
        });
      } catch (error) {
        setPublishedItems((prev) => {
          const updated = prev.map((record) =>
            record.id === item.id
              ? {
                  ...record,
                  status: "failed" as const,
                  errorMessage: error instanceof Error ? error.message : "Retry failed.",
                }
              : record,
          );
          persistPublishHistory(updated);
          return updated;
        });

        toast.dismiss(loadingToast);
        
        const errorMsg = error instanceof Error ? error.message : "Unable to retry publishing.";
        toast.error("Retry Failed", {
          description: `${item.title}: ${errorMsg}`,
          duration: 8000,
        });
      } finally {
        setRetryingPublishId(null);
      }
    },
    [cloudDriveConfig, podcastFeedConfig],
  );
  const clearAllNotifications = useCallback(() => {
    setNotificationItems([]);
  }, []);

  return (
    <div className="min-h-screen relative">
      {/* Background Image */}
      <div 
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: `url(${masjidBackground})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
        }}
      >
        <div className="absolute inset-0 bg-background/15" />
      </div>
      {/* Sidebar */}
      <Sidebar 
        activeTab={activeTab} 
        onTabChange={(tab) => setActiveTab(tab as TabId)} 
        counts={counts}
        sourceBadges={{
          newSources: scanSnapshot.newSourceCount,
          existingSources: scanSnapshot.csvItemCount + scanSnapshot.rssItemCount,
        }}
        collapsed={sidebarCollapsed}
        onCollapsedChange={setSidebarCollapsed}
        notificationCount={unreadNotifications}
      />

      {/* Main Content */}
      <main className={`min-h-screen transition-all duration-300 relative z-10 ${sidebarCollapsed ? 'md:ml-[72px]' : 'md:ml-64'}`}>
        <div className="p-4 md:p-6 lg:p-8 max-w-6xl">
          {/* Header */}
          <Header 
            title={pageTitle}
            subtitle="Manage and process audio files for podcast distribution"
            notificationCount={unreadNotifications}
            onNotificationsClick={() => setActiveTab("notifications")}
          />

          {/* Dashboard view - automation + pipeline + sources */}
          {showDashboard && (
            <div className="mb-6 md:mb-8">
              <DashboardView
                counts={{
                  pending: counts.pending,
                  review: counts.review,
                  published: counts.published,
                  dropbox: backupCount,
                  errors: publishErrorCount,
                }}
                automationSettings={automationSettings}
                onAutomationChange={handleAutomationSettingsChange}
                scanResults={scanSnapshot.scanResults}
                existingMatchCounts={scanSnapshot.existingMatchCounts}
                lastScanLabel={scanSnapshot.lastScanLabel}
                csvItemCount={scanSnapshot.csvItemCount}
                rssItemCount={scanSnapshot.rssItemCount}
                enabledRssFeedCount={scanSnapshot.enabledRssFeedCount}
                showSources={activeTab === "dashboard"}
                onTabChange={(tab) => setActiveTab(tab as TabId)}
              />
            </div>
          )}

          {showAutomationIndicator && !showDashboard && (
            <div className="mb-5 md:mb-6">
              <AutomationStatusBar settings={automationSettings} />
            </div>
          )}

          <div className={cn("mb-6 md:mb-7", !showSources && "hidden")}>
            <SourceMonitor
              onSendToReview={handleSendToReviewFromSources}
              queuedItemIds={queuedSourceItemIds}
              sourceView={activeTab === "sources-existing" ? "existing" : "new"}
              onScanSnapshotChange={handleScanSnapshotChange}
              onRegisterRunScan={registerRunScan}
            />
          </div>

          {showAutomation && (
            <div className="mb-6 md:mb-7">
              <AutomationControls
                settings={automationSettings}
                onChange={handleAutomationSettingsChange}
                onScanNow={() => void triggerScanNow()}
                onTogglePause={toggleScanPaused}
                onOpenLogs={() => setActiveTab("logs")}
                isScanning={scanSnapshot.isScanning}
                scanPaused={scanPaused}
                nextScanAt={nextScanAt}
              />
            </div>
          )}

          {showLogs && (
            <div className="mb-6 md:mb-7">
              <div className="glass-card">
                <h2 className="font-semibold text-foreground mb-2">Activity Logs</h2>
                <p className="text-sm text-muted-foreground">Publish and scan activity logs will appear here.</p>
              </div>
            </div>
          )}

          {/* Settings Content */}
          {showSettings && (
            <div className="mb-6 md:mb-7">
              <SettingsContent />
            </div>
          )}

          {/* Published Content */}
          {showPublished && (
            <div className="mb-6 md:mb-7">
              <PublishedContent
                items={publishedItems}
                retryingItemId={retryingPublishId}
                onRetryPublish={handleRetryPublish}
                onDeletePublished={handleDeletePublished}
              />
            </div>
          )}

          {showNotifications && (
            <div className="mb-6 md:mb-7">
              <NotificationsContent
                items={notificationItems}
                onClearAll={clearAllNotifications}
              />
            </div>
          )}

          {showHelp && (
            <div className="mb-6 md:mb-7">
              <HelpContent />
            </div>
          )}

          {/* Audio Queues */}
          <div className="space-y-6">
            {queueSections.map((section) => (
              section.visible && (
                <section key={section.key} className="space-y-4">
                  <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                    {section.title}
                  </h2>
                  <div className="space-y-3">
                    {section.items.map((item) => (
                      <AudioCard
                        key={item.id}
                        id={item.id}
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

            {/* Review Queue */}
            {showReview && reviewItems.length > 0 && (
              <section className="space-y-4">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  Awaiting Review ({reviewItems.length})
                </h2>
                {reviewItems.map((item) => (
                  <ReviewCard
                    key={String(item.id ?? item.title)}
                    {...item}
                    canApprovePublish={canApprovePublish}
                    publishDestinations={publishDestinations}
                    onToggleDestination={handleTogglePublishDestination}
                    onApprovePublish={handleApprovePublish}
                    onReject={(id) => {
                      setReviewItems((prev) => prev.filter((it) => String(it.id ?? it.title) !== String(id)));
                    }}
                  />
                ))}
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Index;
