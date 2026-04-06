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

// Scan interval options
export const SCAN_INTERVALS = [
  { value: "15", label: "Every 15 minutes" },
  { value: "30", label: "Every 30 minutes" },
  { value: "60", label: "Every hour" },
  { value: "120", label: "Every 2 hours" },
] as const;
