import {
  lazy,
  Suspense,
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BackgroundLayer } from "@/components/dashboard/BackgroundLayer";
import { useBackgroundManager } from "@/hooks/use-background-manager";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { Header } from "@/components/dashboard/Header";
import { AutomationControls } from "@/components/dashboard/AutomationControls";
import { MegaSessionConnect } from "@/components/dashboard/source-monitor/MegaSessionConnect";
import { AutomationStatusBar } from "@/components/dashboard/AutomationStatusBar";
import { DashboardView } from "@/components/dashboard/DashboardView";
import { PAGE_TITLES, tabFromSearch } from "@/config/page-config";
import { useDashboardSettings } from "@/hooks/use-dashboard-settings";
import { usePendingItems } from "@/hooks/use-pending-items";
import { usePublishHandlers } from "@/hooks/use-publish-handlers";
import { useQueueHandlers } from "@/hooks/use-queue-handlers";
import { useScanActivityLog } from "@/hooks/use-scan-activity-log";
import { useSourceScanScheduler } from "@/hooks/use-source-scan-scheduler";
import { useReviewKeyboardShortcuts, type ReviewCardShortcutActions } from "@/hooks/use-review-keyboard-shortcuts";
import { useConfiguredSourceScan } from "@/components/dashboard/source-monitor/hooks/use-configured-source-scan";
import { useAppActivity } from "@/hooks/use-app-activity";
import { isIssueNotification } from "@/lib/notifications";
import { usePageEnterAnimation } from "@/hooks/use-page-enter-animation";
import { useBackendStatus } from "@/hooks/use-backend-status";
import { useModalSchedule } from "@/hooks/use-modal-schedule";
import { subscribeCatalogueUpdated } from "@/lib/catalogue-updated";
import { runWhenIdle } from "@/lib/run-when-idle";
import {
  buildSourceScanSnapshot,
  collectAutoProcessAudioItems,
  isQueueItemAlreadyPublished,
  readCachedSourceScanSnapshot,
  syncPersistedNewSourceItems,
  type SourceScanSnapshot,
} from "@/lib/source-scan-snapshot";
import { buildSourceScanSnapshotKey } from "@/lib/source-scan-session";
import { hydrateRssCatalogueFromDisk } from "@/lib/rss-catalogue";
import {
  hydrateSourceScanCacheFromDisk,
  readCachedExistingAudioFeeds,
  readCachedExistingAudioResults,
  readCachedSourceScanResults,
  pruneNewSourceItems,
} from "@/lib/source-scan-cache";
import type { TabId } from "@/types/dashboard";
import { cn } from "@/lib/utils";
import type { PipelineAudioRef } from "@/components/dashboard/source-monitor/types";
import { useLocation, useNavigate } from "react-router-dom";
import { AutoPublishReview } from "@/components/dashboard/AutoPublishReview";
import { useAutoPublishReview } from "@/hooks/use-auto-publish-review";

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
const ImportTab = lazy(() =>
  import("@/components/dashboard/ImportTab").then((module) => ({
    default: module.ImportTab,
  })),
);
const DashboardQueues = lazy(() =>
  import("@/components/dashboard/DashboardQueues").then((module) => ({
    default: module.DashboardQueues,
  })),
);
const KeyboardShortcutsDialog = lazy(() =>
  import("@/components/dashboard/KeyboardShortcutsDialog").then((module) => ({
    default: module.KeyboardShortcutsDialog,
  })),
);


const TabLoadingFallback = () => (
  <div className="space-y-4 py-4 animate-pulse">
    <div className="h-8 w-44 rounded-lg bg-muted/60" />
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      <div className="h-32 rounded-xl bg-white/75 border border-border/40 p-4 space-y-3">
        <div className="h-4 w-3/4 rounded bg-muted/70" />
        <div className="h-3 w-1/2 rounded bg-muted/50" />
        <div className="h-8 w-full rounded bg-muted/40 mt-4" />
      </div>
      <div className="h-32 rounded-xl bg-white/75 border border-border/40 p-4 space-y-3">
        <div className="h-4 w-2/3 rounded bg-muted/70" />
        <div className="h-3 w-1/3 rounded bg-muted/50" />
        <div className="h-8 w-full rounded bg-muted/40 mt-4" />
      </div>
    </div>
  </div>
);

const isSourcesTab = (tab: TabId) =>
  tab === "sources" ||
  tab === "sources-new" ||
  tab === "sources-review" ||
  tab === "sources-existing";

const Index = () => {
  const {
    currentBg,
    bgIndex,
    mode,
    nextBg,
    prevBg,
    selectIndex,
    syncToTimeMode,
    toggleSlideshowMode,
    toastMessage,
  } = useBackgroundManager();
  const location = useLocation();
  const navigate = useNavigate();
  const loginLanding = (location.state as { fromLogin?: boolean; landingTab?: TabId } | null)?.fromLogin
    ? ((location.state as { landingTab?: TabId }).landingTab ?? "import")
    : null;
  const urlTab = tabFromSearch(location.search);

  // A publish email opens this check after the upload. After login, Import. Otherwise Dashboard.
  const [activeTab, setActiveTab] = useState<TabId>(urlTab ?? loginLanding ?? "dashboard");
  useEffect(() => {
    if (!urlTab) return;
    navigate("/", { replace: true, state: location.state });
  }, [location.state, navigate, urlTab]);
  const [fromLoginEnter] = useState(() => Boolean(loginLanding));
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [focusedReviewIndex, setFocusedReviewIndex] = useState(0);
  const [sourcesMounted, setSourcesMounted] = useState(false);
  const [publishedMounted, setPublishedMounted] = useState(false);
  const [settingsMounted, setSettingsMounted] = useState(false);
  const [queuesMounted, setQueuesMounted] = useState(false);
  const [shortcutsReady, setShortcutsReady] = useState(false);
  const frozenSourcesPipelineRef = useRef<PipelineAudioRef[]>([]);
  const frozenSourcesViewRef = useRef<"existing" | "new" | "review">("new");
  const reviewShortcutActionsRef = useRef<Map<string, ReviewCardShortcutActions>>(new Map());
  const { pendingItems, pendingItemIds, addPendingItems, removePendingItem } = usePendingItems();
  const pendingItemsRef = useRef(pendingItems);
  pendingItemsRef.current = pendingItems;
  const [scanSnapshot, setScanSnapshot] = useState<SourceScanSnapshot>(readCachedSourceScanSnapshot);
  const [existingAudioEpoch, setExistingAudioEpoch] = useState(0);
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
    items: autoReviewItems,
    run: autoReviewRun,
    loading: autoReviewLoading,
    error: autoReviewError,
    actingId: autoReviewActingId,
    approve: approveAutoReview,
    republish: republishAutoReview,
    replacePublished,
  } = useAutoPublishReview();

  const backendStatus = useBackendStatus();

  const { registerRunScan, triggerScanNow } = useSourceScanScheduler({
    isScanning: scanSnapshot.isScanning,
  });

  // Railway holds the schedule Modal follows, and only an emailed approval changes it.
  // This browser mirrors it, so the Process queue follows the same Auto-Scan / Auto-Process.
  const modalSchedule = useModalSchedule();
  const liveSchedule = modalSchedule.state?.schedule;
  useEffect(() => {
    if (!liveSchedule) return;
    const { scanInterval, autoProcess, autoApprove } = liveSchedule;
    if (
      scanInterval !== automationSettings.scanInterval ||
      autoProcess !== automationSettings.autoProcess ||
      autoApprove !== automationSettings.autoApprove
    ) {
      handleAutomationSettingsChange({ scanInterval, autoProcess, autoApprove });
    }
  }, [liveSchedule, automationSettings, handleAutomationSettingsChange]);

  const configuredScan = useConfiguredSourceScan({
    onRegisterRunScan: registerRunScan,
  });
  const scanSnapshotKeyRef = useRef(buildSourceScanSnapshotKey(scanSnapshot));

  const applyScanSnapshot = useCallback((snapshot: SourceScanSnapshot) => {
    const nextKey = buildSourceScanSnapshotKey(snapshot);
    if (nextKey === scanSnapshotKeyRef.current) {
      return;
    }
    scanSnapshotKeyRef.current = nextKey;
    setScanSnapshot(snapshot);
    syncPersistedNewSourceItems(snapshot.scanResults);
  }, []);

  const handleScanSnapshotChange = useCallback(
    (snapshot: SourceScanSnapshot) => {
      applyScanSnapshot(snapshot);
    },
    [applyScanSnapshot],
  );

  // Paint from the JSON already in the browser. Fetch disk copies only when that cache is empty.
  useEffect(() => {
    const unsubscribe = subscribeCatalogueUpdated(() => setExistingAudioEpoch((n) => n + 1));
    const hasSources = readCachedSourceScanResults().length > 0;
    const hasCatalogue = readCachedExistingAudioResults().some((result) => result.items.length > 0);
    if (hasSources && hasCatalogue) {
      // The saved sheet and feeds only change on a scan. Reload them once per visit so
      // Process cards already published elsewhere are removed without waiting for a scan.
      let cancelled = false;
      const cancelIdle = runWhenIdle(() => {
        void import("@/components/dashboard/source-monitor/scan-actions")
          .then(({ refreshCatalogueCache }) => refreshCatalogueCache())
          .then((catalogue) => {
            if (!cancelled && catalogue.length > 0) setExistingAudioEpoch((n) => n + 1);
          })
          .catch(() => undefined);
      }, 5000);
      return () => {
        cancelled = true;
        cancelIdle();
        unsubscribe();
      };
    }

    let cancelled = false;
    void (async () => {
      try {
        const [sourcesHydrated, catalogueHydrated] = await Promise.all([
          hasSources ? Promise.resolve(false) : hydrateSourceScanCacheFromDisk(),
          hasCatalogue ? Promise.resolve(false) : hydrateRssCatalogueFromDisk(),
        ]);
        if (cancelled) {
          return;
        }
        if (sourcesHydrated || catalogueHydrated) {
          setExistingAudioEpoch((n) => n + 1);
        }
        if (readCachedExistingAudioResults().some((result) => result.items.length > 0)) {
          return;
        }
        const { refreshCatalogueCache } = await import("@/components/dashboard/source-monitor/scan-actions");
        const catalogue = await refreshCatalogueCache();
        if (!cancelled && catalogue.length > 0) {
          setExistingAudioEpoch((n) => n + 1);
        }
      } catch {
        // Saved data stays on screen if the disk copy is unavailable.
      }
    })();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // After a scan settles: drop Process/Pending cards already on CSV/RSS or in
  // publish history (localStorage JSON). Use the Import matcher — not exact titles —
  // so "16 July 2026 - Morning…" still matches sheet rows / prior uploads.
  useEffect(() => {
    if (scanSnapshot.isScanning) {
      return;
    }

    const existingAudioResults = readCachedExistingAudioResults();
    const publishedRefs = publishedItems
      .filter((r) => r.status === "published" || r.status === "dry-run")
      .map((r) => ({
        title: r.title,
        speaker: r.speaker,
        category: r.category,
        album: r.album,
        audioUrl: r.audioUrl,
        source: r.provider,
      }));

    if (existingAudioResults.length === 0 && publishedRefs.length === 0) {
      return;
    }

    const alreadyDone = (item: {
      title?: string;
      artist?: string;
      speaker?: string;
      category?: string;
      album?: string;
      audioUrl?: string;
    }) =>
      isQueueItemAlreadyPublished(item, {
        existingAudioResults,
        publishedRefs,
      });

    setReviewItems((prev) => {
      const filtered = prev.filter((item) => !alreadyDone(item));
      return filtered.length !== prev.length ? filtered : prev;
    });

    for (const id of [...pendingItemIds]) {
      const item = pendingItemsRef.current.find((entry) => String(entry.id) === String(id));
      if (item && alreadyDone(item)) {
        removePendingItem(id);
      }
    }
  }, [
    scanSnapshot.isScanning,
    scanSnapshot.lastScanLabel,
    existingAudioEpoch,
    publishedItems,
    pendingItemIds,
    removePendingItem,
    setReviewItems,
  ]);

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

  const handleTabChange = useCallback((tab: TabId) => {
    startTransition(() => setActiveTab(tab));
  }, []);

  const handleNavigateAfterQueue = useCallback(() => {
    startTransition(() => setActiveTab("process"));
  }, []);

  const {
    handleSendToReviewFromPending,
    handleSendToReviewFromSources,
    handleSendAllReadyFromPending,
  } = useQueueHandlers({
    pendingItems,
    removePendingItem,
    addPendingItems,
    setReviewItems,
    autoApprove: automationSettings.autoApprove,
    autoProcess: automationSettings.autoProcess,
    handleProcess,
    recordActivity,
    onAfterQueueFromSources: handleNavigateAfterQueue,
    autoQueueItems: useMemo(
      () =>
        automationSettings.autoProcess
          ? collectAutoProcessAudioItems(scanSnapshot, readCachedExistingAudioResults())
          : [],
      [
        automationSettings.autoProcess,
        scanSnapshot.lastScanLabel,
        scanSnapshot.scanResults,
        scanSnapshot.csvItemCount,
        existingAudioEpoch,
      ],
    ),
    autoQueueScanKey: scanSnapshot.lastScanLabel,
  });

  const queuedSourceItemIdsRaw = useMemo(
    () => [
      ...pendingItemIds.map(String),
      ...pendingItems.flatMap((item) => [String(item.id), `${item.source}:${item.id}`]),
      ...reviewItems.flatMap((item) => [String(item.id), `mega-drive:${item.id}`, `masjid-site:${item.id}`, `live-masjid:${item.id}`]),
      ...publishedItems
        .filter((r) => r.reviewItemId)
        .flatMap((r) => [String(r.reviewItemId), `${r.provider}:${r.reviewItemId}`]),
    ],
    [pendingItemIds, pendingItems, reviewItems, publishedItems],
  );
  const queuedSourceKey = useMemo(() => queuedSourceItemIdsRaw.join("|"), [queuedSourceItemIdsRaw]);
  const queuedSourceItemIds = useMemo(
    () => (queuedSourceKey ? queuedSourceKey.split("|") : []),
    [queuedSourceKey],
  );

  const pipelineAudioRefs = useMemo(
    () => [
      ...pendingItems.map((item) => ({
        title: item.title,
        source: item.source,
        audioUrl: item.audioUrl,
      })),
      ...reviewItems.map((item) => ({
        title: item.title,
        speaker: item.artist,
        category: item.category ?? item.album,
        album: item.album,
        audioUrl: item.audioUrl,
      })),
      ...publishedItems.map((item) => ({
        title: item.title,
        speaker: item.speaker,
        category: item.category || item.album,
        album: item.album,
        audioUrl: item.audioUrl,
      })),
    ],
    [pendingItems, publishedItems, reviewItems],
  );
  // Defer heavy matching so tab switches stay responsive while counts catch up.
  const deferredPipelineAudioRefs = useDeferredValue(pipelineAudioRefs);

  // The bell/sidebar badge should only flag unread issues (warnings/errors),
  // not every routine scan or queue update — those still land quietly in the
  // Notification Center without lighting up the red counter.
  const unreadNotifications = useMemo(
    () => notifications.filter((item) => item.unread && isIssueNotification(item)).length,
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
  const showImport = activeTab === "import";
  const showProcess = activeTab === "process";
  const showSources = isSourcesTab(activeTab);
  // Full queue cards only on their own tabs — "all" used to mount every ReviewCard.
  const showPending = activeTab === "pending";
  const showReview = activeTab === "review";
  const showQueues = showProcess || showPending || showReview;
  const showAutomation = activeTab === "automation";
  const showAutoReview = activeTab === "auto-review";
  const showMegaLogin = activeTab === "mega-login";
  const showLogs = activeTab === "logs";
  const showNotifications = activeTab === "notifications";
  const showHelp = activeTab === "help";
  const showSettings = activeTab === "settings";
  const showPublished = activeTab === "published";
  const showAutomationIndicator =
    activeTab === "pending" || activeTab === "review" || activeTab === "published";
  const pageTitle = activeTab === "all" ? "All Stages" : PAGE_TITLES[activeTab];
  const pageEnterRef = usePageEnterAnimation(activeTab, { skipInitial: fromLoginEnter });

  useEffect(() => {
    if (showSources) setSourcesMounted(true);
    if (showPublished) setPublishedMounted(true);
    if (showSettings) setSettingsMounted(true);
    if (showQueues) setQueuesMounted(true);
  }, [showSources, showPublished, showSettings, showQueues]);

  // Defer shortcut help UI until idle / first "?" — keeps Import first paint lighter.
  useEffect(() => {
    const enable = () => setShortcutsReady(true);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "?" || (event.shiftKey && event.key === "/")) {
        enable();
      }
    };
    window.addEventListener("keydown", onKey);
    let idleHandle: number | undefined;
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    if (typeof window.requestIdleCallback === "function") {
      idleHandle = window.requestIdleCallback(enable, { timeout: 2500 });
    } else {
      timeoutHandle = setTimeout(enable, 1800);
    }
    return () => {
      window.removeEventListener("keydown", onKey);
      if (idleHandle !== undefined && typeof window.cancelIdleCallback === "function") {
        window.cancelIdleCallback(idleHandle);
      }
      if (timeoutHandle !== undefined) {
        clearTimeout(timeoutHandle);
      }
    };
  }, []);

  const sourcesView: "existing" | "new" | "review" =
    activeTab === "sources-existing"
      ? "existing"
      : activeTab === "sources" || activeTab === "sources-new"
        ? "new"
        : "review";

  if (showSources) {
    frozenSourcesPipelineRef.current = deferredPipelineAudioRefs;
    frozenSourcesViewRef.current = sourcesView;
  }

  const sourcesPipelineItems = showSources
    ? deferredPipelineAudioRefs
    : frozenSourcesPipelineRef.current;
  const sourcesViewForMonitor = showSources
    ? sourcesView
    : frozenSourcesViewRef.current;

  // Rebuild the match only when the scan, catalogue, or queue changed.
  // Skip while the browser tab is hidden, then catch up once it is visible.
  // When SourceMonitor is mounted it owns this write — avoid dual writers flashing counts.
  useEffect(() => {
    if (sourcesMounted) {
      return;
    }

    let timer = 0;
    let waitingForVisible = false;

    const build = () => {
      const snapshot = buildSourceScanSnapshot({
        scanResults: configuredScan.scanResults,
        existingAudioResults: readCachedExistingAudioResults(),
        existingAudioFeeds: readCachedExistingAudioFeeds(),
        lastScanLabel: configuredScan.lastScanLabel,
        // A background scan must not mark the snapshot as scanning, or Process rebuilds.
        isScanning: false,
        lastScanError: configuredScan.scanError,
        queuedItemIds: queuedSourceItemIds,
      });
      applyScanSnapshot(snapshot);
    };

    const arm = () => {
      window.clearTimeout(timer);
      if (document.hidden) {
        waitingForVisible = true;
        return;
      }
      waitingForVisible = false;
      timer = window.setTimeout(build, 280);
    };

    const onVisibility = () => {
      if (document.hidden) {
        window.clearTimeout(timer);
        waitingForVisible = true;
        return;
      }
      if (waitingForVisible) {
        arm();
      }
    };

    arm();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [
    sourcesMounted,
    configuredScan.scanResults,
    configuredScan.lastScanLabel,
    configuredScan.scanError,
    queuedSourceItemIds,
    existingAudioEpoch,
    applyScanSnapshot,
  ]);

  useEffect(() => {
    pruneNewSourceItems(queuedSourceItemIds);
  }, [queuedSourceItemIds]);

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

  const handleBindShortcutActions = useCallback(
    (reviewCardId: string, actions: ReviewCardShortcutActions | null) => {
      if (actions) {
        reviewShortcutActionsRef.current.set(reviewCardId, actions);
      } else {
        reviewShortcutActionsRef.current.delete(reviewCardId);
      }
    },
    [],
  );

  const handleAfterPublish = useCallback(() => {
    setPublishedMounted(true);
    startTransition(() => setActiveTab("published"));
  }, []);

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
    <div
      className={cn("min-h-screen relative", fromLoginEnter && "login-app-enter")}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (
          target.closest("button") ||
          target.closest("a") ||
          target.closest("input") ||
          target.closest("textarea") ||
          target.closest("select") ||
          target.closest("[role='button']") ||
          target.closest("[data-no-bg-click='true']") ||
          target.closest(".bg-card")
        ) {
          return;
        }
        nextBg();
      }}
    >
      {/* Background Image Layer */}
      <BackgroundLayer
        currentBg={currentBg}
        bgIndex={bgIndex}
        mode={mode}
        onNext={nextBg}
        onPrev={prevBg}
        onSelect={selectIndex}
        onSyncTime={syncToTimeMode}
        onToggleSlideshow={toggleSlideshowMode}
        toastMessage={toastMessage}
      />
      {/* Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={(tab) => handleTabChange(tab as TabId)}
        counts={counts}
        sourceBadges={{
          reviewSources: scanSnapshot.reviewSourceCount,
          newSources: scanSnapshot.newSourceCount,
          existingSources: scanSnapshot.csvItemCount + scanSnapshot.rssItemCount,
        }}
        collapsed={sidebarCollapsed}
        onCollapsedChange={setSidebarCollapsed}
        notificationCount={unreadNotifications}
        autoReviewCount={autoReviewItems.length}
      />

      {/* Main Content */}
      <main className={`min-h-screen transition-all duration-300 relative z-10 ${sidebarCollapsed ? "md:ml-[72px]" : "md:ml-64"}`}>
        <div className="p-4 md:p-6 lg:p-8 max-w-6xl">
          {/* Header */}
          <Header
            title={pageTitle}
            subtitle="Manage and process audio files for podcast distribution"
            notificationCount={unreadNotifications}
            onNotificationsClick={() => handleTabChange("notifications")}
            onNavigate={(tab) => handleTabChange(tab as TabId)}
            systemStatus={backendStatus}
          />

          <div ref={pageEnterRef} className="page-transition-enter">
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
                scanResults={scanSnapshot.scanResults}
                lastScanLabel={scanSnapshot.lastScanLabel}
                csvItemCount={scanSnapshot.csvItemCount}
                rssItemCount={scanSnapshot.rssItemCount}
                enabledRssFeedCount={scanSnapshot.enabledRssFeedCount}
                isScanning={configuredScan.isScanning}
                showSources={activeTab === "dashboard"}
                onTabChange={(tab) => handleTabChange(tab as TabId)}
              />
            </div>
          )}

          {showAutomationIndicator && !showDashboard && (
            <div className="mb-5 md:mb-6">
              <AutomationStatusBar
                settings={automationSettings}
                nextRunAt={modalSchedule.state?.nextRunAt ?? null}
                pending={Boolean(modalSchedule.state?.pending)}
              />
            </div>
          )}

          {showImport && (
            <div className="mb-6 md:mb-7">
              <ErrorBoundary>
                <Suspense fallback={<TabLoadingFallback />}>
                  <ImportTab
                    scanResults={scanSnapshot.scanResults}
                    isScanning={configuredScan.isScanning}
                    onRunScan={configuredScan.runScan}
                    onImport={handleSendToReviewFromSources}
                    onOpenAutoReview={() => handleTabChange("auto-review")}
                    catalogueWarning={scanSnapshot.catalogueWarning}
                  />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* Keep SourceMonitor mounted after first visit so tab switches stay instant. */}
          {sourcesMounted && (
            <div className={cn("mb-6 md:mb-7", !showSources && "hidden")}>
              <ErrorBoundary>
                <Suspense fallback={<TabLoadingFallback />}>
                  <SourceMonitor
                    configuredScan={configuredScan}
                    onSendToReview={handleSendToReviewFromSources}
                    queuedItemIds={queuedSourceItemIds}
                    pipelineItems={sourcesPipelineItems}
                    sourceView={sourcesViewForMonitor}
                    onSourceViewChange={(view) =>
                      handleTabChange(view === "existing" ? "sources-existing" : "sources")
                    }
                    onScanSnapshotChange={handleScanSnapshotChange}
                  />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}

          {showMegaLogin && (
            <div className="mb-6 md:mb-7">
              <ErrorBoundary>
                <MegaSessionConnect />
              </ErrorBoundary>
            </div>
          )}

          {showAutomation && (
            <div className="mb-6 md:mb-7">
              <AutomationControls
                modal={modalSchedule}
                onScanNow={() => void triggerScanNow()}
                onOpenLogs={() => handleTabChange("logs")}
                isScanning={configuredScan.isScanning}
              />
            </div>
          )}

          {showAutoReview && (
            <div className="mb-6 md:mb-7">
              <ErrorBoundary>
                <AutoPublishReview
                  items={autoReviewItems}
                  run={autoReviewRun}
                  scanResults={scanSnapshot.scanResults}
                  loading={autoReviewLoading}
                  error={autoReviewError}
                  actingId={autoReviewActingId}
                  onApprove={approveAutoReview}
                  onRepublish={republishAutoReview}
                  onReplace={replacePublished}
                />
              </ErrorBoundary>
            </div>
          )}

          {showLogs && (
            <div className="mb-6 md:mb-7">
              <ErrorBoundary>
                <Suspense fallback={<TabLoadingFallback />}>
                  <LogsContent entries={activityLogs} onClearLogs={clearActivityLogs} />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}

          {settingsMounted && (
            <div className={cn("mb-6 md:mb-7", !showSettings && "hidden")}>
              <ErrorBoundary>
                <Suspense fallback={<TabLoadingFallback />}>
                  <SettingsContent
                    initialCloudDriveConfig={cloudDriveConfig}
                    initialPublishDestinations={publishDestinations}
                  />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}

          {publishedMounted && (
            <div className={cn("mb-6 md:mb-7", !showPublished && "hidden")}>
              <ErrorBoundary>
                <Suspense fallback={<TabLoadingFallback />}>
                  <PublishedContent
                    items={publishedItems}
                    retryingItemId={retryingPublishId}
                    onRetryPublish={handleRetryPublish}
                    onDeletePublished={handleDeletePublished}
                  />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}

          {showNotifications && (
            <div className="mb-6 md:mb-7">
              <ErrorBoundary>
                <Suspense fallback={<TabLoadingFallback />}>
                  <NotificationsContent
                    items={notifications}
                    onMarkAllRead={markAllNotificationsRead}
                    onClearAll={clearAllNotifications}
                  />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}

          {showHelp && (
            <div className="mb-6 md:mb-7">
              <ErrorBoundary>
                <Suspense fallback={<TabLoadingFallback />}>
                  <HelpContent />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}

          {/* Audio Queues — load only after Process / Pending / Review is opened */}
          {queuesMounted && (
            <div className={cn("mb-6 md:mb-7", !showQueues && "hidden")}>
              <ErrorBoundary>
                <Suspense fallback={<TabLoadingFallback />}>
                  <DashboardQueues
                    activeTab={activeTab}
                    showPending={showPending}
                    showReview={showReview}
                    showProcess={showProcess}
                    pendingItems={pendingItems}
                    reviewItems={reviewItems}
                    queueSections={queueSections}
                    scanSnapshot={scanSnapshot}
                    automationSettings={automationSettings}
                    removePendingItem={removePendingItem}
                    handleSendToReviewFromPending={handleSendToReviewFromPending}
                    handleSendAllReadyFromPending={handleSendAllReadyFromPending}
                    focusedReviewIndex={focusedReviewIndex}
                    publishDestinations={publishDestinations}
                    handleTogglePublishDestination={handleTogglePublishDestination}
                    handlePrepareAudio={handlePrepareAudio}
                    handlePublishPrepared={handlePublishPrepared}
                    onBindShortcutActions={handleBindShortcutActions}
                    setReviewItems={setReviewItems}
                    onAfterPublish={handleAfterPublish}
                  />
                </Suspense>
              </ErrorBoundary>
            </div>
          )}
          </div>
        </div>
      </main>
      {shortcutsReady && (
        <Suspense fallback={null}>
          <KeyboardShortcutsDialog />
        </Suspense>
      )}
    </div>
  );
};

export default Index;
