import { cn } from "@/lib/utils";
import type { RSS_FEED_TABS, RssFeedTabId } from "./constants";

type RssFeedTabBarProps = {
  tabs: typeof RSS_FEED_TABS;
  activeTab: RssFeedTabId;
  onChange: (tabId: RssFeedTabId) => void;
  getCounts: (tabId: RssFeedTabId) => { total: number; enabled: number };
};

export const RssFeedTabBar = ({ tabs, activeTab, onChange, getCounts }: RssFeedTabBarProps) => (
  <div className="rounded-[1.75rem] border border-white/70 bg-white/55 p-2.5 shadow-[0_18px_50px_rgba(15,23,42,0.08)] backdrop-blur-xl">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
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
            "group relative min-h-[76px] overflow-hidden rounded-2xl border px-3 py-3 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
            isActive
              ? hasEnabledFeeds
                ? "border-green-800 bg-gradient-to-br from-green-800 via-green-700 to-emerald-700 text-white shadow-[0_16px_35px_rgba(22,101,52,0.28)]"
                : "border-amber-700 bg-gradient-to-br from-amber-700 via-orange-600 to-orange-700 text-white shadow-[0_16px_35px_rgba(194,65,12,0.25)]"
              : "border-white/70 bg-white/70 text-slate-700 shadow-sm hover:-translate-y-0.5 hover:border-green-700/25 hover:bg-white",
          )}
        >
          <span className={cn(
            "absolute inset-x-3 top-0 h-0.5 rounded-full transition-opacity",
            isActive ? "bg-white/60 opacity-100" : "bg-green-700/20 opacity-0 group-hover:opacity-100",
          )} />

          <div className="flex h-full flex-col justify-between gap-3">
            <span className={cn(
              "truncate text-sm font-semibold leading-tight",
              isActive ? "text-white" : "text-slate-800",
            )}>
              {tab.label}
            </span>

            <div className="flex items-center justify-between gap-2">
              <span className={cn(
                "inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-xs font-bold tabular-nums",
                isActive ? "bg-white/20 text-white ring-1 ring-white/25" : "bg-slate-100 text-slate-700",
              )}>
                {total}
              </span>
              <span className={cn(
                "text-[10px] font-semibold uppercase tracking-wide",
                isActive
                  ? "text-white/75"
                  : hasEnabledFeeds
                    ? "text-green-700"
                    : "text-amber-700",
              )}>
                {hasEnabledFeeds ? `${enabled} on` : "off"}
              </span>
            </div>
          </div>
        </button>
      );
    })}
    </div>
  </div>
);
