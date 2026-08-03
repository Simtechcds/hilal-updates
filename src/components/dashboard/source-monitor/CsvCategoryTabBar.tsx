import { cn } from "@/lib/utils";
import type { CSV_CATEGORY_TABS, CsvCategoryTabId } from "./constants";

type CsvCategoryTabBarProps = {
  tabs: typeof CSV_CATEGORY_TABS;
  activeTab: CsvCategoryTabId;
  onChange: (tabId: CsvCategoryTabId) => void;
  getCount: (tabId: CsvCategoryTabId) => number;
};

export const CsvCategoryTabBar = ({ tabs, activeTab, onChange, getCount }: CsvCategoryTabBarProps) => (
  <div className="flex flex-wrap gap-2">
    {tabs.map((tab) => {
      const isActive = activeTab === tab.id;
      const count = getCount(tab.id);

      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={cn(
            "rounded-xl border px-4 py-2 text-sm font-semibold transition-all",
            isActive
              ? "border-green-700 bg-green-700 text-white shadow-sm"
              : "border-border/50 bg-background/85 text-muted-foreground hover:bg-accent hover:text-accent-foreground",
          )}
        >
          {tab.label}
          {count > 0 ? ` (${count})` : ""}
        </button>
      );
    })}
  </div>
);
