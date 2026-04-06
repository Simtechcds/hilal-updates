import { Cloud, ExternalLink, FileJson, RefreshCw, Rss } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyStatePanel } from "@/components/dashboard/EmptyStatePanel";
import type { PublishRecord } from "@/lib/publish-history";

type PublishedContentProps = {
  items: PublishRecord[];
  retryingItemId?: string | null;
  onRetryPublish: (item: PublishRecord) => void;
};

const statusStyles: Record<string, string> = {
  queued: "border-amber-500/30 bg-amber-500/10 text-amber-700",
  "dry-run": "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 shadow-sm",
  published: "border-green-600/30 bg-green-600/10 text-green-700",
  failed: "border-red-700/30 bg-red-700/10 text-red-800",
};

const legendItems = [
  {
    key: "queued",
    label: "Queued",
    description: "The publish job has been created and is waiting to be processed or retried.",
  },
  {
    key: "dry-run",
    label: "Dry Run",
    description: "The system tested the publish flow and generated files, but did not push live to the platform yet.",
  },
  {
    key: "published",
    label: "Published",
    description: "The destination completed successfully and the audio was sent to the selected target.",
  },
  {
    key: "failed",
    label: "Failed",
    description: "The publish attempt did not complete. Review the result details and use Retry Publish if needed.",
  },
] as const;

const PublishedItemCard = ({
  item,
  retryingItemId,
  onRetryPublish,
}: {
  item: PublishRecord;
  retryingItemId?: string | null;
  onRetryPublish: (item: PublishRecord) => void;
}) => (
  <div className="rounded-2xl border border-border/50 bg-secondary/20 p-4">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate font-medium text-foreground">{item.title}</p>
        <p className="text-sm text-muted-foreground">{item.provider} · {item.targetLabel}</p>
      </div>
      <span className={`inline-flex shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${statusStyles[item.status] ?? statusStyles.published}`}>
        {item.status === "dry-run" ? "Dry Run" : item.status.charAt(0).toUpperCase() + item.status.slice(1)}
      </span>
    </div>

    <div className="mt-3 space-y-1 text-xs text-muted-foreground">
      {item.jobFilePath && (
        <div className="flex items-start gap-2">
          <FileJson className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="break-all">Job: {item.jobFilePath}</span>
        </div>
      )}
      {item.resultFilePath && (
        <div className="flex items-start gap-2">
          <FileJson className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span className="break-all">Result: {item.resultFilePath}</span>
        </div>
      )}
      {item.errorMessage && <p className="text-red-700">{item.errorMessage}</p>}
    </div>

    <div className="mt-4 flex flex-wrap items-center gap-2">
      {item.targetUrl && (
        <a
          href={item.targetUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-xs font-semibold text-inherit"
        >
          Open Target
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
      <Button
        variant="outline"
        size="sm"
        className="rounded-full border-blue-600/30 bg-blue-600/10 text-blue-700 hover:bg-blue-600/15 hover:text-blue-800"
        onClick={() => onRetryPublish(item)}
        disabled={retryingItemId === item.id}
      >
        <RefreshCw className={`h-3.5 w-3.5 ${retryingItemId === item.id ? "animate-spin" : ""}`} />
        {retryingItemId === item.id ? "Retrying..." : "Retry Publish"}
      </Button>
    </div>
  </div>
);

export const PublishedContent = ({ items, retryingItemId, onRetryPublish }: PublishedContentProps) => {
  const cloudItems = items.filter((item) => item.destination === "cloudDrive");
  const podcastItems = items.filter((item) => item.destination === "podcast");

  return (
    <>
      <div className="glass-card">
        <h2 className="mb-5 font-semibold text-foreground">Export Summary</h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {cloudItems.length === 0 ? (
            <EmptyStatePanel
              icon={Cloud}
              title="Drive Archive"
              description="No exported archive files yet."
              detail="Approved and exported audio files will appear here once the publishing flow is active."
            />
          ) : (
            <div className="rounded-3xl border border-border/60 bg-background/90 p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-3">
                <div className="rounded-full bg-sky-500/10 p-3 text-sky-700">
                  <Cloud className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">Drive Archive</h3>
                  <p className="text-sm text-muted-foreground">{cloudItems.length} exported item{cloudItems.length > 1 ? "s" : ""}</p>
                </div>
              </div>
              <div className="space-y-3">
                {cloudItems.slice(0, 3).map((item) => (
                  <PublishedItemCard
                    key={item.id}
                    item={item}
                    retryingItemId={retryingItemId}
                    onRetryPublish={onRetryPublish}
                  />
                ))}
              </div>
            </div>
          )}
          {podcastItems.length === 0 ? (
            <EmptyStatePanel
              icon={Rss}
              title="Podcast Feed"
              description="No published feed items yet."
              detail="The latest published episode and feed activity will show here after your first successful publish."
            />
          ) : (
            <div className="rounded-3xl border border-border/60 bg-background/90 p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-3">
                <div className="rounded-full bg-violet-500/10 p-3 text-violet-700">
                  <Rss className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">Podcast Feed</h3>
                  <p className="text-sm text-muted-foreground">{podcastItems.length} published item{podcastItems.length > 1 ? "s" : ""}</p>
                </div>
              </div>
              <div className="space-y-3">
                {podcastItems.slice(0, 3).map((item) => (
                  <PublishedItemCard
                    key={item.id}
                    item={item}
                    retryingItemId={retryingItemId}
                    onRetryPublish={onRetryPublish}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="glass-card mt-4 bg-background/95 shadow-lg backdrop-blur-xl">
        <div className="mb-3">
          <h3 className="font-semibold text-foreground">Badge Legend</h3>
          <p className="mt-1 text-sm text-slate-700">
            Quick guide for publish status badges.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {legendItems.map((item) => (
            <div key={item.key} className="rounded-2xl border border-white/70 bg-background/90 shadow-sm p-3">
              <div className="flex items-start gap-3">
                <span className={`inline-flex shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${statusStyles[item.key]}`}>
                  {item.label}
                </span>
                <p className="text-sm leading-6 text-slate-700">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};
