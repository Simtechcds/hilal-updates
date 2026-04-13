import type { TabId } from "@/types/dashboard";

export const PAGE_TITLES: Record<Exclude<TabId, "all">, string> = {
  dashboard: "Dashboard",
  sources: "Audio Sources",
  "sources-new": "New Sources",
  "sources-existing": "Existing Sources",
  pending: "Pending",
  processing: "Processing",
  review: "Review Queue",
  published: "Published",
  automation: "Automation",
  logs: "Logs",
  notifications: "Notifications",
  help: "Help",
  settings: "Settings",
};

export const DEFAULT_NOTIFICATIONS = [
  {
    id: 1,
    title: "Source scan found new audio",
    description: "Masjid Site and Live Masjid loaded fresh audio entries during the latest scan.",
    time: "2 min ago",
    category: "source" as const,
    unread: true,
  },
  {
    id: 2,
    title: "Review queue needs attention",
    description: "Five recordings are waiting for title, metadata, or approval before publishing.",
    time: "18 min ago",
    category: "review" as const,
    unread: true,
  },
  {
    id: 3,
    title: "Snapshot mode still active",
    description: "Browser mode is using snapshots for Mixlr and Live Masjid until backend scanning is enabled.",
    time: "1 hour ago",
    category: "system" as const,
    unread: true,
  },
];
