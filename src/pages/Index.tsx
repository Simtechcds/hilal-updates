import { useState } from "react";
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
import type { TabId } from "@/types/dashboard";

const PAGE_TITLES: Record<Exclude<TabId, "all">, string> = {
  dashboard: "Dashboard",
  sources: "Audio Sources",
  pending: "Pending",
  processing: "Processing",
  review: "Review Queue",
  published: "Published",
  notifications: "Notifications",
  help: "Help",
  settings: "Settings",
};

const mockAudioItems = [
  {
    id: 1,
    title: "Jummah_Bayaan_2025_01_10.mp3",
    source: "Masjid Site",
    duration: "45:32",
    size: "42MB",
    detectedTime: "2 hours ago",
    status: "pending" as const,
  },
  {
    id: 2,
    title: "Daily_Dars_After_Fajr_08_Jan.mp3",
    source: "Mega Drive",
    duration: "28:15",
    size: "26MB",
    detectedTime: "5 hours ago",
    status: "pending" as const,
  },
  {
    id: 3,
    title: "Tafsir_Surah_Yaseen_Part_3.mp3",
    source: "Masjid Site",
    duration: "52:10",
    size: "48MB",
    detectedTime: "1 day ago",
    status: "processing" as const,
    progress: 75,
    processingStep: "Updating ID3 metadata...",
  },
  {
    id: 4,
    title: "Evening_Adhkar_Session.mp3",
    source: "Mega Drive",
    duration: "18:45",
    size: "17MB",
    detectedTime: "1 day ago",
    status: "processing" as const,
    progress: 35,
    processingStep: "Converting to 64kbps...",
  },
];

const notificationItems = [
  {
    id: 1,
    title: "Source scan found new audio",
    description: "Masjid Site and Live Masjid loaded fresh audio entries during the latest scan.",
    time: "2 min ago",
    category: "source" as const,
    unread: true,
  },
  {
    id: 2,
    title: "Review queue needs attention",
    description: "Five recordings are waiting for title, metadata, or approval before publishing.",
    time: "18 min ago",
    category: "review" as const,
    unread: true,
  },
  {
    id: 3,
    title: "Snapshot mode still active",
    description: "Browser mode is using snapshots for Mixlr and Live Masjid until backend scanning is enabled.",
    time: "1 hour ago",
    category: "system" as const,
    unread: true,
  },
];

const Index = () => {
  const [activeTab, setActiveTab] = useState<TabId>("all");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const pendingItems = mockAudioItems.filter(item => item.status === "pending");
  const processingItems = mockAudioItems.filter(item => item.status === "processing");
  const unreadNotifications = notificationItems.filter(item => item.unread).length;

  const counts = {
    pending: 3,
    processing: 2,
    review: 5,
    published: 127,
  };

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
  const queueSections = [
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
  ];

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
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 md:gap-4 mb-6 md:mb-8">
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
              <SourceMonitor />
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
              <NotificationsContent items={notificationItems} />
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
                      <AudioCard key={item.id} {...item} />
                    ))}
                  </div>
                </section>
              )
            ))}

            {/* Review Queue */}
            {showReview && (
              <section className="space-y-4">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  Awaiting Review (5)
                </h2>
                <ReviewCard 
                  title="Eid_Ul_Fitr_Bayaan_2025.mp3"
                  artist="Sheikh Ahmad"
                  album="Masjid Al Hilal - Durban"
                  year="2025"
                  genre="Islamic"
                  bitrate="64kbps"
                  duration="38:20"
                  currentTime="12:45"
                />
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Index;
