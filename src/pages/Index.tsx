import { useState } from "react";
import { Clock, Loader2, Eye, CheckCircle, AlertCircle } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { StatsCard } from "@/components/dashboard/StatsCard";
import { AutomationControls } from "@/components/dashboard/AutomationControls";
import { AudioQueueTabs } from "@/components/dashboard/AudioQueueTabs";
import { AudioCard } from "@/components/dashboard/AudioCard";
import { ReviewCard } from "@/components/dashboard/ReviewCard";
import { SourceMonitor } from "@/components/dashboard/SourceMonitor";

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

const Index = () => {
  const [activeTab, setActiveTab] = useState("all");

  const pendingItems = mockAudioItems.filter(item => item.status === "pending");
  const processingItems = mockAudioItems.filter(item => item.status === "processing");

  return (
    <div className="min-h-screen gradient-mesh">
      <div className="container max-w-7xl mx-auto px-4 py-6">
        <DashboardHeader />
        
        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <StatsCard title="Pending" value={3} icon={Clock} status="pending" />
          <StatsCard title="Processing" value={2} icon={Loader2} status="processing" />
          <StatsCard title="Review" value={5} icon={Eye} status="review" />
          <StatsCard title="Published" value={127} icon={CheckCircle} status="published" />
          <StatsCard title="Errors" value={0} icon={AlertCircle} status="error" />
        </div>

        {/* Source Monitor */}
        <div className="mb-6">
          <SourceMonitor />
        </div>

        {/* Automation Controls */}
        <div className="mb-6">
          <AutomationControls />
        </div>

        {/* Audio Queue */}
        <div className="space-y-4">
          <AudioQueueTabs activeTab={activeTab} onTabChange={setActiveTab} />
          
          {/* Pending Queue */}
          {(activeTab === "all" || activeTab === "pending") && pendingItems.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider px-1">
                Pending Processing ({pendingItems.length})
              </h3>
              {pendingItems.map(item => (
                <AudioCard key={item.id} {...item} />
              ))}
            </div>
          )}

          {/* Processing Queue */}
          {(activeTab === "all" || activeTab === "processing") && processingItems.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider px-1">
                Currently Processing ({processingItems.length})
              </h3>
              {processingItems.map(item => (
                <AudioCard key={item.id} {...item} />
              ))}
            </div>
          )}

          {/* Review Queue */}
          {(activeTab === "all" || activeTab === "review") && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider px-1">
                Awaiting Review (5)
              </h3>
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Index;
