import { LayoutDashboard, Clock, Music, CheckCircle, Upload, Settings, Bell, HelpCircle, ChevronLeft, ChevronRight } from "lucide-react";
import masjidLogo from "@/assets/masjid-logo.jpg";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  counts: {
    pending: number;
    processing: number;
    review: number;
    published: number;
  };
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "pending", label: "Pending", icon: Clock, countKey: "pending" as const },
  { id: "processing", label: "Processing", icon: Music, countKey: "processing" as const },
  { id: "review", label: "Review Queue", icon: CheckCircle, countKey: "review" as const },
  { id: "published", label: "Published", icon: Upload, countKey: "published" as const },
];

const bottomItems = [
  { id: "settings", label: "Settings", icon: Settings, color: "text-slate-500 hover:text-slate-700 hover:bg-slate-100" },
  { id: "notifications", label: "Notifications", icon: Bell, color: "text-amber-500 hover:text-amber-600 hover:bg-amber-50" },
  { id: "help", label: "Help", icon: HelpCircle, color: "text-blue-500 hover:text-blue-600 hover:bg-blue-50" },
];

export function Sidebar({ activeTab, onTabChange, counts, collapsed, onCollapsedChange }: SidebarProps) {
  return (
    <TooltipProvider delayDuration={0}>
      <aside 
        className={cn(
          "fixed left-0 top-0 h-screen sidebar-glass border-r border-border/50 z-50 flex flex-col animate-fade-in transition-all duration-300",
          "hidden md:flex",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        {/* Header */}
        <div className={cn("p-4 border-b border-border/30", collapsed && "px-3")}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden glass-card p-0.5 shrink-0">
              <img 
                src={masjidLogo} 
                alt="Masjid Al Hilal" 
                className="w-full h-full object-contain rounded-lg"
              />
            </div>
            {!collapsed && (
              <div className="overflow-hidden">
                <h1 className="font-bold text-lg gradient-text whitespace-nowrap">Masjid Al Hilal</h1>
                <p className="text-xs text-muted-foreground">Audio Manager</p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
          {!collapsed && (
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-3 mb-3">
              Audio Pipeline
            </p>
          )}
          
          {navItems.map((item) => {
            const isActive = activeTab === item.id || (item.id === "dashboard" && activeTab === "all");
            const count = item.countKey ? counts[item.countKey] : null;
            
            const buttonContent = (
              <button
                onClick={() => onTabChange(item.id === "dashboard" ? "all" : item.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium",
                  "transition-all duration-200 relative",
                  collapsed && "justify-center px-0",
                  isActive 
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25" 
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )}
              >
                <item.icon className="w-5 h-5 shrink-0" />
                {!collapsed && (
                  <>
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
                  </>
                )}
                {collapsed && count !== null && count > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold bg-primary text-primary-foreground flex items-center justify-center">
                    {count}
                  </span>
                )}
              </button>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.id}>
                  <TooltipTrigger asChild>
                    {buttonContent}
                  </TooltipTrigger>
                  <TooltipContent side="right" className="font-medium">
                    {item.label}
                    {count !== null && count > 0 && ` (${count})`}
                  </TooltipContent>
                </Tooltip>
              );
            }

            return <div key={item.id}>{buttonContent}</div>;
          })}
        </nav>

        {/* Bottom Actions */}
        <div className="p-3 border-t border-border/30 space-y-1">
          {bottomItems.map((item) => {
            const buttonContent = (
              <button
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium",
                  "transition-all duration-200",
                  item.color,
                  collapsed && "justify-center px-0"
                )}
              >
                <item.icon className="w-5 h-5 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </button>
            );

            if (collapsed) {
              return (
                <Tooltip key={item.id}>
                  <TooltipTrigger asChild>
                    {buttonContent}
                  </TooltipTrigger>
                  <TooltipContent side="right" className="font-medium">
                    {item.label}
                  </TooltipContent>
                </Tooltip>
              );
            }

            return <div key={item.id}>{buttonContent}</div>;
          })}
          
          {/* Collapse Toggle */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onCollapsedChange(!collapsed)}
            className={cn(
              "w-full mt-2 rounded-xl text-muted-foreground hover:bg-accent/50 hover:text-foreground",
              collapsed && "px-0"
            )}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4 mr-2" />
                <span>Collapse</span>
              </>
            )}
          </Button>
        </div>
      </aside>
    </TooltipProvider>
  );
}
