import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SpeakerCombobox } from "@/components/dashboard/SpeakerCombobox";
import { useSpeakerRegistry } from "@/hooks/use-speaker-registry";
import { cn } from "@/lib/utils";
import { getCategoryThumbnail } from "@/lib/constants";

export type PendingMetadataDraft = {
  title: string;
  speaker: string;
  category: string;
  album: string;
  year: string;
  genre: string;
  bitrate: string;
  thumbnail?: string;
};

export const updatePendingMetadata = <K extends keyof PendingMetadataDraft>(
  metadata: PendingMetadataDraft,
  field: K,
  value: PendingMetadataDraft[K],
) => {
  const next = { ...metadata, [field]: value };
  if (field === "category" || field === "album") {
    const basis = String(value);
    next.thumbnail = getCategoryThumbnail(basis);
  }
  return next;
};

const REQUIRED_FIELDS = ["title", "speaker", "category"] as const satisfies ReadonlyArray<
  keyof PendingMetadataDraft
>;
type RequiredMetadataField = (typeof REQUIRED_FIELDS)[number];

const REQUIRED_LABELS: Record<RequiredMetadataField, string> = {
  title: "Title",
  speaker: "Speaker",
  category: "Category",
};

export const getMissingRequiredMetadataFields = (metadata: PendingMetadataDraft) =>
  REQUIRED_FIELDS.flatMap((field) => {
    const value = metadata[field];
    return typeof value !== "string" || value.trim() === "" ? [REQUIRED_LABELS[field]] : [];
  });

// ─── Artwork + category summary (left column) ───────────────────────────────

type ArtworkColumnProps = {
  artworkUrl: string;
  category: string;
  genre: string;
  year: string;
};

export const ArtworkColumn = ({ artworkUrl, category, genre, year }: ArtworkColumnProps) => (
  <div className="flex w-28 shrink-0 flex-col border-r border-border/30 lg:w-32">
    <div className="overflow-hidden">
      <img src={artworkUrl} alt="Artwork" className="aspect-square w-full object-cover" />
    </div>
    <div className="space-y-0.5 px-2 py-2 text-[11px] text-muted-foreground">
      {category && <p className="truncate font-medium">{category}</p>}
      {genre && <p className="truncate">{genre}</p>}
      {year && <p className="truncate">{year}</p>}
    </div>
  </div>
);

// ─── Single metadata cell ────────────────────────────────────────────────────

type MetaCellProps = {
  label: string;
  value: string;
  borderRight?: boolean;
};

const MetaCell = ({ label, value, borderRight = true }: MetaCellProps) => {
  const missing = !value || value.trim() === "";
  return (
    <div className={cn("px-3 py-2.5", borderRight && "border-r border-border/30")}>
      <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={cn("text-sm font-semibold leading-tight", missing ? "italic text-destructive" : "text-foreground")}>
        {missing ? "Missing" : value}
      </p>
    </div>
  );
};

// ─── Metadata grid (view mode) ───────────────────────────────────────────────

type MetadataGridProps = {
  draft: PendingMetadataDraft;
  khataniDraft?: PendingMetadataDraft | null;
  className?: string;
};

export const MetadataGrid = ({ draft, khataniDraft, className }: MetadataGridProps) => {
  if (khataniDraft) {
    const differences = {
      speaker: draft.speaker !== khataniDraft.speaker,
      category: draft.category !== khataniDraft.category,
      album: draft.album !== khataniDraft.album,
      year: draft.year !== khataniDraft.year,
      genre: draft.genre !== khataniDraft.genre,
      bitrate: draft.bitrate !== khataniDraft.bitrate,
    };

    const Row = ({ label, v1, v2, diff }: { label: string; v1: string; v2: string; diff: boolean }) => (
      <div className="flex border-b border-white/10 last:border-b-0 hover:brightness-105 transition-all">
        <div className="w-[100px] sm:w-[120px] shrink-0 border-r border-white/10 px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-foreground/40 flex items-center bg-black/10">
          {label}
        </div>
        <div className="flex-1 border-r border-white/10 px-3 py-2.5 text-sm font-medium text-foreground/80">
          {v1}
        </div>
        <div className={cn(
          "flex-1 px-3 py-2.5 text-sm font-semibold transition-all",
          diff
            ? "bg-amber-600/20 text-amber-500 dark:text-amber-300 border-l-2 border-amber-500/60"
            : "bg-black/15 text-foreground/75"
        )}>
          {v2}
        </div>
      </div>
    );

    return (
      <div className={cn("flex-1 min-w-0 flex flex-col text-sm", className)}>
        {/* Header row */}
        <div className="flex border-b border-white/15 bg-white/5 backdrop-blur-sm">
          <div className="w-[100px] sm:w-[120px] shrink-0 border-r border-white/10 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-foreground/30">
            Field
          </div>
          <div className="flex-1 border-r border-white/10 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-blue-400 flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,0.8)]" />
            HILAL
          </div>
          <div className="flex-1 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-purple-400 shadow-[0_0_6px_rgba(192,132,252,0.8)]" />
            KHATANI
          </div>
        </div>
        <Row label="Speaker"  v1={draft.speaker}  v2={khataniDraft.speaker}  diff={differences.speaker} />
        <Row label="Category" v1={draft.category} v2={khataniDraft.category} diff={differences.category} />
        <Row label="Album"    v1={draft.album}    v2={khataniDraft.album}    diff={differences.album} />
        <Row label="Genre"    v1={draft.genre}    v2={khataniDraft.genre}    diff={differences.genre} />
        <Row label="Year"     v1={draft.year}     v2={khataniDraft.year}     diff={differences.year} />
      </div>
    );
  }

  return (
    <div className={cn("flex-1 min-w-0", className)}>
      {/* Row 1 */}
      <div className="grid grid-cols-2 border-b border-border/30 sm:grid-cols-3">
        <MetaCell label="Speaker" value={draft.speaker} />
        <MetaCell label="Category" value={draft.category} />
        <MetaCell label="Album" value={draft.album} borderRight={false} />
      </div>
      {/* Row 2 */}
      <div className="grid grid-cols-2 sm:grid-cols-3">
        <MetaCell label="Year" value={draft.year} />
        <MetaCell label="Genre" value={draft.genre} />
        <MetaCell label="Bitrate" value={draft.bitrate} borderRight={false} />
      </div>
    </div>
  );
};

// ─── Inline metadata edit form ───────────────────────────────────────────────

type MetadataEditFormProps = {
  draft: PendingMetadataDraft;
  onChange: (metadata: PendingMetadataDraft) => void;
  onSave: () => void;
  onCancel: () => void;
  className?: string;
};

export const MetadataEditForm = ({
  draft,
  onChange,
  onSave,
  onCancel,
  className,
}: MetadataEditFormProps) => {
  const speakerRegistry = useSpeakerRegistry();

  const otherFields = [
    { key: "category", label: "Category", placeholder: "Category" },
    { key: "album", label: "Album", placeholder: "Album name" },
    { key: "year", label: "Year", placeholder: "2026" },
    { key: "genre", label: "Genre", placeholder: "Lecture" },
    { key: "bitrate", label: "Bitrate", placeholder: "64kbps" },
  ] as const;

  return (
    <div className={cn("flex-1 min-w-0 p-3 space-y-2.5", className)}>
      {/* Title — full width */}
      <div>
        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Title
        </label>
        <Input
          value={draft.title}
          onChange={(e) => onChange(updatePendingMetadata(draft, "title", e.target.value))}
          placeholder="Enter title"
          className="h-8 rounded-lg border-border/50 bg-background text-xs"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Speaker
          </label>
          <SpeakerCombobox
            value={draft.speaker}
            registry={speakerRegistry}
            onChange={(speaker) => onChange(updatePendingMetadata(draft, "speaker", speaker))}
            placeholder="Speaker name"
          />
        </div>

        {otherFields.map((field) => (
          <div key={field.key}>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {field.label}
            </label>
            <Input
              value={draft[field.key] ?? ""}
              onChange={(e) => onChange(updatePendingMetadata(draft, field.key, e.target.value))}
              placeholder={field.placeholder}
              className="h-8 rounded-lg border-border/50 bg-background text-xs"
            />
          </div>
        ))}
      </div>

      {/* Save / Cancel */}
      <div className="flex justify-end gap-2 pt-1">
        <Button variant="outline" className="h-8 rounded-lg px-4 text-xs" onClick={onCancel}>
          <X className="mr-1.5 h-3 w-3" />
          Cancel
        </Button>
        <Button className="h-8 rounded-lg px-4 text-xs font-semibold" onClick={onSave}>
          <Check className="mr-1.5 h-3 w-3" />
          Save
        </Button>
      </div>
    </div>
  );
};
