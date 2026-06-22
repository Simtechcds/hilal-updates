import type { TabId } from "@/types/dashboard";

export const PAGE_TITLES: Record<Exclude<TabId, "all">, string> = {
  dashboard: "Dashboard",
  sources: "Audio Sources",
  "sources-new": "New Sources",
  "sources-review": "Source Review",
  "sources-existing": "Existing Sources",
  pending: "Needs Metadata",
  review: "Approve",
  published: "Published",
  automation: "Automation",
  logs: "Logs",
  notifications: "Notifications",
  help: "Help",
  settings: "Settings",
};
