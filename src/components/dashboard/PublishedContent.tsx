import { Cloud, Rss, FolderOpen, ExternalLink } from "lucide-react";
import { DestinationCard } from "./DestinationCard";

export const PublishedContent = () => {
  return (
    <div className="glass-card">
      <h2 className="font-semibold text-foreground mb-5">Export Summary</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Drive Archive Summary */}
        <DestinationCard
          title="Drive Archive"
          icon={Cloud}
          status="synced"
          statusText="All Synced"
          badge="127"
          details={[
            { label: "Last export", value: "2 hours ago" },
            { label: "Total size", value: "4.2GB" },
          ]}
          actionLabel="Open Folder"
          actionIcon={FolderOpen}
          variant="success"
        />

        {/* Podcast Published Summary */}
        <DestinationCard
          title="Podcast Feed"
          icon={Rss}
          status="synced"
          statusText="Live"
          badge="127"
          details={[
            { label: "Latest", value: "Jummah Bayaan 10 Jan" },
            { label: "Last published", value: "30 min ago" },
          ]}
          actionLabel="View Feed"
          actionIcon={ExternalLink}
          variant="success"
        />
      </div>
    </div>
  );
};
