import { Cloud, ExternalLink, FileJson, RefreshCw, Rss, Search, Copy, Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyStatePanel } from "@/components/dashboard/EmptyStatePanel";
import type { PublishRecord } from "@/lib/publish-history";
import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/sonner";

type PublishedContentProps = {
  items: PublishRecord[];
  retryingItemId?: string | null;
  onRetryPublish: (item: PublishRecord) => void;
  onDeletePublished?: (item: PublishRecord) => void;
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
  onDeletePublished,
}: {
  item: PublishRecord;
  retryingItemId?: string | null;
  onRetryPublish: (item: PublishRecord) => void;
  onDeletePublished?: (item: PublishRecord) => void;
}) => {
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedField(null), 2000);
  };

  const getFileName = (path: string) => {
    return path.split('/').pop()?.replace('.json', '') || path;
  };

  return (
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
          <div className="flex items-center gap-2 group">
            <FileJson className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Job: {getFileName(item.jobFilePath)}</span>
            <button
              onClick={() => copyToClipboard(item.jobFilePath, 'job')}
              className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-secondary rounded"
              title="Copy full path"
            >
              {copiedField === 'job' ? (
                <Check className="h-3 w-3 text-green-600" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
          </div>
        )}
        {item.resultFilePath && (
          <div className="flex items-center gap-2 group">
            <FileJson className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Result: {getFileName(item.resultFilePath)}</span>
            <button
              onClick={() => copyToClipboard(item.resultFilePath, 'result')}
              className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-secondary rounded"
              title="Copy full path"
            >
              {copiedField === 'result' ? (
                <Check className="h-3 w-3 text-green-600" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
            </button>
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
            className="inline-flex items-center gap-1 rounded-full border border-green-600/30 bg-green-600/10 px-3 py-1 text-xs font-semibold text-green-700 hover:bg-green-600/20"
          >
            Open Target
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-full border-blue-600/30 bg-blue-600/10 text-blue-700 hover:bg-blue-600/15 hover:text-blue-800"
          onClick={() => onRetryPublish(item)}
          disabled={retryingItemId === item.id}
        >
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${retryingItemId === item.id ? "animate-spin" : ""}`} />
          {retryingItemId === item.id ? "Retrying..." : "Retry"}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="rounded-full border-red-600/40 bg-red-600/10 text-red-700 hover:bg-red-600/20 hover:text-red-800"
          onClick={() => {
            if (
              window.confirm(
                `Remove "${item.title}" from the Dashboard? This also deletes its local job and result files and cannot be undone.`,
              )
            ) {
              onDeletePublished?.(item);
            }
          }}
        >
          <Trash2 className="h-3.5 w-3.5 mr-1.5" />
          Delete
        </Button>
      </div>
    </div>
  );
};

export const PublishedContent = ({ items, retryingItemId, onRetryPublish, onDeletePublished }: PublishedContentProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      // Status filter
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }

      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        return (
          item.title.toLowerCase().includes(query) ||
          item.provider.toLowerCase().includes(query) ||
          item.targetLabel.toLowerCase().includes(query)
        );
      }

      return true;
    });
  }, [items, searchQuery, statusFilter]);

  const cloudItems = filteredItems.filter((item) => item.destination === "cloudDrive");
  const podcastItems = filteredItems.filter((item) => item.destination === "podcast");
  const failedItems = items.filter(item => item.status === "failed");

  const retryAllFailed = () => {
    if (failedItems.length === 0) {
      return;
    }
    if (
      !window.confirm(
        `Retry publishing ${failedItems.length} failed item${failedItems.length === 1 ? "" : "s"}?`,
      )
    ) {
      return;
    }
    failedItems.forEach(item => onRetryPublish(item));
    toast.success(`Retrying ${failedItems.length} failed publish${failedItems.length > 1 ? 'es' : ''}`);
  };

  return (
    <>
      {/* Search and Filter Bar */}
      <div className="glass-card mb-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by title, provider, or target..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-10 rounded-full"
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "rounded-full",
                statusFilter === "all" ? "bg-primary text-primary-foreground" : ""
              )}
              onClick={() => setStatusFilter("all")}
            >
              All
            </Button>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "rounded-full",
                statusFilter === "published" ? "bg-green-600 text-white" : ""
              )}
              onClick={() => setStatusFilter("published")}
            >
              Published
            </Button>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                "rounded-full",
                statusFilter === "failed" ? "bg-red-700 text-white" : ""
              )}
              onClick={() => setStatusFilter("failed")}
            >
              Failed
            </Button>
            {failedItems.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full border-orange-600/40 bg-orange-600/10 text-orange-700 hover:bg-orange-600/20"
                onClick={retryAllFailed}
              >
                <RefreshCw className="h-3.5 w-3.5 mr-1" />
                Retry All Failed ({failedItems.length})
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Stats Cards - Dashboard Style */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
        {/* Podcast Feed Card */}
        <div className="glass-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="rounded-2xl bg-violet-500/10 p-3 text-violet-700">
              <Rss className="h-6 w-6" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-foreground">Podcast Feed</h3>
              <p className="text-sm text-muted-foreground">Captivate episodes</p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-foreground">{podcastItems.length}</div>
              <div className="text-xs text-muted-foreground">published</div>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold border",
              podcastItems.length > 0 
                ? "bg-green-500/15 text-green-700 border-green-500/30" 
                : "bg-slate-100 text-slate-600 border-slate-300/50"
            )}>
              <div className={cn("w-2 h-2 rounded-full", podcastItems.length > 0 ? "bg-green-600 animate-pulse" : "bg-slate-400")} />
              {podcastItems.length > 0 ? "Active" : "No items"}
            </span>
            {podcastItems.length > 0 && (
              <span className="text-muted-foreground">
                Latest: {new Date(podcastItems[0].publishedAt).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>

        {/* Cloud Drive Card */}
        <div className="glass-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="rounded-2xl bg-sky-500/10 p-3 text-sky-700">
              <Cloud className="h-6 w-6" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-foreground">Cloud Drive</h3>
              <p className="text-sm text-muted-foreground">Dropbox archive</p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-foreground">{cloudItems.length}</div>
              <div className="text-xs text-muted-foreground">exported</div>
            </div>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-semibold border",
              cloudItems.length > 0 
                ? "bg-green-500/15 text-green-700 border-green-500/30" 
                : "bg-slate-100 text-slate-600 border-slate-300/50"
            )}>
              <div className={cn("w-2 h-2 rounded-full", cloudItems.length > 0 ? "bg-green-600 animate-pulse" : "bg-slate-400")} />
              {cloudItems.length > 0 ? "Active" : "No items"}
            </span>
            {cloudItems.length > 0 && (
              <span className="text-muted-foreground">
                Latest: {new Date(cloudItems[0].publishedAt).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Podcast Feed Items - Stacked Vertically */}
      {podcastItems.length > 0 && (
        <div className="glass-card mb-4">
          <div className="flex items-center gap-3 mb-4 pb-3 border-b border-border/30">
            <div className="rounded-full bg-violet-500/10 p-2 text-violet-700">
              <Rss className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Podcast Feed Items</h3>
              <p className="text-xs text-muted-foreground">{podcastItems.length} published episode{podcastItems.length > 1 ? "s" : ""}</p>
            </div>
          </div>
          <div className="space-y-3">
            {podcastItems.map((item) => (
              <PublishedItemCard
                key={item.id}
                item={item}
                retryingItemId={retryingItemId}
                onRetryPublish={onRetryPublish}
                onDeletePublished={onDeletePublished}
              />
            ))}
          </div>
        </div>
      )}

      {/* Cloud Drive Items - Stacked Below */}
      {cloudItems.length > 0 && (
        <div className="glass-card mb-4">
          <div className="flex items-center gap-3 mb-4 pb-3 border-b border-border/30">
            <div className="rounded-full bg-sky-500/10 p-2 text-sky-700">
              <Cloud className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Cloud Drive Items</h3>
              <p className="text-xs text-muted-foreground">{cloudItems.length} exported file{cloudItems.length > 1 ? "s" : ""}</p>
            </div>
          </div>
          <div className="space-y-3">
            {cloudItems.map((item) => (
              <PublishedItemCard
                key={item.id}
                item={item}
                retryingItemId={retryingItemId}
                onRetryPublish={onRetryPublish}
                onDeletePublished={onDeletePublished}
              />
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {podcastItems.length === 0 && cloudItems.length === 0 && (
        <div className="glass-card">
          <EmptyStatePanel
            icon={Rss}
            title="No Published Items"
            description="No published content yet."
            detail="Approved and published audio files will appear here once the publishing flow is active."
          />
        </div>
      )}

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
