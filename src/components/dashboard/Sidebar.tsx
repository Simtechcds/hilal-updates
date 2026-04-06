import { LayoutDashboard, Radio, Clock, Music, CheckCircle, Upload, Settings, Bell, HelpCircle, ChevronLeft, ChevronRight, Menu, X } from "lucide-react";
import masjidLogo from "@/assets/masjid-logo.jpg";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";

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
  notificationCount?: number;
}

type NavItem = (typeof navItems)[number];
type BottomItem = (typeof bottomItems)[number];

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "sources", label: "Audio Sources", icon: Radio },
  { id: "pending", label: "Pending", icon: Clock, countKey: "pending" as const },
  { id: "processing", label: "Processing", icon: Music, countKey: "processing" as const },
  { id: "review", label: "Review Queue", icon: CheckCircle, countKey: "review" as const },
  { id: "published", label: "Published", icon: Upload, countKey: "published" as const },
];

const bottomItems = [
  { id: "settings", label: "Settings", icon: Settings, color: "text-slate-500 hover:text-slate-700 hover:bg-slate-100", badge: 0, isTab: true },
  { id: "notifications", label: "Notifications", icon: Bell, color: "text-orange-700 hover:text-orange-800 hover:bg-orange-50", badge: 0, isTab: true },
  { id: "help", label: "Help", icon: HelpCircle, color: "text-blue-700 hover:text-blue-800 hover:bg-blue-50", badge: 0, isTab: true },
];

const getTabValue = (tabId: string) => (tabId === "dashboard" ? "all" : tabId);
const isTabActive = (activeTab: string, tabId: string) => activeTab === tabId || (tabId === "dashboard" && activeTab === "all");
const getBottomItemBadgeCount = (item: BottomItem, notificationCount: number) =>
  item.id === "notifications" ? notificationCount : item.badge;

interface SidebarContentProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  counts: SidebarProps["counts"];
  notificationCount?: number;
  collapsed: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  showCollapseButton?: boolean;
  onClose?: () => void;
}

function SidebarContentInner({ 
  activeTab, 
  onTabChange, 
  counts, 
  notificationCount = 0,
  collapsed, 
  onCollapsedChange,
  showCollapseButton = true,
  onClose 
}: SidebarContentProps) {
  const handleTabChange = (tabId: string) => {
    onTabChange(getTabValue(tabId));
    onClose?.();
  };

  const renderBottomButton = (item: BottomItem) => {
    const badgeCount = getBottomItemBadgeCount(item, notificationCount);
    const isActive = item.isTab && activeTab === item.id;

    return (
      <button
        key={item.id}
        onClick={() => {
          if (item.isTab) {
            handleTabChange(item.id);
          }
        }}
        className={cn(
          "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium",
          "transition-all duration-200 relative",
          isActive && "bg-primary text-primary-foreground shadow-lg shadow-primary/25",
          !isActive && item.color,
          collapsed && "justify-center px-0"
        )}
      >
        <div className="relative">
          <item.icon className="w-5 h-5 shrink-0" />
          {badgeCount > 0 && (
            <span className="absolute -top-2 -right-2 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold bg-destructive text-destructive-foreground flex items-center justify-center">
              {badgeCount}
            </span>
          )}
        </div>
        {!collapsed && <span>{item.label}</span>}
      </button>
    );
  };

  return (
    <>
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
            <div className="overflow-hidden flex-1">
              <h1 className="font-bold text-lg gradient-text whitespace-nowrap">Masjid Al Hilal</h1>
              <p className="text-xs text-muted-foreground">Audio Manager</p>
            </div>
          )}
          {onClose && (
            <Button variant="ghost" size="icon" onClick={onClose} className="md:hidden">
              <X className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>

      <nav className="flex-1 px-2 py-4 space-y-1 overflow-y-auto">
        {!collapsed && (
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-3 mb-3">
            Audio Pipeline
          </p>
        )}
        
        {navItems.map((item) => {
          const isActive = isTabActive(activeTab, item.id);
          const count = item.countKey ? counts[item.countKey] : null;
          
          return (
            <button
              key={item.id}
              onClick={() => handleTabChange(item.id)}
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
                        : "bg-green-700/10 text-green-800"
                    )}>
                      {count}
                    </span>
                  )}
                </>
              )}
              {collapsed && count !== null && count > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold bg-green-700 text-white flex items-center justify-center">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-border/30 space-y-1">
        {bottomItems.map(renderBottomButton)}

        {showCollapseButton && onCollapsedChange && (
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
        )}
      </div>
    </>
  );
}

export function Sidebar({ activeTab, onTabChange, counts, collapsed, onCollapsedChange, notificationCount = 0 }: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const renderCollapsedBottomButton = (item: BottomItem) => {
    const badgeCount = getBottomItemBadgeCount(item, notificationCount);
    const isActive = item.isTab && activeTab === item.id;

    return (
      <Tooltip key={item.id}>
        <TooltipTrigger asChild>
          <button
            onClick={() => {
              if (item.isTab) {
                onTabChange(item.id);
              }
            }}
            className={cn(
              "w-full flex items-center justify-center py-2.5 rounded-xl text-sm font-medium",
              "transition-all duration-200 relative",
              isActive && "bg-primary text-primary-foreground shadow-lg shadow-primary/25",
              !isActive && item.color
            )}
          >
            <div className="relative">
              <item.icon className="w-5 h-5 shrink-0" />
              {badgeCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold bg-destructive text-destructive-foreground flex items-center justify-center">
                  {badgeCount}
                </span>
              )}
            </div>
          </button>
        </TooltipTrigger>
        <TooltipContent side="right" className="font-medium">
          {item.label}
          {badgeCount > 0 && ` (${badgeCount})`}
        </TooltipContent>
      </Tooltip>
    );
  };

  return (
    <TooltipProvider delayDuration={0}>
      <div className="fixed top-4 left-4 z-50 md:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button 
              variant="outline" 
              size="icon" 
              className="h-10 w-10 rounded-xl bg-background/80 backdrop-blur-sm border-border/50 shadow-lg"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0 sidebar-glass border-r border-border/50">
            <div className="flex flex-col h-full">
              <SidebarContentInner
                activeTab={activeTab}
                onTabChange={onTabChange}
                counts={counts}
                notificationCount={notificationCount}
                collapsed={false}
                showCollapseButton={false}
                onClose={() => setMobileOpen(false)}
              />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      <aside 
        className={cn(
          "fixed left-0 top-0 h-screen sidebar-glass border-r border-border/50 z-40 flex flex-col animate-fade-in transition-all duration-300",
          "hidden md:flex",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        {collapsed ? (
          <>
            <div className="p-3 border-b border-border/30">
              <div className="flex items-center justify-center">
                <div className="w-10 h-10 rounded-xl overflow-hidden glass-card p-0.5 shrink-0">
                  <img 
                    src={masjidLogo} 
                    alt="Masjid Al Hilal" 
                    className="w-full h-full object-contain rounded-lg"
                  />
                </div>
              </div>
            </div>

            <nav className="flex-1 px-2 py-4 space-y-2 overflow-y-auto">
              {navItems.map((item) => {
                const isActive = isTabActive(activeTab, item.id);
                const count = item.countKey ? counts[item.countKey] : null;
                
                return (
                  <Tooltip key={item.id}>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => onTabChange(getTabValue(item.id))}
                        className={cn(
                          "w-full flex items-center justify-center py-3 rounded-xl text-sm font-medium",
                          "transition-all duration-200 relative",
                          isActive 
                            ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25" 
                            : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                        )}
                      >
                        <item.icon className="w-5 h-5 shrink-0" />
                        {count !== null && count > 0 && (
                          <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold bg-green-700 text-white flex items-center justify-center shadow-sm">
                            {count}
                          </span>
                        )}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="font-medium">
                      {item.label}
                      {count !== null && count > 0 && ` (${count})`}
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </nav>

            <div className="p-3 border-t border-border/30 space-y-1">
              {bottomItems.map(renderCollapsedBottomButton)}
              
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onCollapsedChange(!collapsed)}
                    className="w-full mt-2 rounded-xl text-muted-foreground hover:bg-accent/50 hover:text-foreground px-0"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right" className="font-medium">
                  Expand
                </TooltipContent>
              </Tooltip>
            </div>
          </>
        ) : (
          <SidebarContentInner
            activeTab={activeTab}
            onTabChange={onTabChange}
            counts={counts}
            notificationCount={notificationCount}
            collapsed={false}
            onCollapsedChange={onCollapsedChange}
            showCollapseButton={true}
          />
        )}
      </aside>
    </TooltipProvider>
  );
}
