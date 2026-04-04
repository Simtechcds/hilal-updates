import type { StatusType } from "@/types/dashboard";

// Status color mappings used across dashboard components
export const STATUS_STYLES: Record<StatusType, { badge: string; icon: string; iconColor: string }> = {
  pending: {
    badge: "bg-warning/10 text-warning border-warning/30",
    icon: "bg-warning/15",
    iconColor: "text-warning",
  },
  processing: {
    badge: "bg-info/10 text-info border-info/30",
    icon: "bg-info/15",
    iconColor: "text-info",
  },
  review: {
    badge: "bg-pink-500/10 text-pink-600 border-pink-500/30",
    icon: "bg-pink-500/15",
    iconColor: "text-pink-600",
  },
  published: {
    badge: "bg-success/10 text-success border-success/30",
    icon: "bg-success/15",
    iconColor: "text-success",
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

// Glass border style constant
export const GLASS_BORDER = "border-2 border-green-900/30";
export const GLASS_BORDER_LIGHT = "border-2 border-green-900/20";
