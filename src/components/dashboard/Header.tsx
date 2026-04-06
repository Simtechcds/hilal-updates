import { Search, Bell, ChevronDown, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

const systemStatusStyles = {
  online: "border-green-600/30 bg-green-600/10 text-green-700",
  offline: "border-destructive/30 bg-destructive/10 text-destructive",
} as const;

const accountMenuItems = ["Profile", "Settings", "API Keys"] as const;

interface HeaderProps {
  title: string;
  subtitle?: string;
  notificationCount?: number;
  onNotificationsClick?: () => void;
  systemStatus?: "online" | "offline";
}

export const Header = ({
  title,
  subtitle,
  notificationCount = 0,
  onNotificationsClick,
  systemStatus = "online",
}: HeaderProps) => {
  const statusLabel = systemStatus === "online" ? "Online" : "Offline";

  return (
    <header className="mb-6 rounded-3xl border-2 border-green-900/25 bg-background/75 px-4 py-4 shadow-md backdrop-blur-md sm:px-5">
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
                systemStatusStyles[systemStatus],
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
                className="w-48 rounded-xl bg-popover border-border shadow-lg z-50"
              >
                <DropdownMenuLabel className="text-xs text-muted-foreground">My Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {accountMenuItems.map((item) => (
                  <DropdownMenuItem key={item} className="cursor-pointer rounded-lg">
                    {item}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem className="cursor-pointer rounded-lg text-destructive focus:text-destructive">
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search audio files..."
            className="h-11 w-full rounded-2xl border-slate-400/70 bg-background/85 pl-9 focus:bg-background"
          />
        </div>
      </div>
    </header>
  );
};
