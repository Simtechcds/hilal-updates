import { RefreshCw, Pause, FileText, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER, GLASS_BORDER_LIGHT } from "@/lib/constants";

const softSlateButtonClass = "border-slate-300/80 bg-slate-100 text-slate-700 hover:bg-slate-200/80";
const polishedPrimaryButtonClass =
  "border border-green-600/70 bg-green-600 text-white shadow-sm hover:bg-green-700 hover:shadow-md";

export const AutomationControls = () => {
  const [autoProcess, setAutoProcess] = useState(true);
  const [autoApprove, setAutoApprove] = useState(false);
  const [scanInterval, setScanInterval] = useState("30");
  
  return (
    <div className="glass-card">
      <div className="flex items-center gap-2 mb-5">
        <div className="p-2 rounded-xl bg-primary/10">
          <Power className="h-4 w-4 text-primary" />
        </div>
        <h2 className="font-semibold text-foreground">Automation Controls</h2>
      </div>
      
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Toggle Cards */}
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          {/* Auto-Process Card */}
          <div className={cn("flex items-center justify-between p-4 rounded-2xl bg-primary/5 flex-1 min-w-[200px]", GLASS_BORDER)}>
            <div>
              <p className="text-sm font-medium text-foreground">Auto-Process</p>
              <p className="text-xs text-muted-foreground">Process new files automatically</p>
            </div>
            <Switch 
              checked={autoProcess} 
              onCheckedChange={setAutoProcess}
              className="data-[state=checked]:bg-primary scale-110"
            />
          </div>
          
          {/* Auto-Approve Card */}
          <div className={cn("flex items-center justify-between p-4 rounded-2xl bg-secondary/50 flex-1 min-w-[200px]", GLASS_BORDER)}>
            <div>
              <p className="text-sm font-medium text-foreground">Auto-Approve</p>
              <p className="text-xs text-muted-foreground">Skip manual review</p>
            </div>
            <Switch 
              checked={autoApprove} 
              onCheckedChange={setAutoApprove}
              className="data-[state=checked]:bg-primary scale-110"
            />
          </div>
        </div>
        
        {/* Scan Interval Card */}
        <div className={cn("flex flex-col justify-center p-4 rounded-2xl bg-secondary/30 min-w-[180px]", GLASS_BORDER)}>
          <p className="text-sm font-medium text-foreground mb-2">Scan Interval</p>
          <Select value={scanInterval} onValueChange={setScanInterval}>
            <SelectTrigger className={cn("h-10 rounded-xl bg-background", GLASS_BORDER_LIGHT)}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className={cn("bg-background", GLASS_BORDER)}>
              <SelectItem value="15">Every 15 minutes</SelectItem>
              <SelectItem value="30">Every 30 minutes</SelectItem>
              <SelectItem value="60">Every hour</SelectItem>
              <SelectItem value="120">Every 2 hours</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        {/* Action Buttons Card */}
        <div className={cn("flex flex-col gap-2 p-4 rounded-2xl bg-secondary/30 min-w-[160px]", GLASS_BORDER)}>
          <Button className={cn("rounded-xl gap-2 h-12 text-base font-medium", polishedPrimaryButtonClass)}>
            <RefreshCw className="h-4 w-4" />
            Scan Now
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" className={cn("rounded-xl gap-2 flex-1 h-9 text-sm", softSlateButtonClass)}>
              <Pause className="h-3.5 w-3.5" />
              Pause
            </Button>
            <Button variant="outline" className={cn("rounded-xl gap-2 flex-1 h-9 text-sm", softSlateButtonClass)}>
              <FileText className="h-3.5 w-3.5" />
              Logs
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
