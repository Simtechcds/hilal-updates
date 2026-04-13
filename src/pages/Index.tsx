import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, Loader2, Eye, CheckCircle, AlertCircle, HardDrive } from "lucide-react";
import masjidBackground from "@/assets/masjid-exterior.png";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { Header } from "@/components/dashboard/Header";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { AutomationControls } from "@/components/dashboard/AutomationControls";
import { AutomationStatusBar } from "@/components/dashboard/AutomationStatusBar";
import { AudioCard } from "@/components/dashboard/AudioCard";
import { ReviewCard } from "@/components/dashboard/ReviewCard";
import { SourceMonitor } from "@/components/dashboard/SourceMonitor";
import { SettingsContent } from "@/components/dashboard/SettingsContent";
import { PublishedContent } from "@/components/dashboard/PublishedContent";
import { NotificationsContent } from "@/components/dashboard/NotificationsContent";
import { HelpContent } from "@/components/dashboard/HelpContent";
import { PAGE_TITLES, DEFAULT_NOTIFICATIONS } from "@/config/page-config";
import { detectAudioBitrate } from "@/lib/audio-utils";
import { usePendingItems } from "@/hooks/use-pending-items";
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

type ReviewQueueItem = {
  id?: string | number;
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  bitrate: string;
  duration: string;
  currentTime: string;
  audioUrl?: string;
};

const Index = () => {
  const [activeTab, setActiveTab] = useState<TabId>("all");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { pendingItems, pendingItemIds, addPendingItems, removePendingItem } = usePendingItems();
  const [processingItems, setProcessingItems] = useState<AudioItem[]>([]);
  const [reviewItems, setReviewItems] = useState<ReviewQueueItem[]>([]);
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

  // Handle "Process Now" from AudioCard
  const handleProcessItem = useCallback(async (id: number | string, metadata?: PendingMetadataDraft) => {
    const itemToProcess = pendingItems.find((item) => String(item.id) === String(id));
    if (!itemToProcess) return;

    // Remove from pending
    removePendingItem(id);

    // Update the item title if metadata exists
    const updatedTitle = metadata?.title || itemToProcess.title;

    // Add to processing
    const processingItem: AudioItem = {
      ...itemToProcess,
      title: updatedTitle,
      status: "processing",
      progress: 0,
      processingStep: "Initializing...",
    };
    
    setProcessingItems((prev) => [...prev, processingItem]);

    // Simulate progress
    let currentProgress = 0;
    const steps = [
      { threshold: 15, text: "Extracting audio..." },
      { threshold: 40, text: "Applying metadata..." },
      { threshold: 65, text: "Normalizing volume..." },
      { threshold: 90, text: "Finalizing..." },
      { threshold: 100, text: "Complete" }
    ];

    const interval = setInterval(() => {
      currentProgress += Math.floor(Math.random() * 10) + 5; // increment by 5-14%
      if (currentProgress >= 100) {
        currentProgress = 100;
        clearInterval(interval);
      }

      const currentStep = steps.find(s => currentProgress <= s.threshold)?.text || "Processing...";

      setProcessingItems((prev) =>
        prev.map((item) => {
          if (String(item.id) === String(id)) {
            return { ...item, progress: currentProgress, processingStep: currentStep };
          }
          return item;
        })
      );

      // When done, move to review
      if (currentProgress === 100) {
        const moveToReview = (finalBitrate: string) => {
          setProcessingItems((prev) => prev.filter((item) => String(item.id) !== String(id)));
          setReviewItems((prev) => [
            ...prev,
            {
              id: itemToProcess.id,
              title: updatedTitle,
              artist: metadata?.speaker || "Unknown Speaker",
              album: metadata?.album || "Unknown Album",
              year: metadata?.year || new Date().getFullYear().toString(),
              genre: metadata?.genre || "Lecture",
              bitrate: finalBitrate,
              duration: itemToProcess.duration,
              currentTime: "0:00",
              audioUrl: itemToProcess.audioUrl,
            },
          ]);
          toast.success("Processing Complete", {
            description: `${updatedTitle} is ready for review. Check the Review tab to approve and publish.`,
            duration: 5000,
          });
        };

        // Use bitrate from pending metadata if already detected
        const pendingBitrate = metadata?.bitrate;
        if (pendingBitrate && pendingBitrate !== "Unknown" && pendingBitrate !== "") {
          setTimeout(() => moveToReview(pendingBitrate), 500);
        } else {
          // Try header-based detection, fall back to Audio element estimation
          detectAudioBitrate(itemToProcess.audioUrl).then((kbps) => {
            if (kbps !== "Unknown") {
              setTimeout(() => moveToReview(kbps), 500);
              return;
            }
            // Fallback: use Audio element for duration + size estimation
            if (itemToProcess.audioUrl) {
              const audio = new Audio();
              audio.preload = "metadata";
              audio.addEventListener("loadedmetadata", () => {
                const dur = audio.duration;
                if (dur && isFinite(dur)) {
                  const sizeMatch = itemToProcess.size?.match(/([\d.]+)\s*(KB|MB|GB)/i);
                  if (sizeMatch) {
                    const bytes = parseFloat(sizeMatch[1]) *
                      (sizeMatch[2].toUpperCase() === "GB" ? 1024 ** 3 :
                       sizeMatch[2].toUpperCase() === "MB" ? 1024 ** 2 : 1024);
                    const est = Math.round((bytes * 8) / dur / 1000);
                    const standards = [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
                    const nearest = standards.reduce((a, b) => Math.abs(b - est) < Math.abs(a - est) ? b : a);
                    setTimeout(() => moveToReview(`~${nearest}kbps`), 500);
                    return;
                  }
                }
                setTimeout(() => moveToReview("Unknown"), 500);
              }, { once: true });
              audio.addEventListener("error", () => {
                setTimeout(() => moveToReview("Unknown"), 500);
              }, { once: true });
              audio.src = itemToProcess.audioUrl;
            } else {
              setTimeout(() => moveToReview("Unknown"), 500);
            }
          });
        }
      }
    }, 800);
  }, [pendingItems, removePendingItem]);
  
  const unreadNotifications = useMemo(
    () => notificationItems.filter(item => item.unread).length,
    [notificationItems],
  );
  const canApprovePublish = publishDestinations.cloudDriveEnabled || publishDestinations.podcastEnabled;

  const counts = useMemo(
    () => ({
      pending: pendingItems.length,
      processing: processingItems.length,
      review: reviewItems.length,
      published: publishedItems.length,
    }),
    [pendingItems.length, processingItems.length, reviewItems.length, publishedItems.length],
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
  const showProcessing = activeTab === "all" || activeTab === "processing";
  const showReview = activeTab === "all" || activeTab === "review";
  const showAutomation = activeTab === "automation";
  const showLogs = activeTab === "logs";
  const showNotifications = activeTab === "notifications";
  const showHelp = activeTab === "help";
  const showSettings = activeTab === "settings";
  const showPublished = activeTab === "published";
  const showAutomationIndicator =
    !showAutomation && (showDashboard || activeTab === "pending" || activeTab === "processing" || activeTab === "review" || activeTab === "published");
  const pageTitle = activeTab === "all" ? "Dashboard" : PAGE_TITLES[activeTab];
  const queueSections = useMemo(
    () => [
      {
        key: "pending",
        visible: showPending && pendingItems.length > 0,
        title: `Pending Processing (${pendingItems.length})`,
        items: pendingItems,
      },
      {
        key: "processing",
        visible: showProcessing && processingItems.length > 0,
        title: `Currently Processing (${processingItems.length})`,
        items: processingItems,
      },
    ],
    [pendingItems, processingItems, showPending, showProcessing],
  );
  const handleApprovePublish = useCallback(
    async (id: number | string, metadata: PendingMetadataDraft, audioUrl?: string) => {
      const reviewId = String(id);

      if (!publishDestinations.cloudDriveEnabled && !publishDestinations.podcastEnabled) {
        toast.error("Publishing Disabled", {
          description: "Enable Cloud Drive or Podcast in Settings before publishing.",
          duration: 5000,
        });
        return;
      }

      if (!audioUrl) {
        toast.error("Audio URL Missing", {
          description: "Cannot publish without a valid audio file. Please scan for real audio from configured sources.",
          duration: 6000,
        });
        return;
      }

      // Show loading toast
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

        // Dismiss loading toast
        toast.dismiss(loadingToast);

        // Show success toast with details
        toast.success("Published Successfully", {
          description: `${metadata.title} was published to ${destinations.join(" and ")}. Check the Published tab for details.`,
          duration: 6000,
        });
      } catch (error) {
        // Dismiss loading toast
        toast.dismiss(loadingToast);
        
        // Show detailed error toast
        const errorMsg = error instanceof Error ? error.message : "Unable to reach the local publish worker.";
        toast.error("Publish Failed", {
          description: `${metadata.title}: ${errorMsg}`,
          duration: 8000,
        });
      }
    },
    [cloudDriveConfig, podcastFeedConfig, publishDestinations],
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

          {/* Quick Stats - Only show on dashboard */}
          {showDashboard && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3 md:gap-4 mb-6 md:mb-8">
              <StatsCard title="Pending" value={counts.pending} icon={Clock} status="pending" onClick={() => setActiveTab("pending")} />
              <StatsCard title="Processing" value={counts.processing} icon={Loader2} status="processing" onClick={() => setActiveTab("processing")} />
              <StatsCard title="Review" value={counts.review} icon={Eye} status="review" onClick={() => setActiveTab("review")} />
              <StatsCard title="Published" value={counts.published} icon={CheckCircle} status="published" onClick={() => setActiveTab("published")} />
              <StatsCard title="Dropbox" value={backupCount} icon={HardDrive} status="backup" onClick={() => setActiveTab("published")} />
              <StatsCard title="Errors" value={publishErrorCount} icon={AlertCircle} status="error" onClick={() => setActiveTab("published")} />
            </div>
          )}

          {showAutomationIndicator && (
            <div className="mb-6 md:mb-8">
              <AutomationStatusBar settings={automationSettings} />
            </div>
          )}

          {/* Source Monitor - Only show on Audio Sources tab */}
          {showSources && (
            <div className="mb-8">
              <SourceMonitor
                onAddPendingItems={addPendingItems}
                pendingItemIds={pendingItemIds}
                sourceView={activeTab === "sources-existing" ? "existing" : "new"}
              />
            </div>
          )}

          {showAutomation && (
            <div className="mb-8">
              <AutomationControls
                settings={automationSettings}
                onChange={handleAutomationSettingsChange}
              />
            </div>
          )}

          {showLogs && (
            <div className="mb-8">
              <div className="glass-card">
                <h2 className="font-semibold text-foreground mb-2">Activity Logs</h2>
                <p className="text-sm text-muted-foreground">Publish and scan activity logs will appear here.</p>
              </div>
            </div>
          )}

          {/* Settings Content */}
          {showSettings && (
            <div className="mb-8">
              <SettingsContent />
            </div>
          )}

          {/* Published Content */}
          {showPublished && (
            <div className="mb-8">
              <PublishedContent
                items={publishedItems}
                retryingItemId={retryingPublishId}
                onRetryPublish={handleRetryPublish}
                onDeletePublished={handleDeletePublished}
              />
            </div>
          )}

          {showNotifications && (
            <div className="mb-8">
              <NotificationsContent
                items={notificationItems}
                onClearAll={clearAllNotifications}
              />
            </div>
          )}

          {showHelp && (
            <div className="mb-8">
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
                    {section.items.map(item => (
                      <AudioCard 
                        key={item.id} 
                        {...item}
                        onIgnore={removePendingItem}
                        onProcess={handleProcessItem}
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
