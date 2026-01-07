import { Globe, Cloud, Radio, Wifi, CheckCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface Source {
  name: string;
  type: "edited" | "live";
  icon: "globe" | "cloud" | "radio" | "wifi";
  status: "active" | "monitoring";
  lastSync?: string;
}

const sources: Source[] = [
  { name: "Masjid Site", type: "edited", icon: "globe", status: "active", lastSync: "5 min ago" },
  { name: "Mega Drive", type: "edited", icon: "cloud", status: "active", lastSync: "12 min ago" },
  { name: "Mixlr", type: "live", icon: "radio", status: "monitoring" },
  { name: "Live Masjid", type: "live", icon: "wifi", status: "monitoring" },
];

const iconMap = {
  globe: Globe,
  cloud: Cloud,
  radio: Radio,
  wifi: Wifi,
};

export const SourceMonitor = () => {
  const editedSources = sources.filter(s => s.type === "edited");
  const liveSources = sources.filter(s => s.type === "live");

  return (
    <div className="glass-card">
      <h2 className="font-semibold text-foreground mb-4">Audio Source Monitor</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Edited Sources */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            <span className="text-sm font-medium text-foreground">Edited Sources</span>
          </div>
          <div className="space-y-2">
            {editedSources.map((source) => {
              const Icon = iconMap[source.icon];
              return (
                <div 
                  key={source.name}
                  className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 hover:bg-secondary/70 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <span className="text-sm font-medium text-foreground">{source.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle className="h-3.5 w-3.5 text-success" />
                    <Clock className="h-3.5 w-3.5" />
                    {source.lastSync}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Sources */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="h-2 w-2 rounded-full bg-destructive animate-pulse" />
            <span className="text-sm font-medium text-foreground">Live Sources (Reference)</span>
          </div>
          <div className="space-y-2">
            {liveSources.map((source) => {
              const Icon = iconMap[source.icon];
              return (
                <div 
                  key={source.name}
                  className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 hover:bg-secondary/70 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-destructive/10">
                      <Icon className="h-4 w-4 text-destructive" />
                    </div>
                    <span className="text-sm font-medium text-foreground">{source.name}</span>
                  </div>
                  <span className={cn(
                    "text-xs font-medium px-2 py-0.5 rounded-full",
                    "bg-muted text-muted-foreground"
                  )}>
                    Monitoring
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
