import type { TabId } from "@/types/dashboard";

export const PAGE_TITLES: Record<Exclude<TabId, "all">, string> = {
  dashboard: "Dashboard",
  import: "Import",
  process: "Process",
  sources: "Audio Sources",
  "sources-new": "New Sources",
  "sources-review": "Source Review",
  "sources-existing": "Existing Sources",
  "mega-login": "MEGA Login",
  pending: "Tagging",
  review: "Approve",
  published: "Published",
  automation: "Automation",
  "auto-review": "Auto publish",
  logs: "Logs",
  notifications: "Notifications",
  help: "Help",
  settings: "Settings",
};

export const tabFromSearch = (search: string): TabId | null => {
  const value = new URLSearchParams(search).get("tab");
  if (!value || !(value in PAGE_TITLES)) return null;
  return value as TabId;
};

