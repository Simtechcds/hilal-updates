import { Cloud, Rss } from "lucide-react";
import { EmptyStatePanel } from "@/components/dashboard/EmptyStatePanel";

export const PublishedContent = () => {
  return (
    <div className="glass-card">
      <h2 className="mb-5 font-semibold text-foreground">Export Summary</h2>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <EmptyStatePanel
          icon={Cloud}
          title="Drive Archive"
          description="No exported archive files yet."
          detail="Approved and exported audio files will appear here once the publishing flow is active."
        />
        <EmptyStatePanel
          icon={Rss}
          title="Podcast Feed"
          description="No published feed items yet."
          detail="The latest published episode and feed activity will show here after your first successful publish."
        />
      </div>
    </div>
  );
};
