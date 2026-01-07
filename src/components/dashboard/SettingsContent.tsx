import { HardDrive, Rss, Settings, ExternalLink } from "lucide-react";
import { DestinationCard } from "./DestinationCard";

export const SettingsContent = () => {
  return (
    <div className="glass-card">
      <h2 className="font-semibold text-foreground mb-5">Destination Configuration</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Cloud Drive Configuration */}
        <DestinationCard
          title="Cloud Drive"
          icon={HardDrive}
          status="connected"
          statusText="Connected"
          details={[
            { label: "Folder", value: "/Masjid Audio Archive" },
            { label: "Storage", value: "42 files, 3.2GB" },
          ]}
          actionLabel="Configure"
          actionIcon={Settings}
          variant="config"
        />

        {/* Podcast Feed Configuration */}
        <DestinationCard
          title="Podcast Feed"
          icon={Rss}
          status="active"
          statusText="Active"
          details={[
            { label: "Feed URL", value: "masjidalhilal.com/feed" },
            { label: "Episodes", value: "127 published" },
          ]}
          actionLabel="Manage Feed"
          actionIcon={ExternalLink}
          variant="config"
        />
      </div>
    </div>
  );
};
