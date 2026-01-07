import masjidLogo from "@/assets/masjid-logo.jpg";
import { Settings, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";

export const DashboardHeader = () => {
  return (
    <header className="glass-card flex items-center justify-between mb-6">
      <div className="flex items-center gap-4">
        <img 
          src={masjidLogo} 
          alt="Masjid Al Hilal" 
          className="h-12 w-12 rounded-xl object-contain bg-white p-1"
        />
        <div>
          <h1 className="text-xl font-semibold text-foreground tracking-tight">
            Masjid Al Hilal
          </h1>
          <p className="text-sm text-muted-foreground">Audio Automation Dashboard</p>
        </div>
      </div>
      
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="rounded-xl hover:bg-white/50">
          <Bell className="h-5 w-5 text-muted-foreground" />
        </Button>
        <Button variant="ghost" size="icon" className="rounded-xl hover:bg-white/50">
          <Settings className="h-5 w-5 text-muted-foreground" />
        </Button>
        <div className="ml-2 h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center">
          <span className="text-sm font-medium text-primary">A</span>
        </div>
      </div>
    </header>
  );
};
