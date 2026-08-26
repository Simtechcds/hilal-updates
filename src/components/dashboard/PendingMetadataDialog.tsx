import { Check, ChevronDown, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SpeakerCombobox } from "@/components/dashboard/SpeakerCombobox";
import { useSpeakerRegistry } from "@/hooks/use-speaker-registry";
import { cn } from "@/lib/utils";
import { getCategoryThumbnail } from "@/lib/constants";
import {
  getMissingRequiredMetadataFields,
  type PendingMetadataDraft,
} from "@/types/pending-metadata";

export type { PendingMetadataDraft };
export { getMissingRequiredMetadataFields };

export const updatePendingMetadata = <K extends keyof PendingMetadataDraft>(
  metadata: PendingMetadataDraft,
  field: K,
  value: PendingMetadataDraft[K],
) => {
  const next = { ...metadata, [field]: value };
  if (field === "category") {
    const basis = String(value);
    next.album = basis;
    next.thumbnail = getCategoryThumbnail(basis);
  } else if (field === "album") {
    next.thumbnail = getCategoryThumbnail(String(value));
  }
  return next;
};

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
    const hilalMissing = getMissingRequiredMetadataFields(draft);
    const khataniMissing = getMissingRequiredMetadataFields(khataniDraft);
    const hilalThumb = draft.thumbnail || getCategoryThumbnail(draft.category || "miscellaneous");
    const khataniThumb = khataniDraft.thumbnail || getCategoryThumbnail(khataniDraft.category || "miscellaneous");

    const FieldRow = ({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) => (
      <div className="flex flex-col">
        <span className="text-[9px] font-bold uppercase tracking-wider text-foreground/35 mb-0.5">{label}</span>
        <span className={cn(
          "text-[13px] font-semibold leading-tight",
          !value || String(value).trim() === "" ? "italic text-red-400" :
          highlight ? "text-amber-400" : "text-foreground/85"
        )}>
          {(!value || String(value).trim() === "") ? "Missing" : value}
        </span>
      </div>
    );

    const KhataniFieldRow = ({ label, value, highlight }: { label: string; value?: string | number; highlight?: boolean }) => (
      <div className="flex flex-col">
        <span className="text-[9px] font-bold uppercase tracking-wider text-[#1e3a5f]/70 mb-0.5">{label}</span>
        <span className={cn(
          "text-[13px] font-semibold leading-tight text-[#1e3a5f]",
          !value || String(value).trim() === "" ? "italic text-red-600" :
          highlight ? "text-[#0b1b30] font-extrabold" : ""
        )}>
          {(!value || String(value).trim() === "") ? "Missing" : value}
        </span>
      </div>
    );

    return (
      <div className={cn("flex-1 min-w-0 flex flex-col", className)}>
        {/* Dual thumbnail + feed header row */}
        <div className="flex flex-col md:flex-row items-stretch border-b border-white/10">
          {/* Hilal side */}
          <div className="flex flex-1 items-center gap-2.5 px-3 py-2 border-b md:border-b-0 md:border-r border-white/10">
            <div className="relative shrink-0">
              <img src={hilalThumb} alt="Hilal artwork" className="w-10 h-10 rounded-lg object-cover shadow-md ring-1 ring-blue-400/30" />
              <span className="absolute -bottom-1 -right-1 text-[8px] font-bold bg-blue-500 text-white rounded px-1 leading-4 shadow">HILAL</span>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-semibold text-foreground/70">Hilal feed</span>
              {hilalMissing.length === 0
                ? <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[9px] font-bold text-emerald-400">Ready</span>
                : <span className="inline-flex items-center rounded-full bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[9px] font-bold text-amber-400">{hilalMissing.length} missing</span>
              }
            </div>
          </div>
          {/* Khatani side */}
          <div className="flex flex-1 items-center gap-2.5 px-3 py-2">
            <div className="relative shrink-0">
              <img src={khataniThumb} alt="Khatani artwork" className="w-10 h-10 rounded-lg object-cover shadow-md ring-1 ring-purple-400/30" />
              <span className="absolute -bottom-1 -right-1 text-[8px] font-bold bg-purple-500 text-white rounded px-1 leading-4 shadow">KAT</span>
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-semibold text-foreground/70">Khatani feed</span>
              {khataniMissing.length === 0
                ? <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[9px] font-bold text-emerald-400">Ready</span>
                : <span className="inline-flex items-center rounded-full bg-red-500/15 border border-red-500/30 px-2 py-0.5 text-[9px] font-bold text-red-400">{khataniMissing.length} missing</span>
              }
            </div>
          </div>
        </div>

        {/* Split metadata panels */}
        <div className="flex flex-col md:flex-row flex-1 overflow-x-auto">
          {/* Hilal metadata */}
          <div className="flex-1 border-b md:border-b-0 md:border-r border-white/10 px-3 py-2.5 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 content-start">
            <FieldRow label="Speaker"  value={draft.speaker} />
            <FieldRow label="Category" value={draft.category} />
            <FieldRow label="Album"    value={draft.album} />
            <FieldRow label="Genre"    value={draft.genre} />
            <FieldRow label="Year"     value={draft.year} />
            <FieldRow label="Bitrate"  value={draft.bitrate} />
          </div>
          {/* Khatani metadata */}
          <div className="flex-1 bg-[#1e3a5f]/10 px-3 py-2.5 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 content-start border-l border-[#1e3a5f]/10">
            <KhataniFieldRow label="Speaker"  value={khataniDraft.speaker} />
            <KhataniFieldRow label="Category" value={khataniDraft.category} highlight={khataniDraft.category !== draft.category} />
            <KhataniFieldRow label="Album"    value={khataniDraft.album}    highlight={khataniDraft.album !== draft.album} />
            <KhataniFieldRow label="Genre"    value={khataniDraft.genre} />
            <KhataniFieldRow label="Year"     value={khataniDraft.year} />
            <KhataniFieldRow label="Bitrate"  value={khataniDraft.bitrate} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex-1 min-w-0 overflow-x-auto", className)}>
      {/* Row 1 */}
      <div className="grid grid-cols-1 border-b border-border/30 sm:grid-cols-3">
        <MetaCell label="Speaker" value={draft.speaker} />
        <MetaCell label="Category" value={draft.category} />
        <MetaCell label="Album" value={draft.album} borderRight={false} />
      </div>
      {/* Row 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-3">
        <MetaCell label="Year" value={draft.year} />
        <MetaCell label="Genre" value={draft.genre} />
        <MetaCell label="Bitrate" value={draft.bitrate} borderRight={false} />
      </div>
    </div>
  );
};

// ─── Thumbnail picker ─────────────────────────────────────────────────────────

export const IHILAL_THUMBNAILS = [
  { path: "/audio/iHilal_webp/01iHilalJumuah.webp",       label: "Jumuah" },
  { path: "/audio/iHilal_webp/02iHilalMorning.webp",      label: "Morning" },
  { path: "/audio/iHilal_webp/03iHilalSpecial.webp",      label: "Special" },
  { path: "/audio/iHilal_webp/04iHilalNikah.webp",        label: "Nikah" },
  { path: "/audio/iHilal_webp/05iHilalShubguzari.webp",   label: "Shubguzari" },
  { path: "/audio/iHilal_webp/11iHilalAfterAsr.webp",     label: "After Asr" },
  { path: "/audio/iHilal_webp/12iHilalAfterMaghrib.webp", label: "After Maghrib" },
  { path: "/audio/iHilal_webp/13iHilalHayatus.webp",      label: "Hayatus Sahaba" },
  { path: "/audio/iHilal_webp/14iHilalSaturdayMorn.webp", label: "Saturday Morning" },
  { path: "/audio/iHilal_webp/06iHilalRamadaan.webp",     label: "Ramadaan" },
  { path: "/audio/iHilal_webp/07iHilalTaraweeh.webp",     label: "Taraweeh" },
  { path: "/audio/iHilal_webp/08iHilalJalsa.webp",        label: "Jalsa" },
  { path: "/audio/iHilal_webp/09iHilalMiscellaneous.webp",label: "Misc" },
] as const;

export const KHATANI_THUMBNAILS = [
  { path: "/audio/khatani_webp/01katJumuah.webp",        label: "Jumuah" },
  { path: "/audio/khatani_webp/02katFajrAdvices.webp",   label: "Fajr / Morning" },
  { path: "/audio/khatani_webp/03katRamadaan.webp",       label: "Ramadaan" },
  { path: "/audio/khatani_webp/04katSpecial.webp",        label: "Special" },
  { path: "/audio/khatani_webp/05katIjtima.webp",         label: "Ijtima" },
  { path: "/audio/khatani_webp/06katExclusive.webp",      label: "Exclusive" },
] as const;

type ThumbnailOption = { path: string; label: string };

type ThumbnailPickerProps = {
  current: string | undefined;
  options: readonly ThumbnailOption[];
  onChange: (path: string) => void;
};

export const ThumbnailPicker = ({ current, options, onChange }: ThumbnailPickerProps) => {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        Artwork
      </label>
      {/* Current selection */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex items-center gap-2 w-full rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs transition-colors hover:bg-accent/40",
          open && "border-primary/50 ring-1 ring-primary/30",
        )}
      >
        {current ? (
          <img src={current} alt="Current artwork" className="h-7 w-7 rounded object-cover shrink-0" />
        ) : (
          <div className="h-7 w-7 rounded bg-muted shrink-0" />
        )}
        <span className="flex-1 text-left truncate text-muted-foreground">
          {options.find((o) => o.path === current)?.label ?? "Custom / unknown"}
        </span>
        <ChevronDown className={cn("h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform", open && "rotate-180")} />
      </button>

      {/* Grid picker */}
      {open && (
        <div className="mt-1.5 rounded-xl border border-border/50 bg-background shadow-lg p-2">
          <div className="grid grid-cols-3 gap-1.5">
            {options.map((opt) => (
              <button
                key={opt.path}
                type="button"
                title={opt.label}
                onClick={() => { onChange(opt.path); setOpen(false); }}
                className={cn(
                  "group relative rounded-lg overflow-hidden border-2 transition-all hover:scale-105",
                  current === opt.path
                    ? "border-primary shadow-md"
                    : "border-border/40 hover:border-primary/50",
                )}
              >
                <img src={opt.path} alt={opt.label} className="aspect-square w-full object-cover" />
                {current === opt.path && (
                  <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                    <Check className="h-4 w-4 text-primary" />
                  </div>
                )}
                <div className="absolute bottom-0 inset-x-0 bg-black/60 px-1 py-0.5 text-[9px] font-semibold text-white text-center truncate">
                  {opt.label}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Inline metadata edit form ────────────────────────────────────────────────

type MetadataEditFormProps = {
  draft: PendingMetadataDraft;
  onChange: (metadata: PendingMetadataDraft) => void;
  onSave: () => void;
  onCancel: () => void;
  /** When true, shows Khatani thumbnails instead of iHilal thumbnails */
  isKhatani?: boolean;
  className?: string;
};

export const MetadataEditForm = ({
  draft,
  onChange,
  onSave,
  onCancel,
  isKhatani = false,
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

  const thumbnailOptions = isKhatani ? KHATANI_THUMBNAILS : IHILAL_THUMBNAILS;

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

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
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

        <div>
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Category
          </label>
          <select
            value={draft.category ?? ""}
            onChange={(e) => onChange(updatePendingMetadata(draft, "category", e.target.value))}
            className="h-8 w-full rounded-lg border border-border/50 bg-background px-2 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          >
            {[
              "Saturday Morning",
              "Morning",
              "After Asr",
              "After Maghrib",
              "Hayatus Sahaba",
              "Jumuah",
              "Shubguzari",
              "Special",
              "Nikah",
              "Ramadaan",
              "Taraweeh",
              "Jalsa",
              "Miscellaneous",
            ].map((cat) => (
              <option key={cat} value={cat}>
                {cat} {cat === "Saturday Morning" ? "(Shubguzari Fajr)" : cat === "Morning" ? "(Normal Morning)" : ""}
              </option>
            ))}
            {draft.category && ![
              "Saturday Morning", "Morning", "After Asr", "After Maghrib", "Hayatus Sahaba",
              "Jumuah", "Shubguzari", "Special", "Nikah", "Ramadaan", "Taraweeh", "Jalsa", "Miscellaneous"
            ].includes(draft.category) && (
              <option value={draft.category}>{draft.category} (Custom)</option>
            )}
          </select>
        </div>

        {otherFields.filter((f) => f.key !== "category").map((field) => (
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

        {/* Thumbnail picker — spans full row on small, fits grid on wider */}
        <div className="sm:col-span-2 md:col-span-1">
          <ThumbnailPicker
            current={draft.thumbnail}
            options={thumbnailOptions}
            onChange={(path) => onChange({ ...draft, thumbnail: path })}
          />
        </div>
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
