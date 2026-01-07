import { cn } from "@/lib/utils";

interface AudioQueueTabsProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const tabs = [
  { id: "all", label: "All", count: 12 },
  { id: "pending", label: "Pending", count: 3 },
  { id: "processing", label: "Processing", count: 2 },
  { id: "review", label: "Review", count: 5 },
  { id: "published", label: "Published", count: 127 },
];

export const AudioQueueTabs = ({ activeTab, onTabChange }: AudioQueueTabsProps) => {
  return (
    <div className="flex gap-1 p-1 bg-secondary/50 rounded-xl overflow-x-auto">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onTabChange(tab.id)}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 whitespace-nowrap",
            activeTab === tab.id
              ? "bg-white text-foreground shadow-soft"
              : "text-muted-foreground hover:text-foreground hover:bg-white/50"
          )}
        >
          {tab.label}
          <span className={cn(
            "text-xs px-1.5 py-0.5 rounded-md",
            activeTab === tab.id
              ? "bg-primary/10 text-primary"
              : "bg-muted text-muted-foreground"
          )}>
            {tab.count}
          </span>
        </button>
      ))}
    </div>
  );
};
