import { Globe, Cloud, Radio, Wifi, CheckCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface Source {
  name: string;
  type: "edited" | "live";
  icon: "globe" | "cloud" | "radio" | "wifi";
  status: "active" | "monitoring";
  lastSync?: string;
  newFiles?: number;
}

const sources: Source[] = [
  { name: "Masjid Site", type: "edited", icon: "globe", status: "active", lastSync: "5 min ago", newFiles: 3 },
  { name: "Mega Drive", type: "edited", icon: "cloud", status: "active", lastSync: "12 min ago", newFiles: 0 },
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
      
      {/* Edited Sources - Horizontal */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-3">
          <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
          <span className="text-sm font-medium text-foreground">Edited Sources</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  <div>
                    <span className="text-sm font-medium text-foreground block">{source.name}</span>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {source.lastSync}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {source.newFiles && source.newFiles > 0 ? (
                    <Badge className="bg-primary/20 text-primary hover:bg-primary/30 text-xs px-2 py-0.5">
                      {source.newFiles} new
                    </Badge>
                  ) : (
                    <CheckCircle className="h-4 w-4 text-success" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Sources - Horizontal */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <div className="h-2 w-2 rounded-full bg-destructive animate-pulse" />
          <span className="text-sm font-medium text-foreground">Live Sources (Reference)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                <Badge 
                  variant="outline" 
                  className="border-destructive/30 text-destructive text-xs gap-1.5"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-destructive animate-pulse" />
                  Live
                </Badge>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
