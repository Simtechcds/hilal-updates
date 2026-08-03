import { Bell, ChevronDown, CheckCircle, LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { SYSTEM_STATUS_STYLES } from "@/lib/constants";
import { revokeAuth } from "@/lib/auth";

const accountMenuItems = [
  { label: "Settings", tab: "settings" },
  { label: "Logs", tab: "logs" },
  { label: "Help", tab: "help" },
] as const;

interface HeaderProps {
  title: string;
  subtitle?: string;
  notificationCount?: number;
  onNotificationsClick?: () => void;
  onNavigate?: (tab: string) => void;
  systemStatus?: "online" | "offline";
}

export const Header = ({
  title,
  subtitle,
  notificationCount = 0,
  onNotificationsClick,
  onNavigate,
  systemStatus = "online",
}: HeaderProps) => {
  const navigate = useNavigate();
  const statusLabel = systemStatus === "online" ? "Online" : "Offline";

  const handleLogout = () => {
    revokeAuth();
    navigate("/login", { replace: true });
  };

  return (
    <header className="mb-6 rounded-3xl border-2 border-green-900/25 bg-background/75 pr-4 pl-16 md:px-5 py-4 shadow-md backdrop-blur-md">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-foreground">{title}</h1>
            {subtitle && (
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3 lg:justify-end">
            <Badge
              variant="outline"
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1.5",
                SYSTEM_STATUS_STYLES[systemStatus],
              )}
            >
              <CheckCircle className="h-3.5 w-3.5" />
              <span className="text-xs font-medium">{statusLabel}</span>
            </Badge>

            <Button
              variant="ghost"
              size="icon"
              className="relative h-9 w-9 rounded-xl hover:bg-secondary/80"
              onClick={onNotificationsClick}
              aria-label={
                notificationCount > 0
                  ? `Notifications, ${notificationCount} unread`
                  : "Notifications"
              }
            >
              <Bell className="h-4 w-4" />
              {notificationCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground flex items-center justify-center">
                  {notificationCount}
                </span>
              )}
            </Button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="h-9 gap-2 px-2 rounded-xl hover:bg-secondary/80"
                >
                  <Avatar className="h-7 w-7">
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                      AD
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium">Admin</span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="z-[200] w-48 rounded-xl border-border bg-popover shadow-lg"
              >
                <DropdownMenuLabel className="text-xs text-muted-foreground">Quick access</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {accountMenuItems.map((item) => (
                  <DropdownMenuItem
                    key={item.tab}
                    className="cursor-pointer rounded-lg"
                    onClick={() => onNavigate?.(item.tab)}
                  >
                    {item.label}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="cursor-pointer rounded-lg gap-2 text-destructive focus:text-destructive"
                  onClick={handleLogout}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </header>
  );
};
