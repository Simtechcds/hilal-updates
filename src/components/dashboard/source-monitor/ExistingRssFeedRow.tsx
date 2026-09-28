import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { clearPreviewButtonClass, existingAudioResultStyles, neutralSlateButtonClass } from "./constants";
import type { ExistingAudioFeed, ExistingAudioScanResult } from "./types";
import { formatDateBadge, isCustomExistingAudioFeed } from "./utils";

type ExistingRssFeedRowProps = {
  feed: ExistingAudioFeed;
  result?: ExistingAudioScanResult;
  editingExistingSources: boolean;
  onUpdateFeed: (id: string, key: "category" | "url", value: string) => void;
  onToggleFeed: (id: string, enabled: boolean) => void;
  onRemoveFeed: (id: string) => void;
  onClearResult: (feedId: string) => void;
};

export const ExistingRssFeedRow = ({
  feed,
  result,
  editingExistingSources,
  onUpdateFeed,
  onToggleFeed,
  onRemoveFeed,
  onClearResult,
}: ExistingRssFeedRowProps) => (
  <div
    className={cn(
      "rounded-2xl border px-3 py-3 transition-all",
      feed.enabled ? "border-border/60 bg-white/75" : "border-slate-400/50 bg-slate-100/60",
    )}
  >
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {editingExistingSources ? (
            <Input
              value={feed.category}
              onChange={(event) => onUpdateFeed(feed.id, "category", event.target.value)}
              className={cn(
                "h-10 rounded-xl sm:min-w-[220px]",
                feed.enabled
                  ? "border-green-700/30 bg-green-700/10 text-green-800"
                  : "border-slate-400/50 bg-slate-200 text-slate-700",
              )}
              disabled={!editingExistingSources}
            />
          ) : (
            <div
              className={cn(
                "inline-flex h-10 max-w-full items-center rounded-xl px-3 text-sm font-medium",
                feed.enabled
                  ? "border border-green-700/30 bg-green-700/10 text-green-800"
                  : "border border-slate-500/40 bg-slate-200 text-slate-700",
              )}
            >
              {feed.category}
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {editingExistingSources && isCustomExistingAudioFeed(feed.id) && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className={cn("h-9 w-9 rounded-lg", neutralSlateButtonClass)}
              onClick={() => onRemoveFeed(feed.id)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          {feed.enabled && result && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn("rounded-lg", clearPreviewButtonClass)}
              onClick={() => onClearResult(feed.id)}
            >
              Clear
            </Button>
          )}
          <Switch
            checked={feed.enabled}
            onCheckedChange={(enabled) => onToggleFeed(feed.id, enabled)}
            className="data-[state=checked]:bg-primary"
          />
        </div>
      </div>

      {editingExistingSources ? (
        <Input
          value={feed.url}
          onChange={(event) => onUpdateFeed(feed.id, "url", event.target.value)}
          className={cn(
            "h-10 rounded-xl",
            feed.enabled
              ? "border-border/60 bg-background"
              : "border-slate-400/50 bg-slate-100 text-slate-600",
          )}
          disabled={!editingExistingSources}
        />
      ) : (
        <div
          className={cn(
            "rounded-xl border px-3 py-2 text-sm break-all",
            feed.enabled
              ? "border-border/50 bg-white/75 text-muted-foreground"
              : "border-slate-400/50 bg-slate-100 text-slate-600",
          )}
        >
          {feed.url}
        </div>
      )}
    </div>

    {feed.enabled ? (
      result ? (
        <div className={cn("mt-3 rounded-2xl border p-3", existingAudioResultStyles[result.status])}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-current/20 px-2 py-0.5 text-[11px] font-medium uppercase">
                  RSS
                </span>
              </div>
              <p className="mt-1 text-sm">{result.message}</p>
            </div>
            <span className="break-all text-xs opacity-80 sm:max-w-[55%]">{feed.url.replace(/^https?:\/\//, "")}</span>
          </div>

          {result.items.length > 0 && (
            <div className="mt-3 space-y-2">
              {[...result.items]
                .sort((left, right) => (right.date ?? "").localeCompare(left.date ?? ""))
                .map((item) => (
                <div
                  key={`${feed.id}-${item.category ?? "item"}-${item.title}`}
                  className="rounded-xl border border-border/40 bg-white/75 px-3 py-2 text-sm text-foreground"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {item.category && (
                      <span className="rounded-full border border-green-700/30 bg-green-700/10 px-2.5 py-1 text-[11px] font-medium text-green-800">
                        {item.category}
                      </span>
                    )}
                    {item.date && (
                      <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-600">
                        {formatDateBadge(item.date)}
                      </span>
                    )}
                    <span>{item.title}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 rounded-2xl border border-border/50 bg-white/75 px-3 py-3 text-sm text-muted-foreground">
          Scan Existing to preview the latest RSS items for this feed.
        </div>
      )
    ) : (
      <div className="mt-3 rounded-2xl border border-slate-400/40 bg-slate-100/80 px-3 py-3 text-sm text-slate-600">
        This feed is off. Turn it on to show the URL and RSS preview.
      </div>
    )}
  </div>
);
