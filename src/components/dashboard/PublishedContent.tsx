import { CheckCircle2, ChevronRight, Download, Eye, FileJson, LayoutDashboard, RefreshCw, Rss, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyStatePanel } from "@/components/dashboard/EmptyStatePanel";
import type { PublishRecord } from "@/lib/publish-history";
import { useState, useMemo } from "react";
import { cn } from "@/lib/utils";
import { formatPublishDate, formatPublishTime } from "@/lib/format-utils";

type PublishedContentProps = {
  items: PublishRecord[];
  retryingItemId?: string | null;
  onRetryPublish: (item: PublishRecord) => void;
  onDeletePublished?: (item: PublishRecord) => void;
};

const JobRow = ({ item, onDeletePublished, onRetryPublish, retryingItem, forceExpanded, onExpanded }: { 
  item: PublishRecord; 
  onDeletePublished?: (item: PublishRecord) => void;
  onRetryPublish?: (item: PublishRecord) => void;
  retryingItem?: boolean;
  forceExpanded?: boolean;
  onExpanded?: (id: string) => void;
}) => {
  const [expanded, setExpanded] = useState(false);
  const isFailed = item.status === "failed";

  // Allow Recent Activity arrow to expand this row
  const isExpanded = expanded || forceExpanded;

  const handleDownload = () => {
    if (!item.audioUrl) return;
    const link = document.createElement("a");
    link.href = item.audioUrl;
    link.download = `${item.title || "audio"}.mp3`.replace(/[^a-z0-9\s\-_]/gi, "");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const shortJobId = `job_${item.id.replace(/[^a-zA-Z0-9]/g, "_").substring(0, 15)}`;

  return (
    <>
      <div
        id={`job-row-${item.id}`}
        className={cn(
          "grid grid-cols-[1fr_2fr_1fr_1.5fr_1fr_1.5fr] items-center gap-4 border-b border-border/40 py-3 text-sm transition-colors",
          isExpanded ? "bg-muted/30" : "hover:bg-muted/20"
        )}>
        {/* Job ID — premium mono pill */}
        <div className="px-4">
          <span className={cn(
            "inline-flex items-center rounded-lg border px-2 py-1",
            "font-mono text-[10px] font-semibold tracking-tight",
            "border-indigo-500/25 bg-indigo-500/8 text-indigo-400",
            "shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] ring-1 ring-inset ring-indigo-500/10",
            "truncate max-w-full"
          )}>
            {shortJobId}
          </span>
        </div>

        {/* Title */}
        <div className="min-w-0">
          <div className="font-bold text-foreground truncate">{item.title}</div>
          <div className="text-xs text-muted-foreground truncate">{item.album} · {item.category} {item.year}</div>
        </div>

        {/* Status */}
        <div>
          <span className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
            isFailed
              ? "border-red-500/30 bg-red-500/10 text-red-500 shadow-[0_0_8px_rgba(239,68,68,0.15)]"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.12)]"
          )}>
            <span className={cn("h-1.5 w-1.5 rounded-full", isFailed ? "bg-red-500" : "bg-emerald-500")} />
            {isFailed ? "Failed" : "Done"}
          </span>
        </div>

        {/* Progress */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground w-9">{isFailed ? "0%" : "100%"}</span>
          <div className="h-1.5 flex-1 rounded-full bg-secondary overflow-hidden">
            <div
              className={cn("h-full rounded-full transition-all", isFailed ? "bg-red-500 w-2" : "bg-emerald-500 w-full")}
            />
          </div>
        </div>

        {/* Submitted */}
        <div className="text-xs text-muted-foreground leading-relaxed">
          {formatPublishDate(item.publishedAt)}
          <br />
          {formatPublishTime(item.publishedAt)}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 px-4 justify-end">
          <Button
            variant="outline"
            size="sm"
            className={cn(
              "h-8 rounded-lg text-xs font-medium shadow-sm transition-colors",
              isExpanded
                ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground"
                : "border-blue-600/30 bg-blue-600/10 text-blue-400 hover:bg-blue-600/20"
            )}
            onClick={() => {
              setExpanded(!expanded);
              onExpanded?.(item.id);
            }}
          >
            <Eye className="mr-1.5 h-3.5 w-3.5" />
            View
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 rounded-lg border-border/50 text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
            onClick={handleDownload}
            disabled={!item.audioUrl}
            title="Download Audio"
          >
            <Download className="h-3.5 w-3.5" />
          </Button>
          {isFailed && onRetryPublish && (
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-lg border-amber-500/30 text-amber-500 hover:bg-amber-500/10"
              onClick={() => onRetryPublish(item)}
              disabled={retryingItem}
              title="Retry Publish"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", retryingItem && "animate-spin")} />
            </Button>
          )}
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8 rounded-lg border-red-500/30 text-red-500 hover:bg-red-500/10"
            onClick={() => onDeletePublished?.(item)}
            title="Delete Record"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Accordion Content */}
      {isExpanded && (
        <div className="bg-muted/10 border-b border-border/40 p-4 pl-[calc(1rem+130px)]">
          {/* Published audio summary — read-only, no edit/process buttons needed */}
          <div className="flex items-center gap-3 rounded-xl border border-border/30 bg-background/60 px-3 py-2.5 mb-3">
            {item.thumbnail && (
              <img
                src={item.thumbnail}
                alt="Artwork"
                className="h-10 w-10 rounded-lg object-cover shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-foreground truncate">{item.title}</p>
              <p className="text-xs text-muted-foreground truncate">
                {item.speaker} · {item.album} · {item.year}
              </p>
            </div>
            <span className="text-[10px] font-medium text-muted-foreground shrink-0 border border-border/40 rounded px-2 py-0.5 bg-secondary/40">
              {item.destination === "cloudDrive" ? "Dropbox" : "Captivate"}
            </span>
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground rounded-xl border border-border/40 bg-background/60 p-3">
            <div className="flex items-center gap-2 mr-4">
              <span className="font-semibold text-foreground">Target:</span> {item.provider} / {item.targetLabel}
            </div>
            {item.targetUrl && (
              <a href={item.targetUrl} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">
                Open Target Link ↗
              </a>
            )}
            {item.jobFilePath && (
              <div className="flex items-center gap-1.5 mt-1 w-full text-slate-500">
                <FileJson className="h-3.5 w-3.5" /> {item.jobFilePath}
              </div>
            )}
            {item.errorMessage && (
              <div className="mt-1 w-full text-red-500 font-medium">
                Error: {item.errorMessage}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export const PublishedContent = ({ items, retryingItemId, onRetryPublish, onDeletePublished }: PublishedContentProps) => {
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  const categories = useMemo(() => {
    // Derive unique categories from actual data — no hardcoded list
    const catSet = new Set(items.map(i => i.category).filter(Boolean));
    return Array.from(catSet).sort().map(cat => {
      const match = items.filter(item => item.category === cat);
      const done = match.filter(item => item.status !== "failed").length;
      return { name: cat, total: match.length, done };
    });
  }, [items]);

  const recentEvents = items.slice(0, 5);
  const doneCount = items.filter(i => i.status !== "failed").length;
  const failCount = items.filter(i => i.status === "failed").length;

  return (
    <div className="space-y-6">
      
      {/* Jobs Overview Dashboard */}
      <div className="glass-card bg-background/95 shadow-lg backdrop-blur-xl border border-border/50 rounded-2xl overflow-hidden p-0">
        <div className="p-4 border-b border-border/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-600">
              <LayoutDashboard className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-foreground">Jobs</h2>
              <p className="text-xs text-muted-foreground">Status & per-show progress - {items.length} tracked</p>
            </div>
          </div>
        </div>

        <div className="p-5">
          {/* Main Progress Bar */}
          <div className="h-3 w-full rounded-full bg-secondary overflow-hidden flex mb-3">
            <div 
              className="bg-green-500 h-full transition-all" 
              style={{ width: `${items.length > 0 ? (doneCount / items.length) * 100 : 0}%` }} 
            />
            <div 
              className="bg-red-500 h-full transition-all" 
              style={{ width: `${items.length > 0 ? (failCount / items.length) * 100 : 0}%` }} 
            />
          </div>
          
          <div className="flex items-center gap-4 text-xs font-medium mb-6">
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-500"></span> Done {doneCount}</span>
            <span className="flex items-center gap-1.5 text-muted-foreground"><span className="w-2 h-2 rounded-full bg-blue-500"></span> Processing 0</span>
            <span className="flex items-center gap-1.5 text-muted-foreground"><span className="w-2 h-2 rounded-full bg-amber-500"></span> Pending 0</span>
            <span className="flex items-center gap-1.5 text-red-600"><span className="w-2 h-2 rounded-full bg-red-500"></span> Failed {failCount}</span>
          </div>

          {/* Category Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {categories.map(cat => (
              <div
                key={cat.name}
                className={cn(
                  "relative rounded-xl p-3.5 overflow-hidden",
                  "border-2 border-border/40 bg-background/60",
                  "shadow-[0_2px_12px_rgba(0,0,0,0.18)] hover:shadow-[0_4px_20px_rgba(0,0,0,0.25)]",
                  "ring-1 ring-inset ring-white/5",
                  "transition-all duration-200 hover:border-border/60 hover:bg-background/80",
                )}
              >
                {/* subtle top accent line */}
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/30 to-transparent" />
                <div className="flex justify-between items-center mb-2.5">
                  <h3 className="text-sm font-bold text-foreground">{cat.name}</h3>
                  <span className="font-mono text-[10px] font-semibold text-muted-foreground bg-secondary/60 border border-border/40 rounded px-1.5 py-0.5">{cat.done}/{cat.total}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-secondary/80 overflow-hidden mb-2.5">
                  <div
                    className="bg-emerald-500 h-full rounded-full transition-all"
                    style={{ width: `${cat.total > 0 ? (cat.done / cat.total) * 100 : 0}%` }}
                  />
                </div>
                <div className="flex items-center gap-3 text-[10px] font-medium text-muted-foreground">
                  <span className="text-emerald-500 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> {cat.done} done</span>
                  <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-blue-500" /> 0 running</span>
                  <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> 0 pending</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      {recentEvents.length > 0 && (
        <div className="glass-card bg-background/95 shadow-lg backdrop-blur-xl border border-border/50 rounded-2xl overflow-hidden p-0">
          <div className="p-4 border-b border-border/40 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-600">
                <Rss className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-bold text-foreground text-sm">Recent Activity</h2>
                <p className="text-[11px] text-muted-foreground">Last {recentEvents.length} pipeline events</p>
              </div>
            </div>
          </div>
          <div className="p-4 space-y-2">
            {recentEvents.map(event => (
              <div
                key={`recent-${event.id}`}
                className={cn(
                  "flex items-center justify-between rounded-xl p-3",
                  "border-2 bg-background/50",
                  "shadow-[0_2px_8px_rgba(0,0,0,0.15)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.2)]",
                  "ring-1 ring-inset ring-white/5",
                  "transition-all duration-150 hover:bg-background/70",
                  event.status === "failed"
                    ? "border-red-500/25 hover:border-red-500/40"
                    : "border-emerald-500/20 hover:border-emerald-500/35",
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={cn(
                    "rounded-lg p-1.5 shrink-0",
                    event.status === "failed"
                      ? "bg-red-500/10 text-red-500 ring-1 ring-inset ring-red-500/20"
                      : "bg-emerald-500/10 text-emerald-500 ring-1 ring-inset ring-emerald-500/20"
                  )}>
                    {event.status === "failed" ? <XCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-foreground truncate">{event.title}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {event.category} · {event.year} · {formatPublishDate(event.publishedAt)} · {formatPublishTime(event.publishedAt)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 pl-4 shrink-0">
                  <span className={cn(
                    "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border",
                    event.status === "failed"
                      ? "border-red-500/30 bg-red-500/10 text-red-500"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
                  )}>
                    {event.status === "failed" ? "FAILED" : "DONE"}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-7 w-7 rounded-lg border-border/50 text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
                    title="Download audio"
                    disabled={!event.audioUrl}
                    onClick={() => {
                      if (!event.audioUrl) return;
                      const a = document.createElement("a");
                      a.href = event.audioUrl;
                      a.download = `${event.title || "audio"}.mp3`.replace(/[^a-z0-9\s\-_]/gi, "");
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                    }}
                  >
                    <Download className="h-3 w-3" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-7 w-7 rounded-lg border-border/50 text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
                    title="View in Jobs table"
                    onClick={() => {
                      setExpandedJobId(event.id);
                      setTimeout(() => {
                        document.getElementById(`job-row-${event.id}`)
                          ?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }, 50);
                    }}
                  >
                    <ChevronRight className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Jobs Table */}
      <div className="glass-card bg-background/95 shadow-lg backdrop-blur-xl border border-border/50 rounded-2xl overflow-hidden p-0">
        <div className="grid grid-cols-[1fr_2fr_1fr_1.5fr_1fr_1.5fr] gap-4 bg-secondary/40 border-b border-border/50 py-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <div className="px-4">JOB ID</div>
          <div>TITLE</div>
          <div>STATUS</div>
          <div>PROGRESS</div>
          <div>SUBMITTED</div>
          <div className="text-right px-4">ACTIONS</div>
        </div>
        
        {items.length === 0 ? (
          <div className="p-8">
            <EmptyStatePanel
              icon={Rss}
              title="No Jobs Found"
              description="No published content yet."
              detail="Approved and published audio files will appear here."
            />
          </div>
        ) : (
          <div className="flex flex-col">
            {items.map((item) => (
              <JobRow
                key={item.id}
                item={item}
                onDeletePublished={onDeletePublished}
                onRetryPublish={onRetryPublish}
                retryingItem={retryingItemId === item.id}
                forceExpanded={expandedJobId === item.id}
                onExpanded={(id) => setExpandedJobId(id)}
              />
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
