import { cn } from "@/lib/utils";
import type { RSS_FEED_TABS, RssFeedTabId } from "./constants";

type RssFeedTabBarProps = {
  tabs: typeof RSS_FEED_TABS;
  activeTab: RssFeedTabId;
  onChange: (tabId: RssFeedTabId) => void;
  getCounts: (tabId: RssFeedTabId) => { total: number; enabled: number };
};

export const RssFeedTabBar = ({ tabs, activeTab, onChange, getCounts }: RssFeedTabBarProps) => (
  <div className="flex flex-wrap gap-2">
    {tabs.map((tab) => {
      const isActive = activeTab === tab.id;
      const { total, enabled } = getCounts(tab.id);
      const hasEnabledFeeds = enabled > 0;

      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={cn(
            "rounded-xl border px-4 py-2 text-sm font-semibold transition-all",
            isActive
              ? hasEnabledFeeds
                ? "border-green-700 bg-green-700 text-white shadow-sm"
                : "border-orange-600 bg-orange-600 text-white shadow-sm"
              : hasEnabledFeeds
                ? "border-green-700/30 bg-green-700/10 text-green-800 hover:bg-green-700/15"
                : "border-orange-600/30 bg-orange-600/10 text-orange-700 hover:bg-orange-600/15",
          )}
        >
          {tab.label}
          {total > 0 ? ` (${total})` : ""}
        </button>
      );
    })}
  </div>
);
