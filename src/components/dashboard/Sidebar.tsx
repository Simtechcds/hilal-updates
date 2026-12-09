import {
  LayoutDashboard, Clock, Settings, ScrollText, HelpCircle,
  ChevronLeft, ChevronRight, Menu, X, Layers, Zap, ListMusic, ClipboardList, ClipboardCheck, Bell, Inbox, LogOut, KeyRound,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import masjidLogo from "@/assets/hilal_app_logo_lg.webp";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useState } from "react";
import { revokeAuth } from "@/lib/auth";

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  counts: {
    pending: number;
    review: number;
    published: number;
  };
  sourceBadges?: {
    reviewSources: number;
    newSources: number;
    existingSources: number;
  };
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  notificationCount?: number;
  autoReviewCount?: number;
}

const isTabActive = (activeTab: string, tabId: string) => activeTab === tabId;

/* ── Section label ─────────────────────────────────────────────────────────── */

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest px-3 pt-4 pb-1">
      {children}
    </p>
  );
}

/* ── Nav item ──────────────────────────────────────────────────────────────── */

// Defined at module level — never re-allocated on render
const BADGE_COLORS: Record<string, string> = {
  green: "bg-green-100 text-green-800",
  amber: "bg-amber-100 text-amber-800",
  blue:  "bg-blue-100 text-blue-800",
};



function NavItem({
  id, label, icon: Icon, isActive, onClick, badge, badgeVariant = "green", dimmed, collapsed,
}: {
  id: string; label: string; icon: React.ElementType;
  isActive: boolean; onClick: () => void;
  badge?: number | null; badgeVariant?: "green" | "amber" | "blue";
  dimmed?: boolean; collapsed: boolean;
}) {
  const btn = (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 relative",
        collapsed && "justify-center px-0",
        dimmed && !isActive && "opacity-40",
        isActive
          ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
      )}
    >
      <Icon className="w-4.5 h-4.5 shrink-0" />
      {!collapsed && (
        <>
          <span className="flex-1 text-left">{label}</span>
          {badge != null && badge > 0 && (
            <span className={cn(
              "min-w-[22px] h-5 px-1.5 rounded-full text-[10px] font-semibold flex items-center justify-center",
              isActive ? "bg-white/25 text-primary-foreground" : BADGE_COLORS[badgeVariant],
            )}>
              {badge}
            </span>
          )}
        </>
      )}
      {collapsed && badge != null && badge > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold bg-primary text-primary-foreground flex items-center justify-center">
          {badge}
        </span>
      )}
    </button>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{btn}</TooltipTrigger>
        <TooltipContent side="right" className="font-medium">
          {label}{badge != null && badge > 0 && ` (${badge})`}
        </TooltipContent>
      </Tooltip>
    );
  }
  return btn;
}

/* ── Pipeline strip ────────────────────────────────────────────────────────── */

function PipelineStrip({ counts, activeTab, onTabChange }: {
  counts: SidebarProps["counts"];
  activeTab: string;
  onTabChange: (tab: string) => void;
}) {
  const stages = [
    { id: "process",   label: "Process",   count: counts.pending + counts.review, dot: "bg-blue-500",  text: "text-blue-700", dimmed: false },
    { id: "published", label: "Published", count: counts.published,               dot: "bg-green-600", text: "text-green-700", dimmed: false },
  ];

  return (
    <div className="mx-2 mb-1 rounded-xl border border-border/40 overflow-hidden">
      {stages.map((s, i) => (
        <button
          key={s.id}
          onClick={() => onTabChange(s.id)}
          className={cn(
            "w-full flex items-center gap-2.5 px-3 py-1.5 text-xs transition-colors",
            i < stages.length - 1 && "border-b border-border/30",
            s.dimmed && activeTab !== s.id && "opacity-40",
            activeTab === s.id && "bg-accent/60",
            activeTab !== s.id && "hover:bg-accent/30",
          )}
        >
          <span className={cn("w-2 h-2 rounded-full shrink-0", s.dot)} />
          <span className="flex-1 text-left text-muted-foreground">{s.label}</span>
          <span className={cn("font-semibold tabular-nums", s.text)}>{s.count}</span>
        </button>
      ))}
    </div>
  );
}

/* ── Footer button ─────────────────────────────────────────────────────────── */

function FooterButton({ id, label, icon: Icon, isActive, onClick, collapsed }: {
  id: string; label: string; icon: React.ElementType;
  isActive: boolean; onClick: () => void; collapsed: boolean;
}) {
  const btn = (
    <button
      onClick={onClick}
      className={cn(
        "flex-1 flex flex-col items-center gap-0.5 py-2 rounded-xl text-[10px] font-medium transition-all",
        isActive
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
      )}
    >
      <Icon className="w-4 h-4" />
      {!collapsed && <span>{label}</span>}
    </button>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{btn}</TooltipTrigger>
        <TooltipContent side="right" className="font-medium">{label}</TooltipContent>
      </Tooltip>
    );
  }
  return btn;
}

/* ── Sidebar content (shared between desktop + mobile) ─────────────────────── */

function SidebarContent({
  activeTab, onTabChange, counts, sourceBadges, collapsed,
  onCollapsedChange, showCollapseButton = true, onClose, notificationCount = 0, autoReviewCount = 0,
}: {
  activeTab: string; onTabChange: (tab: string) => void;
  counts: SidebarProps["counts"];
  sourceBadges?: SidebarProps["sourceBadges"];
  collapsed: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  showCollapseButton?: boolean; onClose?: () => void;
  notificationCount?: number;
  autoReviewCount?: number;
}) {
  const navigate = useNavigate();
  const go = (tabId: string) => { onTabChange(tabId); onClose?.(); };
  const reviewSourcesBadge = sourceBadges?.reviewSources ?? 0;
  const newSourcesBadge = sourceBadges?.newSources ?? 0;
  const existingSourcesBadge = sourceBadges?.existingSources ?? 0;

  const handleLogout = () => {
    revokeAuth();
    onClose?.();
    navigate("/login", { replace: true });
  };

  return (
    <>
      {/* Header */}
      <div className={cn("p-4 border-b border-border/30", collapsed && "px-3")}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl overflow-hidden glass-card p-0.5 shrink-0">
            <img src={masjidLogo} alt="Masjid Al Hilal" className="w-full h-full object-contain rounded-lg" />
          </div>
          {!collapsed && (
            <div className="overflow-hidden flex-1">
              <h1 className="font-bold text-base gradient-text whitespace-nowrap leading-tight">Masjid Al Hilal</h1>
              <p className="text-[11px] text-muted-foreground">iHilal Updates</p>
            </div>
          )}
          {onClose && (
            <Button variant="ghost" size="icon" onClick={onClose} className="md:hidden" aria-label="Close navigation menu">
              <X className="h-5 w-5" />
            </Button>
          )}
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-2 overflow-y-auto space-y-0.5">
        {/* Dashboard — always first */}
        <NavItem id="dashboard" label="Dashboard" icon={LayoutDashboard}
          isActive={isTabActive(activeTab, "dashboard")} onClick={() => go("dashboard")} collapsed={collapsed} />
        <NavItem id="import" label="Import" icon={Inbox}
          isActive={isTabActive(activeTab, "import")} onClick={() => go("import")} collapsed={collapsed} />
        <NavItem id="process" label="Process" icon={Layers}
          isActive={isTabActive(activeTab, "process") || activeTab === "pending" || activeTab === "review"} onClick={() => go("process")}
          badge={counts.pending + counts.review > 0 ? counts.pending + counts.review : null} badgeVariant="blue" collapsed={collapsed} />


        {/* Audio Sources */}
        {!collapsed && <SectionLabel>Audio Sources</SectionLabel>}
        {collapsed && <div className="my-1.5 border-t border-border/20" />}
        <NavItem id="sources" label="New sources" icon={Clock}
          isActive={activeTab === "sources" || activeTab === "sources-new"} onClick={() => go("sources")}
          badge={newSourcesBadge > 0 ? newSourcesBadge : null} badgeVariant="amber" collapsed={collapsed} />
        <NavItem id="sources-existing" label="Existing sources" icon={ListMusic}
          isActive={activeTab === "sources-existing"} onClick={() => go("sources-existing")}
          badge={existingSourcesBadge > 0 ? existingSourcesBadge : null} badgeVariant="green" collapsed={collapsed} />
        <NavItem id="mega-login" label="MEGA login" icon={KeyRound}
          isActive={activeTab === "mega-login"} onClick={() => go("mega-login")} collapsed={collapsed} />


        {/* Automations */}
        {!collapsed && <SectionLabel>Automations</SectionLabel>}
        {collapsed && <div className="my-1.5 border-t border-border/20" />}
        <NavItem id="automation" label="Rules & triggers" icon={Zap}
          isActive={isTabActive(activeTab, "automation")} onClick={() => go("automation")} collapsed={collapsed} />
        <NavItem id="auto-review" label="Auto publish" icon={ClipboardCheck}
          isActive={activeTab === "auto-review"} onClick={() => go("auto-review")}
          badge={autoReviewCount > 0 ? autoReviewCount : null} badgeVariant="amber" collapsed={collapsed} />

        {/* Pipeline */}
        {!collapsed && <SectionLabel>Pipeline</SectionLabel>}
        {collapsed && <div className="my-1.5 border-t border-border/20" />}
        <NavItem id="all" label="All stages" icon={Layers}
          isActive={activeTab === "all"} onClick={() => go("all")} collapsed={collapsed} />

        {/* Pipeline strip — expanded only */}
        {!collapsed && <PipelineStrip counts={counts} activeTab={activeTab} onTabChange={(id) => go(id)} />}

        {/* Notifications */}
        {!collapsed && <SectionLabel>Activity</SectionLabel>}
        {collapsed && <div className="my-1.5 border-t border-border/20" />}
        <NavItem id="notifications" label="Notifications" icon={Bell}
          isActive={activeTab === "notifications"} onClick={() => go("notifications")}
          badge={notificationCount > 0 ? notificationCount : null} badgeVariant="amber" collapsed={collapsed} />
      </nav>

      {/* Footer */}
      <div className="border-t border-border/30 p-2">
        <div className="flex gap-1">
          <FooterButton id="logs" label="Logs" icon={ScrollText}
            isActive={activeTab === "logs"} onClick={() => go("logs")} collapsed={collapsed} />
          <FooterButton id="settings" label="Settings" icon={Settings}
            isActive={activeTab === "settings"} onClick={() => go("settings")} collapsed={collapsed} />
          <FooterButton id="help" label="Help" icon={HelpCircle}
            isActive={activeTab === "help"} onClick={() => go("help")} collapsed={collapsed} />
        </div>

        {collapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                aria-label="Log out"
                className="mt-1 w-full rounded-xl px-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Log out</TooltipContent>
          </Tooltip>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            className="mt-1 w-full justify-start gap-2 rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <LogOut className="h-4 w-4" />
            <span>Log out</span>
          </Button>
        )}

        {showCollapseButton && onCollapsedChange && (
          <Button variant="ghost" size="sm"
            onClick={() => onCollapsedChange(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn("w-full mt-1 rounded-xl text-muted-foreground hover:bg-accent/50 text-xs", collapsed && "px-0")}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <><ChevronLeft className="w-4 h-4 mr-1.5" /><span>Collapse</span></>}
          </Button>
        )}
      </div>
    </>
  );
}

/* ── Exported Sidebar ──────────────────────────────────────────────────────── */

export function Sidebar({
  activeTab,
  onTabChange,
  counts,
  sourceBadges,
  collapsed,
  onCollapsedChange,
  notificationCount = 0,
  autoReviewCount = 0,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <TooltipProvider delayDuration={0}>
      {/* Mobile */}
      <div className="fixed top-4 left-4 z-50 md:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" className="h-10 w-10 rounded-xl bg-card border-border/50 shadow-lg" aria-label="Open navigation menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0 sidebar-glass border-r border-border/50">
            <SheetTitle className="sr-only">Navigation menu</SheetTitle>
            <div className="flex flex-col h-full">
              <SidebarContent activeTab={activeTab} onTabChange={onTabChange} counts={counts} sourceBadges={sourceBadges}
                collapsed={false} showCollapseButton={false} onClose={() => setMobileOpen(false)} notificationCount={notificationCount} autoReviewCount={autoReviewCount} />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Desktop */}
      <aside className={cn(
        "fixed left-0 top-0 h-screen sidebar-glass border-r border-border/50 z-40 flex flex-col",
        "animate-fade-in transition-all duration-300 hidden md:flex",
        collapsed ? "w-[72px]" : "w-64",
      )}>
        <SidebarContent activeTab={activeTab} onTabChange={onTabChange} counts={counts} sourceBadges={sourceBadges}
          collapsed={collapsed} onCollapsedChange={onCollapsedChange} showCollapseButton notificationCount={notificationCount} autoReviewCount={autoReviewCount} />
      </aside>
    </TooltipProvider>
  );
}
