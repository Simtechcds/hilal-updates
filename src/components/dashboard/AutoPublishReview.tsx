import { useMemo, useState } from "react";
import { CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { getCategoryThumbnail } from "@/lib/constants";
import { getProxiedAudioUrl } from "@/lib/api-client";
import { formatSastDateTime } from "@/lib/automation-ui";
import type { AutoPublishReviewCard, AutoRunReview, AutoRunRow, ReplacePublishedInput } from "@/hooks/use-auto-publish-review";
import type { SourceScanSummary } from "@/lib/audio-sources/types";
import { publishedReviewSplit, reviewWindow } from "@/lib/published-review-split";
import { cn } from "@/lib/utils";

type AutoPublishReviewProps = {
  items: AutoPublishReviewCard[];
  run: AutoRunReview | null;
  scanResults?: SourceScanSummary[];
  loading: boolean;
  error: string | null;
  actingId: string | null;
  onApprove: (id: string) => Promise<void>;
  onRepublish: (id: string, edits?: { title?: string; speaker?: string; category?: string }) => Promise<void>;
  onReplace: (input: ReplacePublishedInput) => Promise<void>;
};

const RunList = ({ rows, empty }: { rows: AutoRunRow[]; empty: string }) => {
  if (rows.length === 0) {
    return <p className="px-3 py-4 text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <ul className="max-h-80 divide-y divide-border/40 overflow-y-auto">
      {rows.map((row, index) => (
        <li key={`${row.title}-${row.source}-${index}`} className="px-3 py-2.5">
          <p className="text-sm font-medium leading-snug text-foreground">{row.title}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {[row.source, row.reason].filter(Boolean).join(" · ")}
          </p>
        </li>
      ))}
    </ul>
  );
};

const PublishedList = ({
  rows,
  empty,
  replacingTitle,
  query,
  choices,
  actingId,
  onQuery,
  onStart,
  onCancel,
  onUse,
}: {
  rows: AutoRunRow[];
  empty: string;
  replacingTitle: string | null;
  query: string;
  choices: AutoRunRow[];
  actingId: string | null;
  onQuery: (value: string) => void;
  onStart: (title: string) => void;
  onCancel: () => void;
  onUse: (row: AutoRunRow, audioUrl: string) => Promise<void>;
}) => {
  if (rows.length === 0) {
    return <p className="px-3 py-4 text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <ul className="max-h-80 divide-y divide-border/40 overflow-y-auto">
      {rows.map((row, index) => {
        const open = replacingTitle === row.title;
        const busy = actingId === row.title;
        const canReplace = Boolean(row.section || row.recordedAt);
        return (
          <li key={`${row.title}-${row.source}-${index}`} className="px-3 py-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-medium leading-snug text-foreground">{row.title}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {[row.source, row.reason].filter(Boolean).join(" · ")}
                </p>
              </div>
              {canReplace && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 shrink-0 rounded-lg border-amber-600/30 bg-amber-600/10 px-2 text-xs text-amber-900 hover:bg-amber-600/15"
                  disabled={busy || (Boolean(replacingTitle) && !open)}
                  onClick={() => (open ? onCancel() : onStart(row.title))}
                >
                  {busy ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : null}
                  {open ? "Cancel" : "Replace"}
                </Button>
              )}
            </div>
            {open && (
              <div className="mt-2 space-y-2 rounded-xl border border-amber-700/15 bg-amber-50/80 p-2">
                <p className="text-[11px] text-amber-950">
                  Choose the correct audio. The file already in this category is removed, then this one is published.
                </p>
                <input
                  value={query}
                  onChange={(event) => onQuery(event.target.value)}
                  placeholder="Find the correct audio"
                  className="h-8 w-full rounded-lg border border-border/60 bg-white px-2 text-sm outline-none"
                />
                {query.trim().length < 2 ? (
                  <p className="text-[11px] text-muted-foreground">Type the lecture that has the correct audio.</p>
                ) : choices.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">No audio in the latest scan matches that search.</p>
                ) : (
                  <ul className="space-y-1">
                    {choices.map((choice) => (
                      <li key={`${choice.title}-${choice.audioUrl}`}>
                        <button
                          type="button"
                          className="w-full rounded-lg px-2 py-1.5 text-left hover:bg-white disabled:opacity-60"
                          disabled={busy || !choice.audioUrl}
                          onClick={() => void onUse(row, choice.audioUrl || "")}
                        >
                          <span className="block text-xs font-medium text-foreground">{choice.title}</span>
                          <span className="block text-[11px] text-muted-foreground">{choice.source}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};

const destinationLabel = (destination: string) =>
  destination === "podcast" ? "Captivate" : destination === "cloudDrive" ? "Dropbox" : destination;

const windowCount = (windowed: { visible: unknown[]; older: number }) =>
  windowed.older > 0 ? `${windowed.visible.length} of ${windowed.visible.length + windowed.older}` : windowed.visible.length;

const LoadEarlier = ({ count, onClick }: { count: number; onClick: () => void }) => (
  <div className="border-t border-border/40 px-3 py-2">
    <Button type="button" size="sm" variant="outline" className="h-8 w-full rounded-lg text-xs" onClick={onClick}>
      Load earlier lectures ({count})
    </Button>
  </div>
);

export const AutoPublishReview = ({
  items,
  run,
  scanResults = [],
  loading,
  error,
  actingId,
  onApprove,
  onRepublish,
  onReplace,
}: AutoPublishReviewProps) => {
  const [replacingTitle, setReplacingTitle] = useState<string | null>(null);
  const [replacementQuery, setReplacementQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", speaker: "", category: "" });
  const [publishedMonths, setPublishedMonths] = useState(1);
  const [waitingMonths, setWaitingMonths] = useState(1);
  const scanned = useMemo(() => publishedReviewSplit(scanResults), [scanResults]);
  const hasScan = scanned.updated.length > 0 || scanned.notUpdated.length > 0;
  const updated = hasScan ? scanned.updated : (run?.updated ?? []);
  const notUpdated = hasScan ? scanned.notUpdated : (run?.notUpdated ?? []);
  const publishedWindow = useMemo(() => reviewWindow(updated, publishedMonths), [updated, publishedMonths]);
  const waitingWindow = useMemo(() => reviewWindow(notUpdated, waitingMonths), [notUpdated, waitingMonths]);
  const approve = async (item: AutoPublishReviewCard) => {
    try {
      await onApprove(item.id);
      toast.success("Marked correct", { description: `${item.title} stays published.` });
    } catch (err) {
      toast.error("Could not approve", {
        description: err instanceof Error ? err.message : "Try again.",
      });
    }
  };

  const republish = async (item: AutoPublishReviewCard, edits?: { title?: string; speaker?: string; category?: string }) => {
    try {
      await onRepublish(item.id, edits);
      toast.success("Audio replaced", {
        description: `${edits?.title || item.title}: the old audio was removed and this version was published in its place.`,
      });
      setEditingId(null);
    } catch (err) {
      toast.error("Replace did not finish", {
        description: err instanceof Error ? err.message : "The lecture is still in this list.",
      });
    }
  };

  const replacementChoices = useMemo(() => {
    const pool = [...notUpdated, ...updated].filter((row) => row.audioUrl && row.title !== replacingTitle);
    const query = replacementQuery.trim().toLowerCase();
    if (query.length < 2) return [];
    return pool.filter((row) => `${row.title} ${row.source ?? ""}`.toLowerCase().includes(query)).slice(0, 8);
  }, [notUpdated, updated, replacingTitle, replacementQuery]);

  const replaceWith = async (row: AutoRunRow, audioUrl: string) => {
    try {
      await onReplace({
        title: row.title,
        audioUrl,
        section: row.section,
        recordedAt: row.recordedAt,
      });
      toast.success("Audio replaced", {
        description: `${row.title}: the old audio was removed and the selected file was published in its place.`,
      });
      setReplacingTitle(null);
      setReplacementQuery("");
    } catch (err) {
      toast.error("Replace did not finish", {
        description: err instanceof Error ? err.message : "The old audio is still published.",
      });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">Auto publish</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Lectures the automatic run published are saved here. The lists show about the last month. Load earlier lectures when you need an older file.
          Change the title, speaker, or category if something is wrong, then re-publish. Re-publish removes the old audio and publishes this version in its place.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-emerald-700/20 bg-white/80">
          <div className="flex items-center justify-between gap-2 border-b border-emerald-700/10 px-3 py-2.5">
            <h3 className="text-sm font-semibold text-emerald-900">Published</h3>
            <span className="text-xs font-semibold text-emerald-800">{windowCount(publishedWindow)}</span>
          </div>
          <PublishedList
            rows={publishedWindow.visible}
            empty={publishedWindow.older > 0 ? "Nothing from the last month." : "No published lectures are in the latest scan."}
            replacingTitle={replacingTitle}
            query={replacementQuery}
            choices={replacementChoices}
            actingId={actingId}
            onQuery={setReplacementQuery}
            onStart={(title) => {
              setReplacingTitle(title);
              setReplacementQuery("");
            }}
            onCancel={() => {
              setReplacingTitle(null);
              setReplacementQuery("");
            }}
            onUse={replaceWith}
          />
          {publishedWindow.older > 0 && (
            <LoadEarlier count={publishedWindow.older} onClick={() => setPublishedMonths((months) => months + 1)} />
          )}
        </section>
        <section className="overflow-hidden rounded-2xl border border-amber-700/20 bg-white/80">
          <div className="flex items-center justify-between gap-2 border-b border-amber-700/10 px-3 py-2.5">
            <h3 className="text-sm font-semibold text-amber-950">Not published</h3>
            <span className="text-xs font-semibold text-amber-900">{windowCount(waitingWindow)}</span>
          </div>
          <RunList
            rows={waitingWindow.visible}
            empty={waitingWindow.older > 0 ? "Nothing from the last month is still unpublished." : "Nothing in the latest scan is still unpublished."}
          />
          {waitingWindow.older > 0 && (
            <LoadEarlier count={waitingWindow.older} onClick={() => setWaitingMonths((months) => months + 1)} />
          )}
        </section>
      </div>
      {run?.at && !hasScan && (
        <p className="text-[11px] text-muted-foreground">
          Last automatic run {formatSastDateTime(run.at)}
          {run.stoppedForCutoff ? " · stopped early, so later files were not checked" : ""}
        </p>
      )}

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
            A lecture appears here after the next automatic publish. The scan lists above are from MEGA and the Masjid Site.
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

              {editingId === item.id && (
                <div className="mt-3 grid gap-2">
                  <input
                    value={draft.title}
                    onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                    aria-label="Title"
                    className="h-8 w-full rounded-lg border border-border/60 bg-white px-2 text-sm outline-none"
                  />
                  <input
                    value={draft.speaker}
                    onChange={(event) => setDraft((current) => ({ ...current, speaker: event.target.value }))}
                    aria-label="Speaker"
                    className="h-8 w-full rounded-lg border border-border/60 bg-white px-2 text-sm outline-none"
                  />
                  <input
                    value={draft.category}
                    onChange={(event) => setDraft((current) => ({ ...current, category: event.target.value }))}
                    aria-label="Category"
                    className="h-8 w-full rounded-lg border border-border/60 bg-white px-2 text-sm outline-none"
                  />
                </div>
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
                  className="rounded-lg"
                  disabled={busy}
                  onClick={() => {
                    if (editingId === item.id) {
                      setEditingId(null);
                      return;
                    }
                    setEditingId(item.id);
                    setDraft({ title: item.title, speaker: item.speaker, category: item.category });
                  }}
                >
                  {editingId === item.id ? "Cancel changes" : "Change"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-lg border-amber-600/30 bg-amber-600/10 text-amber-900 hover:bg-amber-600/15"
                  disabled={busy || !item.audioUrl}
                  onClick={() => void republish(item, editingId === item.id ? draft : undefined)}
                >
                  <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", busy && "animate-spin")} />
                  {editingId === item.id ? "Re-publish changes" : "Replace audio"}
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
