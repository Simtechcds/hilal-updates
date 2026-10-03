import type { StatusType } from "@/types/dashboard";

// Status color mappings used across dashboard components
export const STATUS_STYLES: Record<StatusType, { badge: string; icon: string; iconColor: string }> = {
  pending: {
    badge: "bg-orange-600/10 text-orange-700 border-orange-600/30",
    icon: "bg-orange-600/15",
    iconColor: "text-orange-700",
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

// Glass border styles — fill opacity must stay in sync with `.glass` in index.css (75%)
export const GLASS_BORDER = "border-2 border-green-900/30";
export const GLASS_BORDER_LIGHT = "border-2 border-green-900/20";
export const GLASS_FILL = "bg-white/75";
export const GLASS_SURFACE = `${GLASS_FILL} backdrop-blur-xl`;
export const GLASS_PANEL = `rounded-2xl ${GLASS_FILL} backdrop-blur-xl`;

// System status styles
export const SYSTEM_STATUS_STYLES = {
  online: "border-green-600/30 bg-green-600/10 text-green-700",
  offline: "border-destructive/30 bg-destructive/10 text-destructive",
} as const;

// Category -> Thumbnail mapping (iHilal_webp)
const CATEGORY_THUMBNAIL_MAP: Record<string, string> = {
  // Exact matches
  "jumuah": "01iHilalJumuah.webp",
  "morning program": "02iHilalMorning.webp",
  "morning": "02iHilalMorning.webp",
  "special program": "03iHilalSpecial.webp",
  "special": "03iHilalSpecial.webp",
  "nikah collection": "04iHilalNikah.webp",
  "nikah": "04iHilalNikah.webp",
  "shubguzari": "05iHilalShubguzari.webp",
  "shubguzri": "05iHilalShubguzari.webp",
  "shub guzari": "05iHilalShubguzari.webp",
  "shub guzri": "05iHilalShubguzari.webp",
  "ramadaan": "06iHilalRamadaan.webp",
  "ramadan": "06iHilalRamadaan.webp",
  "taraweeh": "07iHilalTaraweeh.webp",
  "jalsa collection": "08iHilalJalsa.webp",
  "jalsa": "08iHilalJalsa.webp",
  "miscellaneous": "09iHilalMiscellaneous.webp",
  // Shubguzari sub-categories
  "after asr": "11iHilalAfterAsr.webp",
  "after asar": "11iHilalAfterAsr.webp",
  "shubguzari after asar": "11iHilalAfterAsr.webp",
  "shubguzari after asr": "11iHilalAfterAsr.webp",
  "shubguzri after asr": "11iHilalAfterAsr.webp",
  "shubguzri after asar": "11iHilalAfterAsr.webp",
  "after maghrib": "12iHilalAfterMaghrib.webp",
  "shubguzari after maghrib": "12iHilalAfterMaghrib.webp",
  "shubguzri after maghrib": "12iHilalAfterMaghrib.webp",
  "hayatus sahaba": "13iHilalHayatus.webp",
  "hayaatus sahaba": "13iHilalHayatus.webp",
  "shubguzari hayaatus sahaba": "13iHilalHayatus.webp",
  "shubguzari hayatus sahaba": "13iHilalHayatus.webp",
  "shubguzri hayatus sahaba": "13iHilalHayatus.webp",
  "saturday morning": "14iHilalSaturdayMorn.webp",
  "shubguzari saturday": "14iHilalSaturdayMorn.webp",
  "shubguzri saturday": "14iHilalSaturdayMorn.webp",
  "shubguzari fajr": "14iHilalSaturdayMorn.webp",
  "shubguzri fajr": "14iHilalSaturdayMorn.webp",
  "shub guzari fajr": "14iHilalSaturdayMorn.webp",
  "shub guzri fajr": "14iHilalSaturdayMorn.webp",
  "after fajr": "14iHilalSaturdayMorn.webp",
  "shubguzari after fajr": "14iHilalSaturdayMorn.webp",
  "shubguzri after fajr": "14iHilalSaturdayMorn.webp",
};

// Pre-sorted once so getCategoryThumbnail never allocates a new array per call.
// Longer keys first ensures "saturday morning" matches before "morning".
const SORTED_THUMBNAIL_KEYS = Object.keys(CATEGORY_THUMBNAIL_MAP).sort((a, b) => b.length - a.length);

export const getCategoryThumbnail = (value: string | undefined) => {
  if (!value) return `/audio/iHilal_webp/09iHilalMiscellaneous.webp`;
  
  const normalized = value.toLowerCase().trim();
  
  // Direct match
  if (CATEGORY_THUMBNAIL_MAP[normalized]) {
    return `/audio/iHilal_webp/${CATEGORY_THUMBNAIL_MAP[normalized]}`;
  }
  
  // Partial match — pre-sorted so longer keys win
  for (const key of SORTED_THUMBNAIL_KEYS) {
    if (normalized.includes(key)) {
      return `/audio/iHilal_webp/${CATEGORY_THUMBNAIL_MAP[key]}`;
    }
  }
  
  // Default fallback
  return `/audio/iHilal_webp/09iHilalMiscellaneous.webp`;
};

// Scan interval options
export const SCAN_INTERVALS = [
  { value: "disabled", label: "Disabled" },
  { value: "15", label: "Every 15 minutes" },
  { value: "60", label: "Every 1 hour" },
  { value: "240", label: "Every 4 hours" },
  { value: "480", label: "Every 8 hours" },
  { value: "720", label: "Every 12 hours" },
  { value: "1440", label: "Every 24 hours" },
] as const;
