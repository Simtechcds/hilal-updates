import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { getCategoryThumbnail } from "@/lib/constants";
import { getProxiedAudioUrl } from "@/lib/api-client";
import { formatSastDateTime } from "@/lib/automation-ui";
import type { AutoPublishReviewCard } from "@/hooks/use-auto-publish-review";
import { cn } from "@/lib/utils";

type AutoPublishReviewProps = {
  items: AutoPublishReviewCard[];
  loading: boolean;
  error: string | null;
  actingId: string | null;
  onApprove: (id: string) => Promise<void>;
  onRepublish: (id: string) => Promise<void>;
};

const destinationLabel = (destination: string) =>
  destination === "podcast" ? "Captivate" : destination === "cloudDrive" ? "Dropbox" : destination;

export const AutoPublishReview = ({
  items,
  loading,
  error,
  actingId,
  onApprove,
  onRepublish,
}: AutoPublishReviewProps) => {
  const approve = async (item: AutoPublishReviewCard) => {
    try {
      await onApprove(item.id);
      toast.success("Approved", { description: `${item.title} can leave the review list.` });
    } catch (err) {
      toast.error("Could not approve", {
        description: err instanceof Error ? err.message : "Try again.",
      });
    }
  };

  const republish = async (item: AutoPublishReviewCard) => {
    try {
      await onRepublish(item.id);
      toast.success("Sent again", {
        description: `${item.title} was uploaded again. Listen once more, then approve if it is right.`,
      });
    } catch (err) {
      toast.error("Re-publish did not finish", {
        description: err instanceof Error ? err.message : "The lecture is still in this list.",
      });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Auto-published lectures</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          These were uploaded by the automatic run. Approve a lecture if it sounds right.
          Re-publish if the audio is incomplete or the wrong file. Approved lectures leave this list.
        </p>
      </div>

      {loading && (
        <div className="flex items-center gap-2 rounded-2xl border border-border/40 bg-white/75 px-4 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading auto-published lectures…
        </div>
      )}

      {!loading && error && (
        <div className="rounded-2xl border border-amber-600/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-950">
          {error}
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-2xl border border-border/40 bg-white/75 px-4 py-8 text-center">
          <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-700" />
          <p className="mt-2 text-sm font-medium text-foreground">Nothing waiting</p>
          <p className="mt-1 text-sm text-muted-foreground">
            New lectures from the automatic run will show here for a listen.
          </p>
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => {
          const busy = actingId === item.id;
          const audioSrc = getProxiedAudioUrl(item.audioUrl);
          const when = formatSastDateTime(item.republishedAt || item.publishedAt);

          return (
            <article
              key={item.id}
              className="rounded-2xl border border-border/40 bg-white/80 p-4 shadow-sm"
            >
              <div className="flex gap-3">
                <img
                  src={getCategoryThumbnail(item.category || item.album)}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-snug text-foreground">{item.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {[item.speaker, item.category, item.year].filter(Boolean).join(" · ")}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {[item.source, when, item.republishedAt ? "sent again" : "auto-published"].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>

              {item.destinations && item.destinations.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {item.destinations.map((destination) => (
                    <span
                      key={`${item.id}-${destination.destination}`}
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-semibold",
                        destination.status === "failed"
                          ? "border-red-500/30 bg-red-500/10 text-red-700"
                          : "border-emerald-600/30 bg-emerald-600/10 text-emerald-800",
                      )}
                    >
                      {destinationLabel(destination.destination)} {destination.status === "failed" ? "failed" : "published"}
                    </span>
                  ))}
                </div>
              )}

              {item.destinations?.some((destination) => destination.errorMessage) && (
                <p className="mt-2 text-xs text-red-700">
                  {item.destinations.find((destination) => destination.errorMessage)?.errorMessage}
                </p>
              )}

              {audioSrc && (
                <audio controls preload="none" src={audioSrc} className="mt-3 h-9 w-full" />
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="rounded-lg"
                  disabled={busy}
                  onClick={() => void approve(item)}
                >
                  {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />}
                  Approve
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-lg border-amber-600/30 bg-amber-600/10 text-amber-900 hover:bg-amber-600/15"
                  disabled={busy || !item.audioUrl}
                  onClick={() => void republish(item)}
                >
                  <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", busy && "animate-spin")} />
                  Re-publish
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
