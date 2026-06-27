import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ClipboardList, CheckCircle2 } from "lucide-react";
import masjidBackground from "@/assets/masjid-exterior.webp";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { Header } from "@/components/dashboard/Header";
import { AutomationControls } from "@/components/dashboard/AutomationControls";
import { AutomationStatusBar } from "@/components/dashboard/AutomationStatusBar";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { AudioCard } from "@/components/dashboard/AudioCard";
import { ReviewCard } from "@/components/dashboard/ReviewCard";
import { EmptyStatePanel } from "@/components/dashboard/EmptyStatePanel";
import { PAGE_TITLES } from "@/config/page-config";
import { useDashboardSettings } from "@/hooks/use-dashboard-settings";
import { usePendingItems } from "@/hooks/use-pending-items";
import { usePublishHandlers } from "@/hooks/use-publish-handlers";
import { useQueueHandlers } from "@/hooks/use-queue-handlers";
import { useScanActivityLog } from "@/hooks/use-scan-activity-log";
import { useSourceScanScheduler } from "@/hooks/use-source-scan-scheduler";
import {
  useReviewKeyboardShortcuts,
  type ReviewCardShortcutActions,
} from "@/hooks/use-review-keyboard-shortcuts";
import { useConfiguredSourceScan } from "@/components/dashboard/source-monitor/hooks/use-configured-source-scan";
import { useAppActivity } from "@/hooks/use-app-activity";
import {
  readCachedExistingAudioFeeds,
  readCachedExistingAudioResults,
} from "@/lib/source-scan-cache";
import {
  buildSourceScanSnapshot,
  readCachedSourceScanSnapshot,
  type SourceScanSnapshot,
} from "@/lib/source-scan-snapshot";
import { getPendingEmptyStateDetail, getReviewEmptyStateDetail } from "@/lib/empty-state-messages";
import { reviewQueueItemFromDraft } from "@/lib/queue-workflow";
import type { TabId } from "@/types/dashboard";

const SettingsContent = lazy(() =>
  import("@/components/dashboard/SettingsContent").then((module) => ({
    default: module.SettingsContent,
  })),
);
const PublishedContent = lazy(() =>
  import("@/components/dashboard/PublishedContent").then((module) => ({
    default: module.PublishedContent,
  })),
);
const HelpContent = lazy(() =>
  import("@/components/dashboard/HelpContent").then((module) => ({
    default: module.HelpContent,
  })),
);
const LogsContent = lazy(() =>
  import("@/components/dashboard/LogsContent").then((module) => ({
    default: module.LogsContent,
  })),
);
const NotificationsContent = lazy(() =>
  import("@/components/dashboard/NotificationsContent").then((module) => ({
    default: module.NotificationsContent,
  })),
);
const SourceMonitor = lazy(() =>
  import("@/components/dashboard/SourceMonitor").then((module) => ({
    default: module.SourceMonitor,
  })),
);

const TabLoadingFallback = () => (
  <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
    Loading…
  </div>
);

const Index = () => {
  const [activeTab, setActiveTab] = useState<TabId>("all");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [focusedReviewIndex, setFocusedReviewIndex] = useState(0);
  const reviewShortcutActionsRef = useRef<Map<string, ReviewCardShortcutActions>>(new Map());
  const { pendingItems, pendingItemIds, addPendingItems, removePendingItem } = usePendingItems();
  const [scanSnapshot, setScanSnapshot] = useState<SourceScanSnapshot>(readCachedSourceScanSnapshot);
  const {
    activityLogs,
    notifications,
    recordActivity,
    markAllNotificationsRead,
    clearAllNotifications,
    clearActivityLogs,
  } = useAppActivity();

  const {
    reviewItems,
    setReviewItems,
    publishedItems,
    setPublishedItems,
    automationSettings,
    publishDestinations,
    setPublishDestinations,
    cloudDriveConfig,
    podcastFeedConfig,
    handleAutomationSettingsChange,
    persistPublishHistory,
    persistPublishDestinationSettings,
  } = useDashboardSettings();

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

  const configuredScan = useConfiguredSourceScan({ onRegisterRunScan: registerRunScan });

  const handleScanSnapshotChange = useCallback((snapshot: SourceScanSnapshot) => {
    setScanSnapshot(snapshot);
  }, []);

  useScanActivityLog({ scanSnapshot, recordActivity });

  const {
    retryingPublishId,
    handlePrepareAudio,
    handlePublishPrepared,
    handleProcess,
    handleRetryPublish,
    handleDeletePublished,
    handleTogglePublishDestination,
  } = usePublishHandlers({
    publishDestinations,
    cloudDriveConfig,
    podcastFeedConfig,
    setPublishedItems,
    setReviewItems,
    persistPublishHistory,
    persistPublishDestinationSettings,
    setPublishDestinations,
    recordActivity,
  });

  const handleNavigateToAllStages = useCallback(() => {
    setActiveTab("all");
  }, []);

  const { handleSendToReviewFromPending, handleSendToReviewFromSources } = useQueueHandlers({
    pendingItems,
    removePendingItem,
    addPendingItems,
    setReviewItems,
    autoApprove: automationSettings.autoApprove,
    autoProcess: automationSettings.autoProcess,
    handleProcess,
    recordActivity,
    onAfterQueueFromSources: handleNavigateToAllStages,
  });

  const queuedSourceItemIds = useMemo(
    () => [...pendingItemIds, ...reviewItems.map((item) => String(item.id))],
    [pendingItemIds, reviewItems],
  );

  const unreadNotifications = useMemo(
    () => notifications.filter((item) => item.unread).length,
    [notifications],
  );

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
  const showSources =
    activeTab === "sources" ||
    activeTab === "sources-new" ||
    activeTab === "sources-review" ||
    activeTab === "sources-existing";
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
  const pageTitle = activeTab === "all" ? "All Stages" : PAGE_TITLES[activeTab];

  useEffect(() => {
    if (showSources) {
      return;
    }

    setScanSnapshot(
      buildSourceScanSnapshot({
        scanResults: configuredScan.scanResults,
        existingAudioResults: readCachedExistingAudioResults(),
        existingAudioFeeds: readCachedExistingAudioFeeds(),
        lastScanLabel: configuredScan.lastScanLabel,
        isScanning: configuredScan.isScanning,
        lastScanError: configuredScan.scanError,
        queuedItemIds: queuedSourceItemIds,
      }),
    );
  }, [
    showSources,
    configuredScan.scanResults,
    configuredScan.lastScanLabel,
    configuredScan.isScanning,
    configuredScan.scanError,
    queuedSourceItemIds,
  ]);

  const queueSections = useMemo(() => {
    if (!showPending || pendingItems.length === 0) return [];

    const groups = pendingItems.reduce((acc, item) => {
      const key = item.source || "Other";
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    }, {} as Record<string, typeof pendingItems>);

    return Object.entries(groups)
      .sort((a, b) => {
        if (a[0] === "Other") return 1;
        if (b[0] === "Other") return -1;
        return a[0].localeCompare(b[0]);
      })
      .map(([key, items]) => ({
        key: `pending-${key}`,
        visible: true,
        title: `${key} (${items.length})`,
        items,
      }));
  }, [pendingItems, showPending]);

  useEffect(() => {
    if (reviewItems.length === 0) {
      setFocusedReviewIndex(0);
      return;
    }

    setFocusedReviewIndex((current) => Math.min(current, reviewItems.length - 1));
  }, [reviewItems.length]);

  const getReviewShortcutActions = useCallback(() => {
    const item = reviewItems[focusedReviewIndex];
    if (!item) {
      return undefined;
    }

    return reviewShortcutActionsRef.current.get(String(item.id ?? item.title));
  }, [focusedReviewIndex, reviewItems]);

  useReviewKeyboardShortcuts({
    enabled: showReview && reviewItems.length > 0,
    itemCount: reviewItems.length,
    focusedIndex: focusedReviewIndex,
    onFocusIndexChange: setFocusedReviewIndex,
    getActions: getReviewShortcutActions,
  });

  useEffect(() => {
    if (!showReview || reviewItems.length === 0) {
      return;
    }

    const item = reviewItems[focusedReviewIndex];
    if (!item) {
      return;
    }

    document
      .getElementById(`review-card-${String(item.id ?? item.title)}`)
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [focusedReviewIndex, reviewItems, showReview]);

  return (
    <div className="min-h-screen relative">
      {/* Background Image */}
      <div
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: `url(${masjidBackground})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundAttachment: "fixed",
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
          reviewSources: scanSnapshot.reviewSourceCount,
          newSources: scanSnapshot.newSourceCount,
          existingSources: scanSnapshot.csvItemCount + scanSnapshot.rssItemCount,
        }}
        collapsed={sidebarCollapsed}
        onCollapsedChange={setSidebarCollapsed}
        notificationCount={unreadNotifications}
      />

      {/* Main Content */}
      <main className={`min-h-screen transition-all duration-300 relative z-10 ${sidebarCollapsed ? "md:ml-[72px]" : "md:ml-64"}`}>
        <div className="p-4 md:p-6 lg:p-8 max-w-6xl">
          {/* Header */}
          <Header
            title={pageTitle}
            subtitle="Manage and process audio files for podcast distribution"
            notificationCount={unreadNotifications}
            onNotificationsClick={() => setActiveTab("notifications")}
            onNavigate={(tab) => setActiveTab(tab as TabId)}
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
                lastScanLabel={scanSnapshot.lastScanLabel}
                csvItemCount={scanSnapshot.csvItemCount}
                rssItemCount={scanSnapshot.rssItemCount}
                enabledRssFeedCount={scanSnapshot.enabledRssFeedCount}
                isScanning={configuredScan.isScanning}
                showSources={activeTab === "dashboard"}
                onTabChange={(tab) => setActiveTab(tab as TabId)}
              />
            </div>
          )}

          {showAutomationIndicator && !showDashboard && (
            <div className="mb-5 md:mb-6">
              <AutomationStatusBar
                settings={automationSettings}
                nextScanAt={nextScanAt}
                scanPaused={scanPaused}
              />
            </div>
          )}

          {showSources && (
            <div className="mb-6 md:mb-7">
              <Suspense fallback={<TabLoadingFallback />}>
                <SourceMonitor
                  configuredScan={configuredScan}
                  onSendToReview={handleSendToReviewFromSources}
                  queuedItemIds={queuedSourceItemIds}
                  sourceView={
                    activeTab === "sources-existing"
                      ? "existing"
                      : activeTab === "sources" || activeTab === "sources-new"
                        ? "new"
                        : "review"
                  }
                  onScanSnapshotChange={handleScanSnapshotChange}
                />
              </Suspense>
            </div>
          )}

          {showAutomation && (
            <div className="mb-6 md:mb-7">
              <AutomationControls
                settings={automationSettings}
                onChange={handleAutomationSettingsChange}
                onScanNow={() => void triggerScanNow()}
                onTogglePause={toggleScanPaused}
                onOpenLogs={() => setActiveTab("logs")}
                isScanning={configuredScan.isScanning}
                scanPaused={scanPaused}
                nextScanAt={nextScanAt}
              />
            </div>
          )}

          {showLogs && (
            <div className="mb-6 md:mb-7">
              <Suspense fallback={<TabLoadingFallback />}>
                <LogsContent entries={activityLogs} onClearLogs={clearActivityLogs} />
              </Suspense>
            </div>
          )}

          {/* Settings Content */}
          {showSettings && (
            <div className="mb-6 md:mb-7">
              <Suspense fallback={<TabLoadingFallback />}>
                <SettingsContent
                  initialCloudDriveConfig={cloudDriveConfig}
                  initialPublishDestinations={publishDestinations}
                />
              </Suspense>
            </div>
          )}

          {/* Published Content */}
          {showPublished && (
            <div className="mb-6 md:mb-7">
              <Suspense fallback={<TabLoadingFallback />}>
                <PublishedContent
                  items={publishedItems}
                  retryingItemId={retryingPublishId}
                  onRetryPublish={handleRetryPublish}
                  onDeletePublished={handleDeletePublished}
                />
              </Suspense>
            </div>
          )}

          {showNotifications && (
            <div className="mb-6 md:mb-7">
              <Suspense fallback={<TabLoadingFallback />}>
                <NotificationsContent
                  items={notifications}
                  onMarkAllRead={markAllNotificationsRead}
                  onClearAll={clearAllNotifications}
                />
              </Suspense>
            </div>
          )}

          {showHelp && (
            <div className="mb-6 md:mb-7">
              <Suspense fallback={<TabLoadingFallback />}>
                <HelpContent />
              </Suspense>
            </div>
          )}

          {/* Audio Queues */}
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
                        onBindShortcutActions={(actions) => {
                          if (actions) {
                            reviewShortcutActionsRef.current.set(reviewCardId, actions);
                          } else {
                            reviewShortcutActionsRef.current.delete(reviewCardId);
                          }
                        }}
                        onMetadataChange={(reviewId, metadata) => {
                          setReviewItems((prev) =>
                            prev.map((it) =>
                              String(it.id ?? it.title) === String(reviewId)
                                ? reviewQueueItemFromDraft(it, metadata)
                                : it,
                            ),
                          );
                        }}
                        onReject={(id) => {
                          setReviewItems((prev) =>
                            prev.filter((it) => String(it.id ?? it.title) !== String(id)),
                          );
                        }}
                      />
                    </div>
                  );
                })}
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Index;
