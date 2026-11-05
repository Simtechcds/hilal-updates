import { useState, useRef, useCallback, useMemo, type ReactNode } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  Upload, Inbox, Radio, Building2, RefreshCw,
  Loader2, CheckCircle2, FolderOpen, Link2, AlertCircle, Cloud,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { toast } from "@/components/ui/sonner";
import { sortSourceScanItemsByNewest } from "@/lib/audio-sources/shared";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/types";
import type { AudioItem } from "@/types/dashboard";
import {
  buildMetadataFromAudioItem,
  isMetadataComplete,
  reviewMetadataFromDraft,
} from "@/lib/queue-workflow";
import { parseAudioTitle } from "@/lib/audio-utils";
import { Checkbox } from "@/components/ui/checkbox";
import { getLikelyLiveMasjidType } from "@/components/dashboard/source-monitor/utils";
import {
  likelyLiveMasjidTypeStyles,
  MEGA_SECTION_PRIORITY,
} from "@/components/dashboard/source-monitor/constants";
import type { LikelyLiveMasjidType } from "@/components/dashboard/source-monitor/types";
import {
  createPendingAudioItem,
  takeImportPreviewItems,
} from "@/components/dashboard/source-monitor/queue-helpers";
import { getMegaSection } from "@/components/dashboard/source-monitor/utils";
import { importRowAction, type ImportRowAction } from "@/lib/import-row-action";


// ─── Types ─────────────────────────────────────────────────────────────────

interface ImportTabProps {
  scanResults: SourceScanSummary[];
  isScanning: boolean;
  onRunScan: () => Promise<void>;
  onImport: (items: AudioItem[]) => Promise<void>;
  onOpenAutoReview?: () => void;
  catalogueWarning?: string | null;
}

interface InboxFile {
  id: string;
  name: string;
  size: number;
  audioUrl?: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────

const formatFileSize = (bytes: number) => {
  if (bytes <= 0) return "URL source";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const isItemReady = (result: SourceScanSummary, item: SourceScanSummary["items"][number]): boolean => {
  const draft = reviewMetadataFromDraft(buildMetadataFromAudioItem(createPendingAudioItem(result, item)));
  return isMetadataComplete(draft);
};

const importActionFor = (
  result: SourceScanSummary,
  item: SourceScanSummary["items"][number],
): ImportRowAction => importRowAction(item, isItemReady(result, item));

// ─── Panel: Local / URL ────────────────────────────────────────────────────

function LocalPanel({ onAddToInbox }: { onAddToInbox: (f: InboxFile) => void }) {
  const [tab, setTab] = useState<"drop" | "url">("drop");
  const [dropState, setDropState] = useState<"idle" | "over" | "ready">("idle");
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stageFile = (file: File | undefined | null) => {
    if (!file) return;
    const ok = file.type.startsWith("audio/") || /\.(mp3|wav|m4a|ogg|mpeg|aac|flac)$/i.test(file.name);
    if (!ok) { toast.error("Please choose an audio file (MP3, WAV, M4A…)"); return; }
    setStagedFile(file);
    setDropState("ready");
  };

  const addFileToInbox = () => {
    if (!stagedFile) return;
    setUploading(true);
    const audioUrl = URL.createObjectURL(stagedFile);
    setTimeout(() => {
      onAddToInbox({ id: `local-${Date.now()}`, name: stagedFile.name, size: stagedFile.size, audioUrl });
      setStagedFile(null);
      setDropState("idle");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setUploading(false);
      toast.success(`Added to inbox: ${stagedFile.name}`);
    }, 200);
  };

  const addUrlToInbox = () => {
    const url = urlInput.trim();
    if (!url) { toast.warning("Paste a direct audio URL first"); return; }
    try { new URL(url); } catch { toast.error("That doesn't look like a valid URL"); return; }
    const name = (() => {
      try { const u = new URL(url); return u.pathname.split("/").filter(Boolean).pop() || "audio.mp3"; }
      catch { return "audio.mp3"; }
    })();
    onAddToInbox({ id: `url-${Date.now()}`, name, size: 0, audioUrl: url });
    setUrlInput("");
    toast.success(`Added to inbox: ${name}`);
  };

  return (
    <div className={cn("glass-card p-5 flex flex-col", GLASS_BORDER)}>
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-green-600">
          <Upload className="w-4 h-4 text-white" />
        </div>
        <div>
          <p className="font-semibold text-[15px]">Local / URL</p>
          <p className="text-[12px] text-muted-foreground">Drop a file or paste a direct link</p>
        </div>
      </div>

      <div className="flex gap-1 bg-muted/50 rounded-lg p-1 max-w-fit mb-3">
        {([{ id: "drop" as const, label: "Drop File", Icon: Upload }, { id: "url" as const, label: "Paste URL", Icon: Link2 }]).map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)}
            className={cn("px-3 h-8 rounded-md text-[12px] font-medium inline-flex items-center gap-1.5 transition-all",
              tab === t.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
            <t.Icon className="w-3.5 h-3.5" />{t.label}
          </button>
        ))}
      </div>

      {tab === "drop" ? (
        <>
          <div onDragOver={(e) => { e.preventDefault(); setDropState("over"); }}
            onDragLeave={() => setDropState(stagedFile ? "ready" : "idle")}
            onDrop={(e) => { e.preventDefault(); stageFile(e.dataTransfer.files?.[0]); }}
            className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-6 text-center transition-all cursor-pointer flex-1"
            style={{ borderColor: dropState === "over" ? "hsl(var(--primary))" : "hsl(var(--border))", background: dropState === "over" ? "hsl(var(--primary)/0.04)" : "hsl(var(--muted)/0.3)" }}
            onClick={() => !stagedFile && fileInputRef.current?.click()}>
            {stagedFile ? (
              <>
                <CheckCircle2 className="w-5 h-5 text-green-600" />
                <div className="text-[12px] font-semibold px-2 break-all">{stagedFile.name}</div>
                <div className="text-[10px] text-muted-foreground">{formatFileSize(stagedFile.size)} · ready for inbox</div>
              </>
            ) : (
              <>
                <div className="text-[13px] font-semibold">Drag &amp; drop audio here</div>
                <div className="text-[11px] text-muted-foreground mt-1">.mp3 · .wav · .m4a · .ogg · .mpeg</div>
              </>
            )}
          </div>
          <input ref={fileInputRef} type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.mpeg,.aac,.flac" className="hidden"
            onChange={(e) => { stageFile(e.target.files?.[0]); e.target.value = ""; }} />
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => fileInputRef.current?.click()}
              className="flex-1 h-9 rounded-full border border-border/60 bg-muted/60 text-[12px] font-medium flex items-center justify-center gap-1.5 hover:bg-muted transition-all">
              <FolderOpen className="w-3.5 h-3.5" />Browse
            </button>
            <button type="button" disabled={!stagedFile || uploading} onClick={addFileToInbox}
              className="flex-1 h-9 rounded-full text-[12px] font-medium flex items-center justify-center gap-1.5 text-white disabled:opacity-50 transition-all"
              style={{ background: stagedFile ? "hsl(var(--primary))" : "#9ca3af" }}>
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Inbox className="w-3.5 h-3.5" />}
              {uploading ? "Saving…" : "Add to Inbox"}
            </button>
          </div>
          <div className="mt-3 text-[11px] text-muted-foreground space-y-0.5">
            <p className="font-medium">Supported: MP3, WAV, M4A, OGG, MPEG</p>
            <p>Files are staged to Inbox until you Import.</p>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-2">
          <input type="url" value={urlInput} onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addUrlToInbox()}
            placeholder="https://example.com/file.mp3"
            className="w-full h-10 rounded-lg border border-border/60 bg-muted/40 px-3 text-[13px] outline-none focus:ring-2 focus:ring-primary/30" />
          <button type="button" onClick={addUrlToInbox}
            className="w-full h-10 rounded-full text-[12px] font-medium text-white flex items-center justify-center gap-1.5 transition-all"
            style={{ background: "hsl(var(--primary))" }}>
            <Inbox className="w-3.5 h-3.5" />Add to Inbox
          </button>
          <p className="text-[11px] text-muted-foreground">Paste a direct MP3/audio URL — saves to Inbox.</p>
        </div>
      )}
    </div>
  );
}

// ─── Panel: Inbox ──────────────────────────────────────────────────────────

function InboxPanel({ files, importing, onImport, onDelete }: {
  files: InboxFile[];
  importing: string | null;
  onImport: (f: InboxFile) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className={cn("glass-card p-5", GLASS_BORDER)}>
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 rounded-full flex items-center justify-center bg-green-600">
          <Inbox className="w-4 h-4 text-white" />
        </div>
        <div>
          <p className="font-semibold text-[15px]">Inbox</p>
          <p className="text-[12px] text-muted-foreground">
            {files.length === 0 ? "Waiting files appear here" : `${files.length} waiting`}
          </p>
        </div>
      </div>

      {files.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-8 text-center"
          style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--muted)/0.3)" }}>
          <Inbox className="w-5 h-5 text-muted-foreground" />
          <p className="text-[13px] font-semibold">Inbox is empty</p>
          <p className="text-[11px] text-muted-foreground">Drop a file or paste a URL on the left to add files here.</p>
        </div>
      ) : (
        <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-0.5">
          {files.map((f) => (
            <div key={f.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-border/40 bg-white/75 hover:bg-white/75 transition-all">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium truncate">{f.name}</p>
                <p className="text-[11px] text-muted-foreground font-mono">{formatFileSize(f.size)}</p>
              </div>
              <div className="flex items-center gap-1.5 ml-2 shrink-0">
                <button type="button" onClick={() => onImport(f)} disabled={importing === f.id}
                  className="rounded-full h-8 px-3 text-white text-[12px] font-medium flex items-center gap-1.5 disabled:opacity-60 transition-all"
                  style={{ background: "hsl(var(--primary))" }}>
                  {importing === f.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Import"}
                </button>
                <button type="button" onClick={() => onDelete(f.id)}
                  className="w-8 h-8 rounded-full text-muted-foreground hover:text-destructive hover:bg-muted flex items-center justify-center transition-all text-[14px]">
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Shared: Source Item Row ───────────────────────────────────────────────

function VirtualSourceRows({
  items,
  renderItem,
}: {
  items: SourceScanItem[];
  renderItem: (item: SourceScanItem) => ReactNode;
}) {
  const parentRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 76,
    overscan: 6,
  });

  return (
    <div ref={parentRef} className="max-h-[65vh] overflow-y-auto pr-0.5">
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: "100%",
          position: "relative",
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => (
          <div
            key={virtualRow.key}
            data-index={virtualRow.index}
            ref={virtualizer.measureElement}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              transform: `translateY(${virtualRow.start}px)`,
              paddingBottom: 4,
            }}
          >
            {renderItem(items[virtualRow.index])}
          </div>
        ))}
      </div>
    </div>
  );
}

function SourceItemRow({ title, subtitle, category, likelyType, importing, action, isNew, onImport }: {
  title: string;
  subtitle: string;
  category?: string;
  likelyType?: string;
  importing: boolean;
  action: ImportRowAction;
  isNew?: boolean;
  onImport: () => void;
}) {
  const likelyClass = likelyType
    ? likelyLiveMasjidTypeStyles[likelyType as LikelyLiveMasjidType] ?? "border-blue-700/30 bg-blue-700/10 text-blue-800"
    : "";

  return (
    <div className="flex items-start justify-between px-3 py-2.5 rounded-xl border border-border/40 bg-white/75 hover:bg-white/75 transition-all">
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <span className="min-w-0 flex-1 text-[13px] font-medium leading-snug">{title}</span>
          {isNew && (
            <span className="rounded-full border border-success/30 bg-success/10 px-1.5 py-0.5 text-[9px] font-semibold text-success shrink-0">
              New
            </span>
          )}
          {likelyType && (
            <span className={cn("rounded-full border px-2 py-0.5 text-[9px] font-semibold shrink-0 shadow-2xs", likelyClass)}>
              {likelyType}
            </span>
          )}
          {category && (
            <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-primary/10 text-primary shrink-0">{category}</span>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground font-mono mt-0.5">{subtitle}</p>
      </div>
      <button type="button" disabled={importing || action === "published" || action === "loading"} onClick={onImport}
        title={
          action === "published"
            ? "Already on Captivate"
            : action === "loading"
              ? "Captivate catalogue is still loading"
              : action === "review"
                ? "Speaker or category still needs a check. Sends it to the queue."
                : "Import and send to process"
        }
        className={cn(
          "rounded-full h-8 px-3 text-[12px] font-medium flex items-center gap-1.5 ml-2 shrink-0 transition-all",
          action === "import" && "text-white disabled:opacity-60",
          action === "review" && "bg-amber-500/15 text-amber-800 border border-amber-500/30",
          action === "published" && "bg-sky-600/10 text-sky-800 border border-sky-600/30 cursor-default",
          action === "loading" && "bg-muted text-muted-foreground border border-border cursor-default",
        )}
        style={action === "import" ? { background: "hsl(var(--primary))" } : {}}>
        {importing ? <Loader2 className="w-3 h-3 animate-spin" /> : action === "import" ? "Import" : action === "published" ? <><CheckCircle2 className="w-3 h-3" />Published</> : action === "loading" ? "Loading" : <><AlertCircle className="w-3 h-3" />Review</>}
      </button>
    </div>
  );
}

// ─── Panel: Cloud & Site (MEGA + Masjid Site) ─────────────────────────────

function CloudAndSitePanel({ megaResult, masjidSiteResult, importing, onImport, onReview }: {
  megaResult?: SourceScanSummary;
  masjidSiteResult?: SourceScanSummary;
  importing: string | null;
  onImport: (item: AudioItem) => void;
  onReview?: () => void;
}) {
  const sources = [
    { id: "mega" as const, label: "MEGA", provider: "mega-drive", result: megaResult, Icon: Cloud },
    { id: "masjid-site" as const, label: "Masjid Site", provider: "masjid-site", result: masjidSiteResult, Icon: Building2 },
  ];
  const [source, setSource] = useState<"mega" | "masjid-site">("mega");
  const [showAll, setShowAll] = useState(false);
  const [selectedMegaSection, setSelectedMegaSection] = useState<string>("all");
  const active = sources.find((s) => s.id === source)!;
  const sorted = useMemo(
    () => takeImportPreviewItems(active.result),
    [active.result],
  );
  // Default is new lectures only. The tick opens the full newest-first list.
  const listed = useMemo(
    () => (showAll ? sorted : sorted.filter((item) => item.state === "new")),
    [showAll, sorted],
  );
  const megaSectionCounts = useMemo(() => {
    if (active.provider !== "mega-drive") {
      return new Map<string, number>();
    }
    const counts = new Map<string, number>();
    for (const item of listed) {
      const section = getMegaSection(item);
      counts.set(section, (counts.get(section) ?? 0) + 1);
    }
    return counts;
  }, [active.provider, listed]);
  const items = useMemo(() => {
    const sectioned =
      active.provider === "mega-drive" && selectedMegaSection !== "all"
        ? listed.filter((item) => getMegaSection(item) === selectedMegaSection)
        : listed;
    return sortSourceScanItemsByNewest(sectioned);
  }, [active.provider, listed, selectedMegaSection]);
  const newCountBySource = Object.fromEntries(
    sources.map((s) => [s.id, s.result?.items.filter((item) => item.state === "new").length ?? 0]),
  );

  return (
    <div className={cn("glass-card p-5", GLASS_BORDER)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
            <Cloud className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-semibold">Cloud &amp; Site Sources</p>
            <p className="text-[12px] text-muted-foreground">MEGA Drive · Masjid Site</p>
          </div>
        </div>
        {onReview && (
          <button
            type="button"
            onClick={onReview}
            className="h-8 shrink-0 rounded-full border border-primary/30 bg-primary/10 px-3 text-[12px] font-semibold text-primary transition-all hover:bg-primary/15"
          >
            Review
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted/50 rounded-lg p-1 mb-2">
        {sources.map((s) => (
          <button key={s.id} type="button" onClick={() => { setSource(s.id); setSelectedMegaSection("all"); }}
            className={cn("flex-1 h-7 rounded-md text-[11px] font-medium transition-all",
              source === s.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
            {s.label}
            {newCountBySource[s.id] > 0 ? (
              <span className="ml-1 text-[10px] opacity-80">({newCountBySource[s.id]})</span>
            ) : null}
          </button>
        ))}
      </div>

      <label className="mb-3 flex items-center gap-2 cursor-pointer select-none w-fit">
        <Checkbox
          checked={showAll}
          onCheckedChange={(checked) => setShowAll(checked === true)}
          aria-label="Show all recordings"
        />
        <span className="text-[12px] text-muted-foreground">
          Show all
          {sorted.length > 0 ? (
            <span className="text-foreground/70"> · {sorted.length}</span>
          ) : null}
        </span>
      </label>

      {active.provider === "mega-drive" && megaSectionCounts.size > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedMegaSection("all")}
            className={cn(
              "rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-all",
              selectedMegaSection === "all"
                ? "border-primary bg-primary/10 text-primary"
                : "border-border/60 bg-muted/40 text-muted-foreground hover:text-foreground",
            )}
          >
            All
          </button>
          {MEGA_SECTION_PRIORITY.filter((section) => megaSectionCounts.has(section)).map((section) => (
            <button
              key={section}
              type="button"
              onClick={() => setSelectedMegaSection(section)}
              className={cn(
                "rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-all",
                selectedMegaSection === section
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border/60 bg-muted/40 text-muted-foreground hover:text-foreground",
              )}
            >
              {section}
              <span className="ml-1 opacity-70">({megaSectionCounts.get(section)})</span>
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        !showAll && sorted.length > 0 ? (
          <div
            className="flex flex-col items-center justify-center gap-2 rounded-xl border border-emerald-600/25 bg-emerald-600/8 p-8 text-center"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <p className="text-[15px] font-bold tracking-wide text-emerald-900">
              ALL UP TO DATE
            </p>
            <p className="max-w-[240px] text-[11px] leading-relaxed text-emerald-900/70">
              Already published. Tick Show all to see earlier recordings.
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-8 text-center"
            style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--muted)/0.3)" }}>
            <Cloud className="w-5 h-5 text-muted-foreground" />
            <p className="text-[13px] font-semibold">No recordings found</p>
            <p className="text-[11px] text-muted-foreground">
              Run a scan to load the latest MEGA and Masjid Site files.
            </p>
          </div>
        )
      ) : (
        <VirtualSourceRows
          items={items}
          renderItem={(item) => {
            if (!active.result) return null;
            const audioItem = createPendingAudioItem(active.result, item);
            return (
              <SourceItemRow
                title={audioItem.title || item.title || item.id}
                subtitle={[item.size, item.recordedAt?.slice(0, 10)].filter(Boolean).join(" · ")}
                category={item.section}
                importing={importing === String(item.id)}
                action={importActionFor(active.result, item)}
                isNew={item.state === "new"}
                onImport={() => onImport(audioItem)}
              />
            );
          }}
        />
      )}
    </div>
  );
}

// ─── Panel: Live Broadcasts (Live Masjid + Mixlr) ─────────────────────────

function LiveAndMixlrPanel({ liveMasjidResult, mixlrResult, isScanning, onRunScan, importing, onImport }: {
  liveMasjidResult?: SourceScanSummary;
  mixlrResult?: SourceScanSummary;
  isScanning: boolean;
  onRunScan: () => Promise<void>;
  importing: string | null;
  onImport: (item: AudioItem) => void;
}) {
  const sources = [
    { id: "livemasjid" as const, label: "Live Masjid", provider: "livemasjid", result: liveMasjidResult },
    { id: "mixlr" as const, label: "Mixlr", provider: "mixlr", result: mixlrResult },
  ];
  const [source, setSource] = useState<"livemasjid" | "mixlr">("livemasjid");
  const active = sources.find((s) => s.id === source)!;
  // Newest by date first (same rule as MEGA / Masjid Site).
  const items = useMemo(
    () => sortSourceScanItemsByNewest(active.result?.items ?? []),
    [active.result?.items],
  );
  const newCountBySource = Object.fromEntries(
    sources.map((s) => [s.id, s.result?.items.filter((item) => item.state === "new").length ?? 0]),
  );

  return (
    <div className={cn("glass-card p-5", GLASS_BORDER)}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full flex items-center justify-center text-white" style={{ background: source === "mixlr" ? "#f97316" : "#1B4D7A" }}>
            {source === "mixlr" ? <Radio className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
          </div>
          <div>
            <p className="font-semibold text-[15px]">Live Broadcasts</p>
            <p className="text-[12px] text-muted-foreground">Live Masjid · Mixlr Channel</p>
          </div>
        </div>
        <button type="button" onClick={() => void onRunScan()} disabled={isScanning}
          className="rounded-full h-8 px-3.5 text-[12px] font-medium text-white flex items-center gap-1.5 disabled:opacity-60 transition-all"
          style={{ background: "hsl(var(--primary))" }}>
          {isScanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          {isScanning ? "Scanning…" : "Scan"}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted/50 rounded-lg p-1 mb-3">
        {sources.map((s) => (
          <button key={s.id} type="button" onClick={() => setSource(s.id)}
            className={cn("flex-1 h-7 rounded-md text-[11px] font-medium transition-all",
              source === s.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
            {s.label}
            {newCountBySource[s.id] > 0 ? (
              <span className="ml-1 text-[10px] opacity-80">({newCountBySource[s.id]})</span>
            ) : null}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-8 text-center"
          style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--muted)/0.3)" }}>
          {source === "mixlr" ? <Radio className="w-5 h-5 text-muted-foreground" /> : <Building2 className="w-5 h-5 text-muted-foreground" />}
          <p className="text-[13px] font-semibold">No recordings found</p>
          <p className="text-[11px] text-muted-foreground">Run a scan to load the latest Live Masjid and Mixlr files.</p>
        </div>
      ) : (
        <VirtualSourceRows
          items={items}
          renderItem={(item) => {
            if (!active.result) return null;
            const audioItem = createPendingAudioItem(active.result, item);
            const likelyType = active.provider === "livemasjid" ? getLikelyLiveMasjidType(item) : undefined;
            return (
              <SourceItemRow
                title={audioItem.title || item.title || item.id}
                subtitle={[item.duration, item.size, item.recordedAt?.slice(0, 10)].filter(Boolean).join(" · ")}
                category={item.section}
                likelyType={likelyType}
                importing={importing === String(item.id)}
                action={importActionFor(active.result, item)}
                isNew={item.state === "new"}
                onImport={() => onImport(audioItem)}
              />
            );
          }}
        />
      )}
    </div>
  );
}

// ─── Main ImportTab ────────────────────────────────────────────────────────

export function ImportTab({
  scanResults,
  isScanning,
  onRunScan,
  onImport,
  onOpenAutoReview,
  catalogueWarning = null,
}: ImportTabProps) {
  const [inboxFiles, setInboxFiles] = useState<InboxFile[]>([]);
  const [importing, setImporting] = useState<string | null>(null);

  const mixlrResult = scanResults.find((r) => r.provider === "mixlr");
  const megaResult = scanResults.find((r) => r.provider === "mega-drive");
  const liveMasjidResult = scanResults.find((r) => r.provider === "livemasjid");
  const masjidSiteResult = scanResults.find((r) => r.provider === "masjid-site");

  const handleAddToInbox = useCallback((f: InboxFile) => {
    setInboxFiles((prev) => [f, ...prev.filter((x) => x.id !== f.id)]);
  }, []);

  const handleDeleteFromInbox = useCallback((id: string) => {
    setInboxFiles((prev) => prev.filter((f) => f.id !== id));
    toast.success("Removed from inbox");
  }, []);

  const handleImportFromInbox = useCallback(async (f: InboxFile) => {
    setImporting(f.id);
    try {
      const parsed = parseAudioTitle(f.name);
      const audioItem: AudioItem = {
        id: f.id,
        title: parsed.cleanTitle || f.name.replace(/\.[^.]+$/, ""),
        source: "local",
        duration: "",
        size: formatFileSize(f.size),
        detectedTime: new Date().toISOString(),
        status: "pending",
        audioUrl: f.audioUrl,
      };
      await onImport([audioItem]);
      setInboxFiles((prev) => prev.filter((x) => x.id !== f.id));
    } finally {
      setImporting(null);
    }
  }, [onImport]);

  const handleImportScanItem = useCallback(async (item: AudioItem) => {
    setImporting(String(item.id));
    try {
      await onImport([item]);
    } finally {
      setImporting(null);
    }
  }, [onImport]);

  return (
    <div className="space-y-4">
      {catalogueWarning && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-600/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{catalogueWarning}</span>
        </div>
      )}

      {/* Row 1: Local / URL  +  Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <LocalPanel onAddToInbox={handleAddToInbox} />
        <InboxPanel files={inboxFiles} importing={importing} onImport={handleImportFromInbox} onDelete={handleDeleteFromInbox} />
      </div>

      {/* Row 2: MEGA & Masjid Site  +  Live Masjid & Mixlr */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <CloudAndSitePanel megaResult={megaResult} masjidSiteResult={masjidSiteResult} importing={importing} onImport={handleImportScanItem} onReview={onOpenAutoReview} />
        <LiveAndMixlrPanel liveMasjidResult={liveMasjidResult} mixlrResult={mixlrResult} isScanning={isScanning} onRunScan={onRunScan} importing={importing} onImport={handleImportScanItem} />
      </div>
    </div>
  );
}

