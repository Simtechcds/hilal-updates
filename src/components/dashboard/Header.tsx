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

interface HeaderProps {
  title: string;
  subtitle?: string;
}

export const Header = ({ title, subtitle }: HeaderProps) => {
  return (
    <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pl-14 md:pl-0 p-4 -mx-4 md:-mx-6 lg:-mx-8 rounded-2xl glass-card border border-border/30">
      <div>
        <h1 className="text-2xl font-bold text-foreground drop-shadow-sm">{title}</h1>
        {subtitle && (
          <p className="text-muted-foreground text-sm mt-1 hidden sm:block">{subtitle}</p>
        )}
      </div>
      
      <div className="flex items-center gap-3">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search audio files..." 
            className="pl-9 w-[200px] lg:w-[280px] h-9 rounded-xl bg-background/80 border-border/50 focus:bg-background"
          />
        </div>
        
        {/* System Status */}
        <Badge 
          variant="outline" 
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full border-success/30 bg-success/10 text-success"
        >
          <CheckCircle className="h-3.5 w-3.5" />
          <span className="text-xs font-medium">System Online</span>
        </Badge>
        
        {/* Notifications */}
        <Button 
          variant="ghost" 
          size="icon" 
          className="relative h-9 w-9 rounded-xl hover:bg-secondary/80"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground flex items-center justify-center">
            3
          </span>
        </Button>
        
        {/* Admin Dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button 
              variant="ghost" 
              className="h-9 gap-2 px-2 rounded-xl hover:bg-secondary/80"
            >
              <Avatar className="h-7 w-7">
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                  AD
                </AvatarFallback>
              </Avatar>
              <span className="hidden sm:inline text-sm font-medium">Admin</span>
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent 
            align="end" 
            className="w-48 rounded-xl bg-popover border-border shadow-lg z-50"
          >
            <DropdownMenuLabel className="text-xs text-muted-foreground">My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer rounded-lg">Profile</DropdownMenuItem>
            <DropdownMenuItem className="cursor-pointer rounded-lg">Settings</DropdownMenuItem>
            <DropdownMenuItem className="cursor-pointer rounded-lg">API Keys</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="cursor-pointer rounded-lg text-destructive focus:text-destructive">
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};
