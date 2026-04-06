import type { StatusType } from "@/types/dashboard";

// Status color mappings used across dashboard components
export const STATUS_STYLES: Record<StatusType, { badge: string; icon: string; iconColor: string }> = {
  pending: {
    badge: "bg-orange-600/10 text-orange-700 border-orange-600/30",
    icon: "bg-orange-600/15",
    iconColor: "text-orange-700",
  },
  processing: {
    badge: "bg-blue-600/10 text-blue-700 border-blue-600/30",
    icon: "bg-blue-600/15",
    iconColor: "text-blue-700",
  },
  review: {
    badge: "bg-pink-500/10 text-pink-600 border-pink-500/30",
    icon: "bg-pink-500/15",
    iconColor: "text-pink-600",
  },
  published: {
    badge: "bg-green-700/10 text-green-800 border-green-700/30",
    icon: "bg-green-700/15",
    iconColor: "text-green-800",
  },
  error: {
    badge: "bg-destructive/10 text-destructive border-destructive/30",
    icon: "bg-destructive/15",
    iconColor: "text-destructive",
  },
  backup: {
    badge: "bg-violet-500/10 text-violet-500 border-violet-500/30",
    icon: "bg-violet-500/15",
    iconColor: "text-violet-500",
  },
};

// Glass border styles
export const GLASS_BORDER = "border-2 border-green-900/30";
export const GLASS_BORDER_LIGHT = "border-2 border-green-900/20";

// System status styles
export const SYSTEM_STATUS_STYLES = {
  online: "border-green-600/30 bg-green-600/10 text-green-700",
  offline: "border-destructive/30 bg-destructive/10 text-destructive",
} as const;

// Category -> Thumbnail mapping (iHilal_webp)
const CATEGORY_THUMBNAIL_FILES: Record<string, string> = {
  jumuah: "jumuah.webp",
  morning: "morning.webp",
  special: "special.webp",
  nikah: "nikah.webp",
  shubguzari: "shubguzari.webp",
  ramadaan: "ramadaan.webp",
  taraweeh: "taraweeh.webp",
  jalsa: "jalsa.webp",
  miscellaneous: "miscellaneous.webp",
  salaah: "salaah.webp",
};

export const getCategoryThumbnail = (value: string | undefined) => {
  const normalized = (value ?? "")
    .toLowerCase()
    .replace(/\b20\d{2}\b/g, "")
    .trim();
  const key = normalized.replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
  const file =
    CATEGORY_THUMBNAIL_FILES[normalized] ||
    CATEGORY_THUMBNAIL_FILES[key] ||
    CATEGORY_THUMBNAIL_FILES.miscellaneous;
  return `/audio/iHilal_webp/${file}`;
};

// Scan interval options
export const SCAN_INTERVALS = [
  { value: "disabled", label: "Disabled" },
  { value: "15", label: "Every 15 minutes" },
  { value: "60", label: "Every 1 hour" },
  { value: "240", label: "Every 4 hours" },
  { value: "480", label: "Every 8 Hours" },
  { value: "720", label: "Every 12 hours" },
  { value: "1440", label: "Every 24 hours" },
] as const;
