import { Globe, Cloud, Radio, Wifi, CheckCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface Source {
  name: string;
  type: "edited" | "live";
  icon: "globe" | "cloud" | "radio" | "wifi";
  status: "active" | "monitoring";
  lastSync?: string;
  newFiles?: number;
}

const sources: Source[] = [
  { name: "Masjid Site", type: "edited", icon: "globe", status: "active", lastSync: "15 min ago", newFiles: 3 },
  { name: "Mega Drive", type: "edited", icon: "cloud", status: "active", lastSync: "1 hour ago", newFiles: 0 },
  { name: "Mixlr", type: "live", icon: "radio", status: "active" },
  { name: "Live Masjid", type: "live", icon: "wifi", status: "active" },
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

  const SourceCard = ({ source }: { source: Source }) => {
    const Icon = iconMap[source.icon];
    const isLive = source.type === "live";
    
    return (
      <div className="flex flex-col p-4 rounded-2xl bg-secondary/30 border border-border/30 hover:bg-secondary/50 transition-colors min-w-[200px] flex-1">
        {/* Header with icon and name */}
        <div className="flex items-center gap-3 mb-3">
          <div className={cn(
            "p-2.5 rounded-full",
            isLive ? "bg-warning/15" : "bg-primary/15"
          )}>
            <Icon className={cn(
              "h-4 w-4",
              isLive ? "text-warning" : "text-primary"
            )} />
          </div>
          <span className="text-sm font-medium text-foreground">{source.name}</span>
        </div>
        
        {/* Status row */}
        <div className="flex items-center justify-between text-xs mb-2">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <CheckCircle className="h-3.5 w-3.5 text-success" />
            <span>Active</span>
          </div>
          {isLive ? (
            <div className="flex items-center gap-1.5 text-destructive">
              <span className="h-2 w-2 rounded-full bg-destructive animate-pulse" />
              <span className="font-medium">Live</span>
            </div>
          ) : source.lastSync && (
            <span className="text-muted-foreground">{source.lastSync}</span>
          )}
        </div>
        
        {/* New files badge - only for edited sources with new files */}
        {!isLive && source.newFiles && source.newFiles > 0 && (
          <div className="mt-auto pt-2">
            <div className="bg-primary/15 text-primary text-xs font-medium py-1.5 px-3 rounded-full text-center">
              {source.newFiles} new files
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="glass-card">
      <h2 className="font-semibold text-foreground mb-5">Audio Sources</h2>
      
      <div className="space-y-5">
        {/* Edited Sources */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="h-2 w-2 rounded-full bg-primary" />
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Edited Sources</span>
          </div>
          <div className="flex flex-wrap gap-3">
            {editedSources.map((source) => (
              <SourceCard key={source.name} source={source} />
            ))}
          </div>
        </div>

        {/* Live Sources */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="h-2 w-2 rounded-full bg-warning" />
            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Live Sources (Reference)</span>
          </div>
          <div className="flex flex-wrap gap-3">
            {liveSources.map((source) => (
              <SourceCard key={source.name} source={source} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
