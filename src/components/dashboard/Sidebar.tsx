import { LayoutDashboard, Clock, Music, CheckCircle, Upload, Settings, Bell, HelpCircle } from "lucide-react";
import masjidLogo from "@/assets/masjid-logo.jpg";
import { cn } from "@/lib/utils";

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  counts: {
    pending: number;
    processing: number;
    review: number;
    published: number;
  };
}

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "pending", label: "Pending", icon: Clock, countKey: "pending" as const },
  { id: "processing", label: "Processing", icon: Music, countKey: "processing" as const },
  { id: "review", label: "Review Queue", icon: CheckCircle, countKey: "review" as const },
  { id: "published", label: "Published", icon: Upload, countKey: "published" as const },
];

const bottomItems = [
  { id: "settings", label: "Settings", icon: Settings },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "help", label: "Help", icon: HelpCircle },
];

export function Sidebar({ activeTab, onTabChange, counts }: SidebarProps) {
  return (
    <aside className="fixed left-0 top-0 h-screen w-64 sidebar-glass border-r border-border/50 z-50 flex flex-col animate-fade-in">
      {/* Header */}
      <div className="p-5 border-b border-border/30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl overflow-hidden glass-card p-0.5 shrink-0">
            <img 
              src={masjidLogo} 
              alt="Masjid Al Hilal" 
              className="w-full h-full object-contain rounded-lg"
            />
          </div>
          <div>
            <h1 className="font-bold text-lg gradient-text">Masjid Al Hilal</h1>
            <p className="text-xs text-muted-foreground">Audio Manager</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-3 mb-3">
          Audio Pipeline
        </p>
        
        {navItems.map((item) => {
          const isActive = activeTab === item.id || (item.id === "dashboard" && activeTab === "all");
          const count = item.countKey ? counts[item.countKey] : null;
          
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id === "dashboard" ? "all" : item.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium",
                "transition-all duration-200 relative",
                isActive 
                  ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25" 
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <item.icon className="w-5 h-5" />
              <span className="flex-1 text-left">{item.label}</span>
              {count !== null && count > 0 && (
                <span className={cn(
                  "min-w-[24px] h-6 px-2 rounded-full text-xs font-semibold",
                  "flex items-center justify-center",
                  isActive 
                    ? "bg-white/20 text-primary-foreground" 
                    : "bg-primary/10 text-primary"
                )}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="p-4 border-t border-border/30 space-y-1">
        {bottomItems.map((item) => (
          <button
            key={item.id}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium",
              "transition-all duration-200",
              "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
            )}
          >
            <item.icon className="w-4 h-4" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
