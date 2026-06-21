import { cn } from "@/lib/utils";
import type { FilterTab } from "./types";

type FilterTabsProps = {
  tabs: readonly FilterTab[];
  activeTab: string;
  onChange: (tabId: string) => void;
  getCount?: (tabId: string) => number;
};

export const FilterTabs = ({
  tabs,
  activeTab,
  onChange,
  getCount,
}: FilterTabsProps) => (
  <div className="flex justify-center">
    <div className="inline-flex rounded-2xl border border-border/50 bg-background/85 p-1.5 shadow-sm backdrop-blur-md">
      {tabs.map((tab) => {
        const count = getCount?.(tab.id) ?? 0;

        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={cn(
              "rounded-xl px-4 py-2 text-sm font-semibold transition-all",
              activeTab === tab.id
                ? "bg-green-700 text-white shadow-sm"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            {tab.label}
            {count > 0 ? ` (${count})` : ""}
          </button>
        );
      })}
    </div>
  </div>
);
