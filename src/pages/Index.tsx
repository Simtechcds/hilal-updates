import { useCallback, useMemo, useState } from "react";
import { Clock, Loader2, Eye, CheckCircle, AlertCircle, HardDrive } from "lucide-react";
import masjidBackground from "@/assets/masjid-exterior.png";
import { Sidebar } from "@/components/dashboard/Sidebar";
import { Header } from "@/components/dashboard/Header";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { AutomationControls } from "@/components/dashboard/AutomationControls";
import { AudioCard } from "@/components/dashboard/AudioCard";
import { ReviewCard } from "@/components/dashboard/ReviewCard";
import { SourceMonitor } from "@/components/dashboard/SourceMonitor";
import { SettingsContent } from "@/components/dashboard/SettingsContent";
import { PublishedContent } from "@/components/dashboard/PublishedContent";
import { NotificationsContent } from "@/components/dashboard/NotificationsContent";
import { HelpContent } from "@/components/dashboard/HelpContent";
import { PAGE_TITLES, DEFAULT_NOTIFICATIONS } from "@/config/page-config";
import { usePendingItems } from "@/hooks/use-pending-items";
import type { TabId } from "@/types/dashboard";
import type { NotificationItem } from "@/components/dashboard/NotificationsContent";

type ReviewQueueItem = {
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  bitrate: string;
  duration: string;
  currentTime: string;
};

const emptyProcessingItems: AudioItem[] = [];
const emptyReviewItems: ReviewQueueItem[] = [];

const Index = () => {
  const [activeTab, setActiveTab] = useState<TabId>("all");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { pendingItems, pendingItemIds, addPendingItems, removePendingItem } = usePendingItems();
  const processingItems = emptyProcessingItems;
  const reviewItems = emptyReviewItems;
  const [notificationItems, setNotificationItems] = useState(DEFAULT_NOTIFICATIONS);
  
  const unreadNotifications = useMemo(
    () => notificationItems.filter(item => item.unread).length,
    [notificationItems],
  );

  const counts = useMemo(
    () => ({
      pending: pendingItems.length,
      processing: processingItems.length,
      review: reviewItems.length,
      published: 0,
    }),
    [pendingItems.length, processingItems.length, reviewItems.length],
  );

  const showDashboard = activeTab === "all" || activeTab === "dashboard";
  const showSources = activeTab === "sources";
  const showPending = activeTab === "all" || activeTab === "pending";
  const showProcessing = activeTab === "all" || activeTab === "processing";
  const showReview = activeTab === "all" || activeTab === "review";
  const showNotifications = activeTab === "notifications";
  const showHelp = activeTab === "help";
  const showSettings = activeTab === "settings";
  const showPublished = activeTab === "published";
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
        onTabChange={setActiveTab} 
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
              <StatsCard title="Pending" value={counts.pending} icon={Clock} status="pending" />
              <StatsCard title="Processing" value={counts.processing} icon={Loader2} status="processing" />
              <StatsCard title="Review" value={counts.review} icon={Eye} status="review" />
              <StatsCard title="Published" value={counts.published} icon={CheckCircle} status="published" />
              <StatsCard title="Mega" value={42} icon={HardDrive} status="backup" />
              <StatsCard title="Errors" value={0} icon={AlertCircle} status="error" />
            </div>
          )}

          {/* Source Monitor - Only show on Audio Sources tab */}
          {showSources && (
            <div className="mb-8">
              <SourceMonitor
                onAddPendingItems={addPendingItems}
                pendingItemIds={pendingItemIds}
              />
            </div>
          )}

          {/* Automation Controls - Only show on dashboard */}
          {showDashboard && (
            <div className="mb-8">
              <AutomationControls />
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
              <PublishedContent />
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
                  <ReviewCard key={item.title} {...item} />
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
